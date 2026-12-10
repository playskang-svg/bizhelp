// /research — 비공개 이슈 조사·재가공 작업대 (관리자만, noindex)
// 흐름: 수집(뉴스·정책·트렌드·커뮤니티 제목 신호) → 후보 → [검색량](네이버 검색광고) → [조사+초안](Claude + 공공기관 웹검색)
//       → 편집(제목·한 줄 결론·본문·FAQ·출처·대표 이미지) → 임시저장/발행(mag_articles) → /mag/<slug>/
// 언론 기사·게시글 본문과 사진은 복제하지 않는다. 사진은 AI 생성(상징 장면·인포그래픽) 또는 공공누리 1유형만 올린다.
import { guard, html, json } from './auth.mjs';
import { collect, updateLedger, tokens, kstStamp, kstDay, hash, mapiaLinks, GENRE_IDS } from '../research/collect-core.mjs';
import { computeTrends, rankTrends, GENRE_LABELS, TREND_SEEDS } from '../research/trends.mjs';

const DB = (env) => env.BIZDB;
const J = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };

// ---------- 장부(D1) ----------
async function loadTopics(env) {
  const { results } = await DB(env).prepare('SELECT * FROM research_topics').all();
  return results.map((r) => ({ ...r, keywords: J(r.keywords, []), existing: J(r.existing, null), signals: J(r.signals, []) }));
}

async function saveTopics(env, list) {
  if (!list.length) return;
  const st = DB(env).prepare(`INSERT INTO research_topics (id, keywords, title, first_seen, last_seen, seen, best_score, status, article_slug, existing, signals, genre)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
    ON CONFLICT(id) DO UPDATE SET genre = excluded.genre, last_seen = excluded.last_seen, seen = excluded.seen, best_score = excluded.best_score, existing = excluded.existing, signals = excluded.signals`);
  const rows = list.map((t) => st.bind(t.id, JSON.stringify(t.keywords), t.title || '', t.first_seen || '', t.last_seen || '', t.seen || 0, t.best_score || 0,
    t.status || 'candidate', t.article_slug || null, t.existing ? JSON.stringify(t.existing) : null, JSON.stringify(t.signals || []), t.genre || null));
  for (let i = 0; i < rows.length; i += 50) await DB(env).batch(rows.slice(i, i + 50));
}

async function publishedAsExisting(env) {
  const { results } = await DB(env).prepare("SELECT slug, title, keywords FROM mag_articles WHERE status = 'published'").all();
  return results.map((a) => { const kw = J(a.keywords, []); return { kind: '매거진', slug: a.slug, title: a.title, keywords: kw, url: `/mag/${a.slug}/`, tok: tokens(`${a.title} ${kw.join(' ')}`) }; });
}

/** 수집 한 번: 장부 갱신 + 실행 기록. AI 호출 없음. cron 과 [지금 수집] 버튼이 같이 쓴다 */
export async function runCollect(env) {
  const get = async (url, init) => {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 9000);
    try { const r = await fetch(url, { ...init, signal: ctrl.signal }); return r.ok ? await r.text() : ''; } catch { return ''; } finally { clearTimeout(t); }
  };
  const { items, stat } = await collect(get, env);
  if (!items.length) return { ok: false, error: '모은 신호가 없습니다' };
  const topics = await loadTopics(env);
  const r = updateLedger(items, topics, { extraExisting: await publishedAsExisting(env) });
  await saveTopics(env, r.changed);
  await DB(env).prepare('INSERT INTO research_runs (at, stat, total, candidates) VALUES (?1, ?2, ?3, ?4)').bind(r.stamp, JSON.stringify(stat), items.length, r.candidates.length).run();
  return { ok: true, at: r.stamp, stat, total: items.length, clusters: r.clusters, dropped: r.dropped || 0, candidates: r.candidates.length };
}

/** wrangler.jsonc triggers.crons 에서 부른다(장부 갱신만) */
export async function researchCron(env) {
  try { return await runCollect(env); } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

// ---------- 장르별 오늘의 트렌드 (네이버 공식 API, 하위 요청 약 26) ----------
/** 트렌드 계산 → trend_daily 저장. 수집과 다른 cron 에서 돌려 하위 요청 한도를 따로 쓴다 */
export async function runTrends(env, { get } = {}) {
  if (!get && !(env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET) && !env.NAVER_AD_API_KEY) return { ok: false, error: '네이버 API 키(NAVER_CLIENT_ID/SECRET 또는 NAVER_AD_*)가 없습니다' };
  const { results } = await DB(env).prepare("SELECT keywords, genre, best_score, status FROM research_topics WHERE status != 'skip' AND last_seen >= ?1").bind(kstStamp(new Date(Date.now() - 3 * 864e5))).all();
  const topics = results.map((t) => ({ ...t, keywords: J(t.keywords, []) }));
  const r = await computeTrends(env, { get: get || ((u, i) => fetch(u, i)), topics, existing: await publishedAsExisting(env) });
  const at = kstStamp();
  const st = DB(env).prepare(`INSERT OR REPLACE INTO trend_daily (day, genre, keyword, ratio, change_day, change_week, rise_days, volume, price_min, price_med, note, detail_candidate, source, series, at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`);
  const rows = r.rows.map((x) => st.bind(x.day, x.genre, x.keyword, x.ratio ?? null, x.change_day ?? null, x.change_week ?? null, x.rise_days || 0, x.volume ?? null,
    x.price_min ?? null, x.price_med ?? null, x.note || '', x.detail_candidate ? 1 : 0, JSON.stringify(x.source || []), JSON.stringify(x.series || []), at));
  for (let i = 0; i < rows.length; i += 50) await DB(env).batch(rows.slice(i, i + 50));
  return { ok: !!r.rows.length, day: r.day, rows: r.rows.length, candidates: r.rows.filter((x) => x.detail_candidate).length, errors: r.errors };
}
export async function researchTrendCron(env) {
  try { return await runTrends(env); } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

async function latestTrends(env, genre) {
  const day = await DB(env).prepare('SELECT MAX(day) AS d FROM trend_daily').first();
  if (!day || !day.d) return { day: null, rows: [] };
  const q = genre ? 'SELECT * FROM trend_daily WHERE day = ?1 AND genre = ?2' : 'SELECT * FROM trend_daily WHERE day = ?1';
  const { results } = await (genre ? DB(env).prepare(q).bind(day.d, genre) : DB(env).prepare(q).bind(day.d)).all();
  return { day: day.d, rows: rankTrends(results.map((x) => ({ ...x, source: J(x.source, []), series: J(x.series, []) }))) };
}

/** 키워드 → 상세 기사 주소(발행 기사 제목·키워드에 그 키워드가 있으면) */
function articleHref(keyword, pubs) {
  const k = String(keyword).replace(/^쇼핑:/, '');
  const a = pubs.find((p) => (p.keywords || []).includes(k) || String(p.title).replace(/\s+/g, '').includes(k.replace(/\s+/g, '')));
  return a ? `/mag/${a.slug}/` : null;
}

/** 공개 GET /api/research/trend-public?genre= — 로그인 없음, 30분 캐시(엣지 캐시 + cache-control) */
export async function trendPublic(request, env, ctx) {
  const url = new URL(request.url);
  const genre = url.searchParams.get('genre') || '';
  const pub = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=1800', 'access-control-allow-origin': '*', 'x-robots-tag': 'noindex' } });
  if (!GENRE_IDS.includes(genre)) return pub({ ok: false, error: 'genre 는 ' + GENRE_IDS.join('|') }, 400);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(`${url.origin}/api/research/trend-public?genre=${genre}`);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const [{ day, rows }, pubs, run] = await Promise.all([latestTrends(env, genre), publishedAsExisting(env), DB(env).prepare('SELECT MAX(at) AS at FROM trend_daily').first()]);
  const res = pub({ genre, label: GENRE_LABELS[genre], day, updated: run && run.at || null,
    items: rows.filter((x) => !String(x.keyword).startsWith('쇼핑:')).map((x) => ({ keyword: x.keyword, change: x.change_week ?? x.change_day ?? null, note: x.note, href: articleHref(x.keyword, pubs) }))
      // 독자에게는 사장님 관련 기본 키워드와 우리 글이 있는 키워드만 보여 준다(수집 후보의 지명·기관명 같은 잡음 제외)
      .filter((x) => (TREND_SEEDS[genre] || []).includes(x.keyword) || x.href).slice(0, 10) });
  if (cache && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// ---------- 네이버 검색광고 키워드 도구 (검색량) ----------
async function hmacB64(secret, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(s)));
}

export async function keywordVolume(env, keywords) {
  if (!env.NAVER_AD_API_KEY || !env.NAVER_AD_SECRET || !env.NAVER_AD_CUSTOMER) throw new Error('검색광고 API 키(NAVER_AD_*)가 없습니다');
  const hints = [...new Set(keywords.map((k) => String(k).replace(/\s+/g, '')).filter(Boolean))].slice(0, 5);
  const ts = String(Date.now());
  const uri = '/keywordstool';
  const r = await fetch(`https://api.searchad.naver.com${uri}?hintKeywords=${encodeURIComponent(hints.join(','))}&showDetail=1`, {
    headers: { 'X-Timestamp': ts, 'X-API-KEY': env.NAVER_AD_API_KEY, 'X-Customer': String(env.NAVER_AD_CUSTOMER), 'X-Signature': await hmacB64(env.NAVER_AD_SECRET, `${ts}.GET.${uri}`) },
  });
  if (!r.ok) throw new Error(`검색광고 API ${r.status}`);
  const num = (v) => (typeof v === 'number' ? v : 5); // '< 10' 은 5로 본다
  const list = ((await r.json()).keywordList || []).map((x) => ({ kw: x.relKeyword, pc: num(x.monthlyPcQcCnt), mo: num(x.monthlyMobileQcCnt), total: num(x.monthlyPcQcCnt) + num(x.monthlyMobileQcCnt), comp: x.compIdx }));
  const exact = list.filter((x) => hints.includes(x.kw));
  const related = list.filter((x) => !hints.includes(x.kw)).sort((a, b) => b.total - a.total).slice(0, 15);
  return { hints, exact, related };
}

// ---------- AI 조사 + 초안 (Claude, 공공기관 웹검색) ----------
const OFFICIAL = ['korea.kr', 'nts.go.kr', 'law.go.kr', 'bizinfo.go.kr', 'mss.go.kr', 'semas.or.kr', 'sbiz.or.kr', 'sbiz24.kr', 'moel.go.kr', 'moef.go.kr', 'mohw.go.kr', 'motie.go.kr', 'k-startup.go.kr', 'kosmes.or.kr', 'kodit.co.kr', 'koreg.or.kr', 'bok.or.kr', 'kostat.go.kr', 'gov.kr', 'hometax.go.kr', 'nhis.or.kr', 'nps.or.kr', '4insure.or.kr', 'comwel.or.kr', 'kamco.or.kr', 'ftc.go.kr', 'fss.or.kr', 'fsc.go.kr', 'minimumwage.go.kr', 'kepco.co.kr', 'scourt.go.kr', 'easylaw.go.kr', 'moleg.go.kr', 'pipc.go.kr', 'kca.go.kr', 'kipo.go.kr', 'mfds.go.kr', 'kosis.kr', 'yellowumbrella.or.kr', 'kbiz.or.kr'];

const SYSTEM = `당신은 비즈헬프(bizhelp.kr) 매거진 기자입니다. 독자는 소상공인·자영업·1인 사업자 사장님입니다.
비즈헬프는 '사장님이 부딪힌 문제가 무엇이고, 그 문제를 어떻게 풀까'를 빠르게 나누는 곳입니다. 분야는 세무·회계, 법률·노무, 마케팅·매출, 정책·지원금, 경제·트렌드(금리·물가·소비·업계 화제), 사장님 생활(사장님 본인의 돈·노후·건강)입니다.
뉴스·커뮤니티 제목과 독자 고민은 '무슨 문제가 화제인지' 알려 주는 신호일 뿐입니다. 언론 기사 문장·사진을 옮기지 말고, 웹검색으로 정부·공공기관·법원 원자료(법령, 판례, 보도자료, 공고문, 공식 통계, 안내 페이지)를 직접 찾아 확인한 사실만 씁니다.
원자료에서 확인하지 못한 숫자·날짜는 쓰지 않거나 unverified 에 넣습니다. 추측을 사실처럼 쓰지 않습니다. 오늘 날짜(KST)는 사용자 메시지에 있습니다.

글 형식(kind): solve 문제 해결 노트(기본) | analysis 통계·제도 분석 | issue 업계 이슈·화제와 사장님에게 미칠 영향 | review 제품·도구·업종 리뷰.
body_html 은 아래 h2 다섯 개를 이 순서로 씁니다(kind 가 달라도 같은 뼈대):
1) <h2>어떤 문제인가</h2> 누가 어떤 상황에서 겪는 문제인지 2~3문장. 바로 아래 <table>로 대상·금액(기준)·기한·처리 기관을 정리.
2) <h2>왜 생기나(분석)</h2> 법령·제도·시장 구조·통계로 원인을 짚습니다. 비즈헬프의 해석은 문장 앞에 '비즈헬프 해석:'이라고 밝힙니다.
3) <h2>이렇게 해결합니다</h2> <ol> 단계로, 단계마다 숫자·기한·신청 경로(예: 홈택스 메뉴 경로)를 적습니다.
4) <h2>실제 사례</h2> 공식 자료·판례·공개 통계·출처가 있는 공개 사례만 씁니다. 지어낸 체험담, 가상의 사장님, '제가 해 보니' 같은 1인칭 경험담은 금지입니다. 확인한 사례가 없으면 '확인된 공개 사례가 아직 없습니다'라고 쓰고 공식 기관의 질의응답 예시로 대신합니다.
5) <h2>체크리스트</h2> <ul> 5개 안팎, 바로 확인할 수 있는 항목.
각 h2 아래 필요하면 질문형 h3 를 씁니다. 문단은 2~3문장, 짧게. 각 핵심 사실 문장 끝에 (출처: 기관명) 표기.

기사 작성 규칙(가독성·SEO·AI 검색 인용 최적화):
- 제목: '대상+구체적 상황+궁금한 점' 롱테일 질문형 한 문장, 40자 안팎. 키워드 나열·낚시 금지.
- dek: 문제에 대한 답을 숫자·기한과 함께 한두 문장으로 먼저(답 먼저).
- h1·스크립트·인라인 스타일 금지, 사용 태그: h2 h3 p ul ol li table thead tbody tr th td strong a.
- faq: 사장님이 검색할 질문 3~5개, 답은 2문장 이내.
- sources: 실제로 확인한 공공기관·법원 URL만, checked 는 오늘 날짜. 최소 2개.
- genre: tax|law|marketing|policy|economy|life 중 하나. category: tax|finance|law|labor|startup|marketing|industry|product|policy|support|economy|life 중 하나(작은 섹션이 맞으면 작은 섹션).
- image_prompt: GPT 이미지용 한국어 지시문. 실존 인물 얼굴·언론 사진 재현·로고 금지. 상징적 장면(가게, 계산대, 서류, 달력 등) 또는 깔끔한 인포그래픽 스타일, 16:9, 글자 넣지 않음.
- data_card: 표의 핵심 수치를 카드 한 장으로(제목, 행 2~5개 [항목, 값], 짧은 주석). 수치가 없으면 null.
- 존댓말, 과장·광고 문구 금지.

JSON 문자열 안에서는 큰따옴표를 쓰지 않습니다: body_html 의 HTML 속성은 작은따옴표(<a href='...'>)로, 인용은 ‘ ’ 또는 「 」로 씁니다. 줄바꿈 없이 한 줄로 씁니다.
출력은 아래 JSON 하나만, 앞뒤 설명 없이:
{"brief":{"summary":"","facts":[{"fact":"","source":"","url":""}],"deadlines":[""],"unverified":[""],"angle":"사장님에게 왜 중요한지 한 줄"},
 "article":{"title":"","slug":"영문-소문자-하이픈","dek":"","kind":"solve|analysis|issue|review","genre":"tax|law|marketing|policy|economy|life","category":"","keywords":[""],"body_html":"","faq":[{"q":"","a":""}],"sources":[{"name":"","url":"","checked":"YYYY-MM-DD"}],"image_prompt":"","image_alt":"","data_card":{"title":"","rows":[["",""]],"note":""}}}`;

function pickJson(text) {
  const a = text.indexOf('{'); const b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('AI 응답에서 JSON 을 찾지 못했습니다');
  const raw = text.slice(a, b + 1);
  try { return JSON.parse(raw); } catch (e) {
    try { return JSON.parse(repairJson(raw)); } catch { throw e; }
  }
}

// AI 가 문자열 안에 큰따옴표(HTML 속성·인용)나 줄바꿈을 그대로 넣어 깨진 JSON 을 고친다.
// 문자열 안의 " 는 뒤에 , } ] : 가 오지 않으면 내용으로 보고 이스케이프한다.
export function repairJson(s) {
  let out = ''; let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (!inStr) { if (ch === '"') inStr = true; out += ch; continue; }
    if (ch === '\\') { out += ch + (s[i + 1] ?? ''); i++; continue; }
    if (ch === '"') {
      let j = i + 1; while (j < s.length && /\s/.test(s[j])) j++;
      if (j >= s.length || ',}]:'.includes(s[j])) { inStr = false; out += ch; } else out += '\\"';
      continue;
    }
    if (ch === '\n') { out += '\\n'; continue; }
    if (ch === '\r') continue;
    if (ch === '\t') { out += '\\t'; continue; }
    out += ch;
  }
  return out;
}

export async function researchDraft(env, topic, volume) {
  if (!env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY 가 없습니다');
  const today = kstStamp().slice(0, 10);
  const user = `오늘: ${today}
주제 키워드: ${topic.keywords.join(', ')}
화제 신호·독자 고민(제목만, 출처 확인용 아님):
${(topic.signals || []).slice(0, 8).map((s) => `- ${s.title} (${s.source || s.via})`).join('\n')}
${topic.existing ? `참고: 비즈헬프 기존 글 "${topic.existing.title}" (${topic.existing.url})이 있습니다. 겹치지 않게 새 소식 중심으로 쓰고 본문에 그 글 링크를 한 번 넣으세요.` : ''}
${volume && volume.exact ? `검색량 참고(월간 PC+모바일): ${[...volume.exact, ...(volume.related || []).slice(0, 8)].map((v) => `${v.kw} ${v.total}`).join(', ')} — 검색량 있는 표현을 제목·소제목에 자연스럽게 쓰세요.` : ''}
공공기관 원자료를 웹검색으로 확인한 뒤 규칙대로 JSON 만 출력하세요.`;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: env.RESEARCH_MODEL || 'claude-sonnet-5-5',
      max_tokens: 16000,
      system: SYSTEM,
      tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 6, allowed_domains: OFFICIAL }],
      messages: [{ role: 'user', content: user }],
    }),
  });
  if (!r.ok) throw new Error(`Claude ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const data = await r.json();
  // 웹검색을 쓰면 답이 인용 단위로 여러 text 블록으로 쪼개져 온다. 사이에 줄바꿈을 넣으면 JSON 문자열이 깨지므로 그대로 잇는다.
  const text = (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  return pickJson(text);
}

// ---------- 도우미 ----------
// 영문 slug 를 쓰고, 한글뿐이라 영문이 거의 안 남으면 날짜+해시로 만든다
const slugify = (s) => { const a = String(s || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 70); return /[a-z].*[a-z]/.test(a) && a.length >= 6 ? a : `mag-${kstDay().replace(/-/g, '')}-${hash(String(s || Date.now()))}`; };
async function uniqueSlug(env, base, self) {
  let s = slugify(base); let i = 2;
  for (;;) {
    const row = await DB(env).prepare('SELECT slug, topic_id FROM mag_articles WHERE slug = ?1').bind(s).first();
    if (!row || (self && row.topic_id === self)) return s;
    s = `${slugify(base)}-${i++}`;
  }
}
const ALLOWED_TAGS = /^(h2|h3|p|ul|ol|li|table|thead|tbody|tr|th|td|strong|em|a|br|blockquote|figure|figcaption|img)$/i;
// 관리자 입력이지만 스크립트·이벤트 속성·스타일은 걸러 둔다
export function sanitize(h) {
  return String(h || '')
    .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (m, tag, attrs) => {
      if (!ALLOWED_TAGS.test(tag)) return '';
      if (m.startsWith('</')) return `</${tag.toLowerCase()}>`;
      const keep = [];
      for (const [, k, v] of String(attrs).matchAll(/([a-z-]+)\s*=\s*"([^"]*)"/gi)) {
        const key = k.toLowerCase();
        if ((key === 'href' || key === 'src') && /^(https?:\/\/|\/)/i.test(v)) keep.push(`${key}="${v}"`);
        else if (['alt', 'title', 'colspan', 'rowspan', 'scope'].includes(key)) keep.push(`${key}="${v.replace(/"/g, '&quot;')}"`);
      }
      if (tag.toLowerCase() === 'a' && keep.some((x) => x.startsWith('href="http'))) keep.push('rel="noopener"', 'target="_blank"');
      return `<${tag.toLowerCase()}${keep.length ? ` ${keep.join(' ')}` : ''}>`;
    });
}
const body = async (request) => { try { return await request.json(); } catch { return {}; } };

// 오래 걸리는 작업(AI)은 공백을 흘려보내 연결을 유지하고, 끝나면 JSON 을 붙인다(클라이언트는 trim 후 JSON.parse)
function streamJson(work) {
  const { readable, writable } = new TransformStream();
  const w = writable.getWriter(); const enc = new TextEncoder();
  const beat = setInterval(() => w.write(enc.encode(' ')).catch(() => {}), 8000);
  work().then((d) => d, (e) => ({ ok: false, error: String(e && e.message || e) }))
    .then(async (d) => { clearInterval(beat); await w.write(enc.encode(JSON.stringify(d))); await w.close(); });
  return new Response(readable, { headers: { 'content-type': 'application/json; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' } });
}

// ---------- API ----------
async function apiList({ env }) {
  const { results: topics } = await DB(env).prepare(`SELECT * FROM research_topics
    WHERE status != 'skip' AND (last_seen >= ?1 OR status IN ('researching','drafted'))
    ORDER BY CASE status WHEN 'drafted' THEN 0 WHEN 'researching' THEN 1 WHEN 'candidate' THEN 2 ELSE 3 END, last_seen DESC, best_score DESC LIMIT 80`)
    .bind(kstStamp(new Date(Date.now() - 3 * 864e5))).all();
  const { results: notes } = await DB(env).prepare("SELECT topic_id, kind, body, at FROM research_notes WHERE kind IN ('volume','brief') ORDER BY id DESC LIMIT 300").all();
  const artQ = (k) => DB(env).prepare(`SELECT slug, title, dek, category, genre, ${k}status, topic_id, hero_image, updated_at, published_at FROM mag_articles ORDER BY updated_at DESC LIMIT 60`).all();
  const { results: arts } = await artQ('kind, ').catch(() => artQ(''));
  const newQ = await DB(env).prepare("SELECT COUNT(*) AS n FROM mag_questions WHERE status = 'new'").first().catch(() => null);
  const run = await DB(env).prepare('SELECT at, stat, total, candidates FROM research_runs ORDER BY id DESC LIMIT 1').first();
  const trend = await latestTrends(env, null).catch(() => ({ day: null, rows: [] }));
  const noteOf = (id, kind) => { const n = notes.find((x) => x.topic_id === id && x.kind === kind); return n ? J(n.body, null) : null; };
  return json({
    ok: true,
    run: run ? { ...run, stat: J(run.stat, {}) } : null,
    topics: topics.map((t) => {
      const kw = J(t.keywords, []);
      return { ...t, keywords: kw, existing: J(t.existing, null), signals: J(t.signals, []), volume: noteOf(t.id, 'volume'), brief: noteOf(t.id, 'brief'), mapia: mapiaLinks(kw.slice(0, 2).join(' ')) };
    }),
    articles: arts,
    genres: GENRE_LABELS,
    trend,
    newQuestions: newQ ? newQ.n : 0,
  });
}

async function apiRun({ env }) { return json(await runCollect(env)); }
async function apiTrendRun({ env }) { return json(await runTrends(env)); }

async function getTopic(env, id) {
  const t = await DB(env).prepare('SELECT * FROM research_topics WHERE id = ?1').bind(id).first();
  return t ? { ...t, keywords: J(t.keywords, []), existing: J(t.existing, null), signals: J(t.signals, []) } : null;
}
const note = (env, topicId, kind, data) => DB(env).prepare('INSERT INTO research_notes (topic_id, kind, body, at) VALUES (?1, ?2, ?3, ?4)').bind(topicId, kind, JSON.stringify(data), kstStamp()).run();

async function apiVolume({ request, env }) {
  const b = await body(request);
  const t = await getTopic(env, b.topic_id);
  if (!t) return json({ ok: false, error: '없는 주제' }, 404);
  const kws = (b.keywords && b.keywords.length ? b.keywords : [t.keywords.slice(0, 2).join(''), ...t.keywords]).slice(0, 5);
  try {
    const v = await keywordVolume(env, kws);
    await note(env, t.id, 'volume', v);
    return json({ ok: true, volume: v });
  } catch (e) { return json({ ok: false, error: e.message }, 502); }
}

async function apiDraft({ request, env }) {
  const b = await body(request);
  const t = await getTopic(env, b.topic_id);
  if (!t) return json({ ok: false, error: '없는 주제' }, 404);
  await DB(env).prepare("UPDATE research_topics SET status = 'researching' WHERE id = ?1").bind(t.id).run();
  const v = await DB(env).prepare("SELECT body FROM research_notes WHERE topic_id = ?1 AND kind = 'volume' ORDER BY id DESC LIMIT 1").bind(t.id).first();
  return streamJson(async () => {
    let out;
    // 실패하면 '조사 중'에 멈춰 있지 않게 원래 상태로 되돌린다
    try { out = await researchDraft(env, t, v ? J(v.body, null) : null); }
    catch (e) { await DB(env).prepare("UPDATE research_topics SET status = ?2 WHERE id = ?1 AND status = 'researching'").bind(t.id, t.status && t.status !== 'researching' ? t.status : 'candidate').run().catch(() => {}); throw e; }
    const a = out.article || {};
    await note(env, t.id, 'brief', out.brief || {});
    await note(env, t.id, 'draft', a);
    const slug = await uniqueSlug(env, a.slug || a.title, t.id);
    const now = kstStamp();
    await DB(env).prepare(`INSERT INTO mag_articles (slug, title, dek, category, keywords, body_html, faq, sources, hero_alt, status, topic_id, created_at, updated_at)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'draft', ?10, ?11, ?11)
      ON CONFLICT(slug) DO UPDATE SET title = excluded.title, dek = excluded.dek, category = excluded.category, keywords = excluded.keywords, body_html = excluded.body_html, faq = excluded.faq, sources = excluded.sources, hero_alt = excluded.hero_alt, updated_at = excluded.updated_at`)
      .bind(slug, a.title || t.title, a.dek || '', a.category || t.genre || 'tax', JSON.stringify(a.keywords || t.keywords), sanitize(a.body_html), JSON.stringify(a.faq || []), JSON.stringify(a.sources || []), a.image_alt || '', t.id, now).run();
    await DB(env).prepare("UPDATE research_topics SET status = 'drafted', article_slug = ?2 WHERE id = ?1").bind(t.id, slug).run();
    const gen = GENRE_IDS.includes(a.genre) ? a.genre : t.genre;
    if (gen) await DB(env).prepare('UPDATE mag_articles SET genre = ?2 WHERE slug = ?1').bind(slug, gen).run();
    await setKind(env, slug, a.kind);
    if (String(t.id).startsWith('q')) await DB(env).prepare("UPDATE mag_questions SET article_slug = ?2 WHERE topic_id = ?1").bind(t.id, slug).run().catch(() => {});
    return { ok: true, slug, brief: out.brief, article: { ...a, slug }, image_prompt: a.image_prompt, data_card: a.data_card };
  });
}

async function apiArticle({ request, env }) {
  const slug = new URL(request.url).searchParams.get('slug');
  const a = await DB(env).prepare('SELECT * FROM mag_articles WHERE slug = ?1').bind(slug).first();
  if (!a) return json({ ok: false, error: '없는 기사' }, 404);
  const d = a.topic_id ? await DB(env).prepare("SELECT body FROM research_notes WHERE topic_id = ?1 AND kind = 'draft' ORDER BY id DESC LIMIT 1").bind(a.topic_id).first() : null;
  const br = a.topic_id ? await DB(env).prepare("SELECT body FROM research_notes WHERE topic_id = ?1 AND kind = 'brief' ORDER BY id DESC LIMIT 1").bind(a.topic_id).first() : null;
  const draft = d ? J(d.body, {}) : {};
  return json({ ok: true, article: { ...a, keywords: J(a.keywords, []), faq: J(a.faq, []), sources: J(a.sources, []) }, brief: br ? J(br.body, null) : null, image_prompt: draft.image_prompt || '', data_card: draft.data_card || null });
}

async function apiSave({ request, env }, publish = false) {
  const b = await body(request);
  if (!b.title || !b.body_html) return json({ ok: false, error: '제목과 본문은 꼭 필요합니다' }, 400);
  const slug = b.slug ? slugify(b.slug) : await uniqueSlug(env, b.title);
  const now = kstStamp();
  const old = await DB(env).prepare('SELECT published_at, topic_id FROM mag_articles WHERE slug = ?1').bind(slug).first();
  const status = publish ? 'published' : (b.status === 'published' ? 'published' : 'draft');
  if (status === 'published' && b.hero_image && !b.hero_credit) return json({ ok: false, error: '대표 이미지 출처(credit)를 적어 주세요' }, 400);
  await DB(env).prepare(`INSERT INTO mag_articles (slug, title, dek, category, keywords, body_html, faq, sources, hero_image, hero_alt, hero_credit, status, topic_id, created_at, updated_at, published_at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?14, ?15)
    ON CONFLICT(slug) DO UPDATE SET title = excluded.title, dek = excluded.dek, category = excluded.category, keywords = excluded.keywords, body_html = excluded.body_html, faq = excluded.faq, sources = excluded.sources,
      hero_image = excluded.hero_image, hero_alt = excluded.hero_alt, hero_credit = excluded.hero_credit, status = excluded.status, updated_at = excluded.updated_at, published_at = excluded.published_at`)
    .bind(slug, String(b.title).slice(0, 120), b.dek || '', b.category || 'tax', JSON.stringify(b.keywords || []), sanitize(b.body_html), JSON.stringify(b.faq || []), JSON.stringify(b.sources || []),
      b.hero_image || null, b.hero_alt || '', b.hero_credit || '', status, b.topic_id || (old && old.topic_id) || null, now,
      status === 'published' ? ((old && old.published_at) || now) : null).run();
  const tid = b.topic_id || (old && old.topic_id);
  if (GENRE_IDS.includes(b.genre)) await DB(env).prepare('UPDATE mag_articles SET genre = ?2 WHERE slug = ?1').bind(slug, b.genre).run();
  await setKind(env, slug, b.kind);
  if (tid) await DB(env).prepare('UPDATE research_topics SET status = ?2, article_slug = ?3 WHERE id = ?1').bind(tid, status === 'published' ? 'published' : 'drafted', slug).run();
  return json({ ok: true, slug, status, url: `/mag/${slug}/` });
}

const KINDS = ['solve', 'analysis', 'issue', 'review'];
// kind 칸은 0003 마이그레이션 뒤에 생긴다. 없으면 조용히 넘어간다
async function setKind(env, slug, kind) {
  if (!KINDS.includes(kind)) return;
  try { await DB(env).prepare('UPDATE mag_articles SET kind = ?2 WHERE slug = ?1').bind(slug, kind).run(); } catch { /* 0003 적용 전 */ }
}

// ---------- 독자 고민(/mag/ask 로 들어온 것) ----------
const Q_STATUS = ['new', 'picked', 'answered', 'skip'];
async function apiQuestions({ env }) {
  try {
    const { results } = await DB(env).prepare("SELECT id, at, industry, genre, problem, tried, status, topic_id, article_slug FROM mag_questions ORDER BY CASE status WHEN 'new' THEN 0 WHEN 'picked' THEN 1 WHEN 'answered' THEN 2 ELSE 3 END, id DESC LIMIT 200").all();
    return json({ ok: true, questions: results || [] });
  } catch (e) { return json({ ok: false, error: '독자 고민 표가 없습니다(0003 마이그레이션 필요): ' + (e.message || e) }, 500); }
}
async function apiQuestionStatus({ request, env }) {
  const b = await body(request);
  if (!Q_STATUS.includes(b.status)) return json({ ok: false, error: 'status 는 ' + Q_STATUS.join('|') }, 400);
  await DB(env).prepare('UPDATE mag_questions SET status = ?2, article_slug = COALESCE(?3, article_slug) WHERE id = ?1').bind(Number(b.id), b.status, b.article_slug || null).run();
  return json({ ok: true });
}
// 고민 → 리서치 후보(research_topics). 조사+초안 버튼으로 이어서 쓴다
async function apiQuestionTopic({ request, env }) {
  const b = await body(request);
  const q = await DB(env).prepare('SELECT * FROM mag_questions WHERE id = ?1').bind(Number(b.id)).first();
  if (!q) return json({ ok: false, error: '없는 고민' }, 404);
  const id = q.topic_id || `q${q.id}`;
  const kw = tokens(q.problem).slice(0, 6);
  const now = kstStamp();
  const sig = [{ title: q.problem.slice(0, 160), source: '독자 고민', via: '독자 고민', link: '' }, ...(q.tried ? [{ title: `해 본 것: ${q.tried.slice(0, 120)}`, source: '독자 고민', via: '독자 고민', link: '' }] : [])];
  await DB(env).prepare(`INSERT INTO research_topics (id, keywords, title, first_seen, last_seen, seen, best_score, status, signals, genre)
    VALUES (?1, ?2, ?3, ?4, ?4, 1, 50, 'candidate', ?5, ?6) ON CONFLICT(id) DO UPDATE SET last_seen = excluded.last_seen, status = CASE WHEN research_topics.status = 'skip' THEN 'candidate' ELSE research_topics.status END`)
    .bind(id, JSON.stringify(kw.length ? kw : ['독자고민']), q.problem.slice(0, 80), now, JSON.stringify(sig), q.genre || 'tax').run();
  await DB(env).prepare("UPDATE mag_questions SET status = 'picked', topic_id = ?2 WHERE id = ?1").bind(q.id, id).run();
  return json({ ok: true, topic_id: id });
}

async function apiSkip({ request, env }) {
  const b = await body(request);
  await DB(env).prepare('UPDATE research_topics SET status = ?2 WHERE id = ?1').bind(b.topic_id, b.undo ? 'candidate' : 'skip').run();
  return json({ ok: true });
}

const IMG_TYPES = ['image/webp', 'image/png', 'image/jpeg'];
async function apiImage({ request, env }) {
  const f = await request.formData();
  const file = f.get('file');
  const credit = String(f.get('credit') || '').trim();
  if (!file || typeof file === 'string') return json({ ok: false, error: '파일이 없습니다' }, 400);
  if (!IMG_TYPES.includes(file.type)) return json({ ok: false, error: 'webp·png·jpg 만 올릴 수 있습니다' }, 400);
  if (file.size > 900 * 1024) return json({ ok: false, error: '900KB 이하로 줄여 주세요(webp 권장)' }, 400);
  if (!credit) return json({ ok: false, error: '이미지 출처를 적어 주세요(예: AI 생성, 공공누리 1유형 중소벤처기업부)' }, 400);
  const id = `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await DB(env).prepare('INSERT INTO mag_images (id, mime, data, alt, credit, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
    .bind(id, file.type, new Uint8Array(await file.arrayBuffer()), String(f.get('alt') || ''), credit, kstStamp()).run();
  return json({ ok: true, id, url: `/mag-img/${id}`, credit });
}

/** GET /mag-img/<id> — 공개(기사 이미지). 1년 캐시 */
export async function serveMagImage(request, env) {
  const id = new URL(request.url).pathname.split('/')[2] || '';
  if (!/^i[a-z0-9]+$/.test(id)) return new Response('not found', { status: 404 });
  const row = await DB(env).prepare('SELECT mime, data FROM mag_images WHERE id = ?1').bind(id).first();
  if (!row) return new Response('not found', { status: 404 });
  const bytes = row.data instanceof ArrayBuffer ? row.data : new Uint8Array(row.data);
  return new Response(bytes, { headers: { 'content-type': row.mime, 'cache-control': 'public, max-age=31536000, immutable' } });
}

export const RESEARCH_ROUTES = {
  'GET /api/research/list': apiList,
  'GET /api/research/article': apiArticle,
  'POST /api/research/run': apiRun,
  'POST /api/research/trend-run': apiTrendRun,
  'POST /api/research/volume': apiVolume,
  'POST /api/research/draft': apiDraft,
  'POST /api/research/save': (c) => apiSave(c, false),
  'POST /api/research/publish': (c) => apiSave(c, true),
  'POST /api/research/skip': apiSkip,
  'POST /api/research/image': apiImage,
  'GET /api/research/questions': apiQuestions,
  'POST /api/research/question-status': apiQuestionStatus,
  'POST /api/research/question-topic': apiQuestionTopic,
};

/** /api/research/* 진입점 (worker-entry 에서 handleApi 보다 먼저) */
export async function handleResearchApi(request, env, ctx) {
  const url = new URL(request.url);
  // 공개 트렌드는 로그인 없이(guard 앞)
  if (request.method === 'GET' && url.pathname.replace(/\/$/, '') === '/api/research/trend-public') {
    try { return await trendPublic(request, env, ctx); } catch (e) { return json({ ok: false, error: String(e && e.message || e) }, 500); }
  }
  const g = await guard(request, env); if (g) return g;
  const h = RESEARCH_ROUTES[`${request.method} ${url.pathname.replace(/\/$/, '')}`];
  if (!h) return json({ ok: false, error: '없는 경로' }, 404);
  try { return await h({ request, env, ctx }); } catch (e) { return json({ ok: false, error: String(e && e.message || e) }, 500); }
}

/** GET /research/ 페이지 */
export async function researchPage(request, env) {
  const g = await guard(request, env); if (g) return g;
  return html(PAGE);
}

const PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>리서치 | 비즈헬프 관리</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<style>
:root{--ink:#16202f;--soft:#5b6576;--line:#e6e9ee;--bg:#f5f6f8;--navy:#0f1f3d;--acc:#b5461e;--ok:#1f7a4d}
*{box-sizing:border-box}body{margin:0;font-family:Pretendard,system-ui,sans-serif;color:var(--ink);background:var(--bg);font-size:15px;line-height:1.55}
a{color:inherit}header{position:sticky;top:0;z-index:5;background:var(--navy);color:#fff;display:flex;align-items:center;gap:12px;padding:12px 20px}
header h1{font-size:17px;margin:0;flex:1}header a{color:#cfd8ea;text-decoration:none;font-size:14px}
.btn{border:0;border-radius:9px;padding:8px 13px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;background:#e9edf3;color:var(--ink);white-space:nowrap}
.btn.p{background:var(--acc);color:#fff}.btn.n{background:#fff;border:1px solid var(--line)}.btn:disabled{opacity:.5;cursor:wait}
main{max-width:1240px;margin:0 auto;padding:18px 16px 60px}.bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px}
.muted{color:var(--soft);font-size:13px}.tabs{display:flex;gap:6px}.tabs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:6px 14px;font:inherit;font-size:14px;cursor:pointer}.tabs button.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;margin-bottom:10px;overflow:hidden}
.row{display:grid;grid-template-columns:92px 1fr 70px 64px auto;gap:12px;align-items:center;padding:12px 14px}
.gtabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.gtabs button{border:1px solid var(--line);background:#fff;border-radius:8px;padding:7px 14px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}.gtabs button.on{background:var(--navy);color:#fff;border-color:var(--navy)}.gtabs em{font-style:normal;font-weight:500;opacity:.7;margin-left:4px}
.g{display:inline-block;font-size:11px;font-weight:800;padding:1px 7px;border-radius:5px;margin-right:6px;background:#eef1f6;color:#33415c;vertical-align:1px}.g-tax{background:#fdeadf;color:#9a3412}.g-law{background:#e6ebf7;color:#27407a}.g-marketing{background:#fbe6f1;color:#9d2667}.g-policy{background:#e3f4ea;color:#1f6b45}.g-economy{background:#fff3d6;color:#7a5200}.g-life{background:#f6e7ee;color:#8a2d4f}
.qcard{padding:14px}.qcard p{margin:6px 0;white-space:pre-wrap}.qcard .qmeta{font-size:13px;color:var(--soft)}.qs{font-size:12px;font-weight:800;padding:2px 8px;border-radius:6px;background:#eef1f6}.qs-new{background:#fff1e8;color:var(--acc)}.qs-picked{background:#e7eefc;color:#2a4fa8}.qs-answered{background:#e8f3ec;color:var(--ok)}
.dc{white-space:nowrap;display:inline-block;font-size:11px;font-weight:800;padding:1px 7px;border-radius:5px;margin-left:6px;background:var(--acc);color:#fff;vertical-align:1px}
table.tr{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden;margin-bottom:16px}table.tr th,table.tr td{padding:9px 10px;border-bottom:1px solid var(--line);text-align:left;font-size:14px}table.tr th{background:#f8f9fb;font-size:12px;color:var(--soft)}@media (max-width:820px){table.tr th:last-child,table.tr td:last-child{display:none}table.tr th,table.tr td{padding:8px 6px}table.tr td .dc{display:block;width:max-content;margin:3px 0 0}}
table.tr td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.up{color:#c0392b}.dn{color:#2563eb}
.kind{white-space:nowrap;font-size:12px;font-weight:800;padding:3px 8px;border-radius:6px;text-align:center;background:#eef1f6}
.k-new{background:#fff1e8;color:var(--acc)}.k-ext{background:#e8f3ec;color:var(--ok)}.k-draft{background:#e7eefc;color:#2a4fa8}.k-pub{background:#ececec;color:#666}
.kw{font-weight:800;font-size:16px}.kw small{display:block;font-weight:500;color:var(--soft);font-size:13px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.num{text-align:right;font-variant-numeric:tabular-nums}.num b{font-size:16px}.num span{display:block;font-size:11px;color:var(--soft)}
.acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.more{border-top:1px solid var(--line);padding:12px 14px;background:#fafbfc;display:none;font-size:14px}.card.open .more{display:block}
.more ul{margin:4px 0 10px;padding-left:18px}.more li{margin:2px 0}.vol{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.vol span{background:#fff;border:1px solid var(--line);border-radius:7px;padding:3px 8px;font-size:13px}.vol b{color:var(--acc)}
.ed{display:none;position:fixed;inset:0;z-index:10;background:rgba(10,20,40,.45);padding:3vh 2vw;overflow:auto}.ed.on{display:block}
.edin{background:#fff;max-width:1100px;margin:0 auto;border-radius:16px;padding:20px;display:grid;grid-template-columns:1fr 330px;gap:18px}
.edin label{display:block;font-size:13px;font-weight:700;color:var(--soft);margin:12px 0 4px}.edin input,.edin textarea,.edin select{width:100%;border:1px solid var(--line);border-radius:9px;padding:9px 11px;font:inherit;font-size:14px}
.edin textarea{min-height:90px;resize:vertical}#f_body{min-height:340px;font-family:ui-monospace,Consolas,monospace;font-size:13px}
.side{background:#fafbfc;border:1px solid var(--line);border-radius:12px;padding:12px;font-size:13.5px;align-self:start;position:sticky;top:0}
.side h3{font-size:14px;margin:12px 0 6px}.side h3:first-child{margin-top:0}.prompt{background:#fff;border:1px dashed #c9cfda;border-radius:8px;padding:8px;white-space:pre-wrap}
.edbar{grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:14px}
.toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:var(--ink);color:#fff;padding:10px 18px;border-radius:999px;font-size:14px;z-index:20;display:none}
.hero-prev{width:100%;border-radius:8px;margin-top:6px;display:none}
@media (max-width:820px){.row{grid-template-columns:auto 1fr;}.row .kind{justify-self:start}.row .num{display:none}.acts{grid-column:1/-1;justify-content:flex-start}.edin{grid-template-columns:1fr}.side{position:static}}
</style></head><body>
<header><h1>비즈헬프 리서치</h1><a href="/traffic/">트래픽</a><a href="/" target="_blank">사이트</a></header>
<main>
<div class="bar"><button class="btn p" id="run">지금 수집</button><span class="muted" id="runinfo">불러오는 중…</span><span style="flex:1"></span>
<div class="tabs"><button data-t="all" class="on">후보</button><button data-t="drafted">초안</button><button data-t="art">기사</button><button data-t="ask">독자 고민<em id="qn" style="font-style:normal;margin-left:4px;color:var(--acc)"></em></button></div></div>
<div class="gtabs" id="gtabs"></div>
<div id="list"></div>
</main>
<div class="ed" id="ed"><div class="edin">
<div>
<label>제목 (대상+상황+궁금한 점)</label><input id="f_title">
<label>한 줄 결론 (답 먼저)</label><textarea id="f_dek" style="min-height:60px"></textarea>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px"><div><label>주소(slug)</label><input id="f_slug"></div><div><label>장르</label><select id="f_genre"><option value="tax">세무</option><option value="law">법률</option><option value="marketing">마케팅</option><option value="policy">정책</option><option value="economy">경제</option><option value="life">사장님 생활</option></select></div><div><label>섹션</label><select id="f_cat"><option value="tax">세무·회계</option><option value="finance">└ 금융·대출</option><option value="law">법률·노무</option><option value="labor">└ 노무·4대보험</option><option value="startup">└ 창업·인허가</option><option value="marketing">마케팅·매출</option><option value="industry">└ 업종 리포트</option><option value="product">└ 제품·도구 분석</option><option value="policy">정책·지원금</option><option value="support">└ 지원금·정책자금</option><option value="economy">경제·트렌드</option><option value="life">사장님 생활</option></select></div></div>
<label>글 형식</label><select id="f_kind"><option value="solve">해결 — 문제 해결 노트</option><option value="analysis">분석 — 통계·제도 분석</option><option value="issue">이슈 — 업계 이슈·화제</option><option value="review">리뷰 — 제품·업종 리뷰</option></select>
<label>본문 HTML (h2·p·table·ol·ul)</label><textarea id="f_body"></textarea>
<label>FAQ (한 줄에 하나: 질문 | 답)</label><textarea id="f_faq"></textarea>
<label>출처 (한 줄에 하나: 기관명 | URL | 확인일)</label><textarea id="f_src"></textarea>
<label>키워드 (쉼표)</label><input id="f_kw">
</div>
<div class="side">
<h3>대표 이미지</h3>
<input type="file" id="f_file" accept="image/webp,image/png,image/jpeg">
<input id="f_credit" placeholder="출처 (예: AI 생성 / 공공누리 1유형 중기부)" style="margin-top:6px">
<input id="f_alt" placeholder="대체 텍스트" style="margin-top:6px">
<button class="btn n" id="up" style="margin-top:6px;width:100%">이미지 올리기</button>
<img class="hero-prev" id="heroprev" alt="">
<h3>이미지 지시문 (GPT)</h3><div class="prompt" id="p_img">-</div>
<h3>데이터 카드</h3><div class="prompt" id="p_card">-</div>
<h3>조사 메모</h3><div id="p_brief" class="muted">-</div>
</div>
<div class="edbar"><span class="muted" id="edmsg" style="flex:1;align-self:center"></span><button class="btn n" id="close">닫기</button><a class="btn n" id="prev" target="_blank" style="text-decoration:none">미리보기</a><button class="btn" id="save">임시저장</button><button class="btn p" id="pub">발행</button></div>
</div></div>
<div class="toast" id="toast"></div>
<script>
const $=s=>document.querySelector(s);const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',3200)};
async function api(p,b,method){const r=await fetch(p,{method:method||(b?'POST':'GET'),headers:b instanceof FormData?{}:{'content-type':'application/json'},body:b instanceof FormData?b:b?JSON.stringify(b):undefined});if(r.status===401){location.reload();return{}}const t=(await r.text()).trim();try{return JSON.parse(t)}catch{return{ok:false,error:t.slice(0,200)}}}
let D={topics:[],articles:[],genres:{},trend:{rows:[]}},tab='all',g='all',cur=null;
const GL={all:'전체',tax:'세무',law:'법률',marketing:'마케팅',policy:'정책',economy:'경제',life:'생활',trend:'트렌드'};
const IND={restaurant:'음식점',cafe:'카페·베이커리',beauty:'미용·네일',academy:'학원·교습소',seller:'온라인 셀러',clinic:'병의원·약국',interior:'인테리어·시공',lodging:'숙박·펜션',etc:'기타'};
const QS={new:'새 고민',picked:'후보로 넘김',answered:'답변 완료',skip:'보류'};let QL=null;
const gb=x=>x?'<span class="g g-'+x+'">'+esc(GL[x]||x)+'</span>':'';
// 상세 기사 후보: 트렌드 키워드(3일 연속 상승·검색량 기준·기존 글과 비중복)가 이 주제 키워드나 제목에 들어 있으면
function dcOf(t){const tr=(D.trend&&D.trend.rows||[]).filter(r=>r.detail_candidate);const txt=(t.keywords||[]).join(' ')+' '+(t.title||'');return tr.find(r=>r.genre===t.genre&&txt.replace(/\s+/g,'').includes(String(r.keyword).replace(/\s+/g,'')))}
function gtabs(){const n={all:0};D.topics.filter(t=>t.status==='candidate'||t.status==='researching').forEach(t=>{n.all++;n[t.genre]=(n[t.genre]||0)+1});const tc=(D.trend&&D.trend.rows||[]).filter(r=>r.detail_candidate).length;
$('#gtabs').innerHTML=Object.keys(GL).map(k=>'<button data-g="'+k+'" class="'+(g===k?'on':'')+'">'+GL[k]+'<em>'+(k==='trend'?(tc?'후보 '+tc:''):(n[k]||0))+'</em></button>').join('')}
const pctH=v=>v==null?'-':'<span class="'+(v>0?'up':v<0?'dn':'')+'">'+(v>0?'+':'')+v+'%</span>';
function trendHtml(){const T=D.trend||{rows:[]};const rows=T.rows||[];if(!rows.length)return'<p class="muted">아직 트렌드 기록이 없습니다. 네이버 API 키(NAVER_CLIENT_ID/SECRET, NAVER_AD_*)가 있으면 [트렌드 갱신]으로 만듭니다.</p><button class="btn p" id="trun">트렌드 갱신</button>';
let h='<div class="bar"><span class="muted">'+esc(T.day)+' 기준 (데이터랩은 하루 늦게 집계) · <b>상세 기사 후보</b> = 3일 연속 상승 + 월 검색량 기준 이상 + 기존 글과 겹치지 않음</span><span style="flex:1"></span><button class="btn n" id="trun">트렌드 갱신</button></div>';
for(const k of ['tax','law','marketing','policy','economy','life']){const R=rows.filter(r=>r.genre===k);if(!R.length)continue;
h+='<h3 style="margin:14px 0 8px">'+gb(k)+'오늘의 트렌드</h3><table class="tr"><tr><th>키워드</th><th>전일</th><th>전주</th><th>연속상승</th><th>월 검색</th><th>메모</th></tr>'+R.map(r=>'<tr><td><b>'+esc(r.keyword)+'</b>'+(r.detail_candidate?'<span class="dc">상세 기사 후보</span>':'')+'</td><td class="n">'+pctH(r.change_day)+'</td><td class="n">'+pctH(r.change_week)+'</td><td class="n">'+(r.rise_days||0)+'일</td><td class="n">'+(r.volume!=null?Number(r.volume).toLocaleString():'-')+'</td><td class="muted">'+esc(r.note||'')+'</td></tr>').join('')+'</table>'}
return h}
const KIND={candidate:['새 주제','k-new'],researching:['조사 중','k-draft'],drafted:['초안','k-draft'],published:['발행','k-pub']};
function kindOf(t){if(String(t.id).startsWith('q')&&t.status==='candidate')return['독자 고민','k-new'];if(t.status!=='candidate')return KIND[t.status]||['-',''];return t.existing?['보강','k-ext']:(t.seen>1?['장부','']:['새 주제','k-new'])}
async function load(){D=await api('/api/research/list');if(!D.ok){$('#list').innerHTML='<p>'+esc(D.error||'불러오기 실패')+'</p>';return}
$('#qn').textContent=D.newQuestions?D.newQuestions:'';const r=D.run;$('#runinfo').textContent=r?('마지막 수집 '+r.at+' · 신호 '+r.total+'건 · 후보 '+r.candidates+'개'):'아직 수집 기록이 없습니다';render()}
function volHtml(v){if(!v)return'';const all=[...(v.exact||[]),...(v.related||[]).slice(0,10)];return'<div class="vol">'+all.map(x=>'<span>'+esc(x.kw)+' <b>'+x.total.toLocaleString()+'</b></span>').join('')+'</div>'}
function render(){const L=$('#list');gtabs();
if(g==='trend'){L.innerHTML=trendHtml();return}
if(tab==='ask'){if(!QL){L.innerHTML='<p class="muted">불러오는 중…</p>';api('/api/research/questions').then(r=>{QL=r.ok?r.questions:[];if(!r.ok)toast(r.error);render()});return}
L.innerHTML=QL.filter(q=>g==='all'||q.genre===g).map(q=>'<div class="card qcard" data-q="'+q.id+'"><div class="qmeta">'+gb(q.genre)+'<span class="qs qs-'+esc(q.status)+'">'+esc(QS[q.status]||q.status)+'</span> · '+esc(IND[q.industry]||q.industry||'')+' · '+esc(q.at)+(q.article_slug?' · <a href="/mag/'+esc(q.article_slug)+'/?preview=1" target="_blank">답한 글</a>':'')+'</div><p><b>'+esc(q.problem)+'</b></p>'+(q.tried?'<p class="muted">해 본 것: '+esc(q.tried)+'</p>':'')+'<div class="acts" style="justify-content:flex-start">'+(q.topic_id?'<button class="btn n" data-qgo="'+esc(q.topic_id)+'">후보 보기</button>':'<button class="btn p" data-qtopic>후보로 넘기기</button>')+'<button class="btn n" data-qs="answered">답변 완료</button><button class="btn n" data-qs="skip">보류</button>'+(q.status!=='new'?'<button class="btn n" data-qs="new">새 고민으로</button>':'')+'</div></div>').join('')||'<p class="muted">아직 올라온 고민이 없습니다. 공개 페이지: <a href="/mag/ask/" target="_blank">/mag/ask/</a></p>';return}
if(tab==='art'){L.innerHTML=(D.articles||[]).filter(a=>g==='all'||a.genre===g).map(a=>'<div class="card"><div class="row"><span class="kind '+(a.status==='published'?'k-pub':'k-draft')+'">'+(a.status==='published'?'발행':'초안')+'</span><div class="kw">'+esc(a.title)+'<small>'+esc(a.dek||'')+'</small></div><div class="num"><span>수정</span>'+esc((a.updated_at||'').slice(5))+'</div><div></div><div class="acts"><button class="btn" data-edit="'+esc(a.slug)+'">편집</button><a class="btn n" href="/mag/'+esc(a.slug)+'/" target="_blank" style="text-decoration:none">보기</a></div></div></div>').join('')||'<p class="muted">아직 기사가 없습니다.</p>';return}
const list=D.topics.filter(t=>(g==='all'||t.genre===g)&&(tab==='all'?t.status==='candidate'||t.status==='researching':t.status==='drafted')).sort((a,b)=>(dcOf(b)?1:0)-(dcOf(a)?1:0));
L.innerHTML=list.map(t=>{const [k,c]=kindOf(t);const v=t.volume&&t.volume.exact&&t.volume.exact[0];return'<div class="card" data-id="'+t.id+'"><div class="row"><span class="kind '+c+'">'+k+'</span>'+
'<div class="kw" data-tog>'+gb(t.genre)+esc(t.keywords.join(' · '))+(dcOf(t)?'<span class="dc" title="3일 연속 상승 · 검색량 기준 · 기존 글과 비중복">상세 기사 후보</span>':'')+'<small>'+esc((t.signals[0]||{}).title||t.title||'')+'</small></div>'+
'<div class="num"><b>'+Math.round(t.best_score)+'</b><span>점수·'+((t.signals||[]).length)+'신호</span></div>'+
'<div class="num"><b>'+(v?v.total.toLocaleString():'-')+'</b><span>월 검색</span></div>'+
'<div class="acts"><button class="btn n" data-vol>검색량</button>'+(t.article_slug?'<button class="btn" data-edit="'+esc(t.article_slug)+'">초안 열기</button>':'<button class="btn p" data-draft>조사+초안</button>')+'<button class="btn n" data-skip>보류</button></div></div>'+
'<div class="more"><b>화제 신호</b> <span class="muted">(제목만 참고, 본문 복제 금지)</span><ul>'+(t.signals||[]).map(s=>'<li><a href="'+esc(s.link)+'" target="_blank" rel="noopener">'+esc(s.title)+'</a> <span class="muted">'+esc(s.source||s.via)+'</span></li>').join('')+'</ul>'+
(t.existing?'<p>보강 대상 기존 글: <a href="'+esc(t.existing.url)+'" target="_blank">'+esc(t.existing.title)+'</a></p>':'')+volHtml(t.volume)+
'<p>마피아넷: <a href="'+esc(t.mapia.assoc)+'" target="_blank" rel="noopener">연관 키워드</a> · <a href="'+esc(t.mapia.analysis)+'" target="_blank" rel="noopener">상세 분석</a></p></div></div>'}).join('')||'<p class="muted">후보가 없습니다. [지금 수집]을 눌러 주세요.</p>'}
$('#gtabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;g=b.dataset.g;render()});
$('#list').addEventListener('click',async e=>{const qc=e.target.closest('[data-q]');if(qc){const qid=qc.dataset.q;const qb=e.target.closest('button');if(!qb)return;
if(qb.hasAttribute('data-qtopic')){qb.disabled=true;const r=await api('/api/research/question-topic',{id:qid});if(!r.ok){qb.disabled=false;return toast(r.error)}toast('후보로 넘겼습니다. [후보] 탭에서 조사+초안을 누르세요');QL=null;return load()}
if(qb.dataset.qgo){document.querySelector('.tabs button[data-t="all"]').click();return}
if(qb.dataset.qs){const r=await api('/api/research/question-status',{id:qid,status:qb.dataset.qs});if(!r.ok)return toast(r.error);QL=null;render();return}return}
if(e.target.id==='trun'){const b=e.target;b.disabled=true;b.textContent='갱신 중…';const r=await api('/api/research/trend-run',{});b.disabled=false;b.textContent='트렌드 갱신';if(!r.ok)return toast((r.errors&&r.errors[0])||r.error||'트렌드 키가 없습니다');toast('트렌드 '+r.rows+'건, 상세 기사 후보 '+r.candidates+'개');return load()}const c=e.target.closest('.card');const id=c&&c.dataset.id;
if(e.target.closest('[data-tog]')){c.classList.toggle('open');return}
const ed=e.target.closest('[data-edit]');if(ed){openEd(ed.dataset.edit);return}
const b=e.target.closest('button');if(!b||!id)return;
if(b.hasAttribute('data-vol')){b.disabled=true;const r=await api('/api/research/volume',{topic_id:id});b.disabled=false;if(!r.ok)return toast(r.error);const t=D.topics.find(x=>x.id===id);t.volume=r.volume;render();document.querySelector('[data-id="'+id+'"]').classList.add('open')}
if(b.hasAttribute('data-skip')){await api('/api/research/skip',{topic_id:id});D.topics=D.topics.filter(x=>x.id!==id);render();toast('보류했습니다')}
if(b.hasAttribute('data-draft')){b.disabled=true;b.textContent='조사 중… (1~2분)';const r=await api('/api/research/draft',{topic_id:id});b.disabled=false;if(!r.ok){b.textContent='조사+초안';return toast(r.error)}toast('초안을 만들었습니다');await load();openEd(r.slug)}});
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tabs button').forEach(x=>x.classList.remove('on'));b.classList.add('on');tab=b.dataset.t;if(tab==='ask')QL=null;if(g==='trend')g='all';render()});
$('#run').onclick=async()=>{const b=$('#run');b.disabled=true;b.textContent='수집 중…';const r=await api('/api/research/run',{});b.disabled=false;b.textContent='지금 수집';if(!r.ok)return toast(r.error||'수집 실패');toast('신호 '+r.total+'건, 후보 '+r.candidates+'개');load()};
async function openEd(slug){const r=await api('/api/research/article?slug='+encodeURIComponent(slug));if(!r.ok)return toast(r.error);const a=r.article;cur=a;
$('#f_title').value=a.title||'';$('#f_dek').value=a.dek||'';$('#f_slug').value=a.slug;$('#f_cat').value=a.category||'tax';$('#f_genre').value=a.genre||((D.topics.find(t=>t.id===a.topic_id)||{}).genre)||'tax';$('#f_kind').value=a.kind||'solve';$('#f_body').value=a.body_html||'';
$('#f_faq').value=(a.faq||[]).map(x=>x.q+' | '+x.a).join('\\n');$('#f_src').value=(a.sources||[]).map(x=>[x.name,x.url,x.checked].join(' | ')).join('\\n');$('#f_kw').value=(a.keywords||[]).join(', ');
$('#f_credit').value=a.hero_credit||'';$('#f_alt').value=a.hero_alt||'';const hp=$('#heroprev');if(a.hero_image){hp.src=a.hero_image;hp.style.display='block'}else hp.style.display='none';
$('#p_img').textContent=r.image_prompt||'-';$('#p_card').textContent=r.data_card?JSON.stringify(r.data_card,null,1):'-';
const br=r.brief;$('#p_brief').innerHTML=br?('<p>'+esc(br.summary||'')+'</p><ul>'+(br.facts||[]).map(f=>'<li>'+esc(f.fact)+' <a href="'+esc(f.url)+'" target="_blank">'+esc(f.source)+'</a></li>').join('')+'</ul>'+((br.unverified||[]).length?'<p><b>미확인</b></p><ul>'+br.unverified.map(u=>'<li>'+esc(u)+'</li>').join('')+'</ul>':'')):'-';
$('#prev').href='/mag/'+a.slug+'/';$('#edmsg').textContent=a.status==='published'?'발행됨 '+(a.published_at||''):'초안';$('#ed').classList.add('on')}
function form(){return{slug:$('#f_slug').value.trim(),title:$('#f_title').value.trim(),dek:$('#f_dek').value.trim(),category:$('#f_cat').value,genre:$('#f_genre').value,kind:$('#f_kind').value,body_html:$('#f_body').value,
faq:$('#f_faq').value.split('\\n').map(l=>l.split('|')).filter(x=>x.length>1).map(([q,...a])=>({q:q.trim(),a:a.join('|').trim()})),
sources:$('#f_src').value.split('\\n').map(l=>l.split('|').map(s=>s.trim())).filter(x=>x[0]).map(([name,url,checked])=>({name,url:url||'',checked:checked||''})),
keywords:$('#f_kw').value.split(',').map(s=>s.trim()).filter(Boolean),hero_image:$('#heroprev').style.display==='block'?$('#heroprev').getAttribute('src'):null,hero_alt:$('#f_alt').value.trim(),hero_credit:$('#f_credit').value.trim(),topic_id:cur&&cur.topic_id,status:cur&&cur.status}}
async function save(pub){if(pub&&!confirm('발행하면 /mag/ 주소로 공개됩니다. 발행할까요?'))return;const r=await api(pub?'/api/research/publish':'/api/research/save',form());if(!r.ok)return toast(r.error);cur.slug=r.slug;cur.status=r.status;$('#edmsg').textContent=(r.status==='published'?'발행됨 ':'저장됨 ')+r.url;$('#prev').href=r.url;toast(pub?'발행했습니다':'저장했습니다');load()}
$('#save').onclick=()=>save(false);$('#pub').onclick=()=>save(true);$('#close').onclick=()=>$('#ed').classList.remove('on');
$('#up').onclick=async()=>{const f=$('#f_file').files[0];if(!f)return toast('파일을 고르세요');const fd=new FormData();fd.append('file',f);fd.append('credit',$('#f_credit').value);fd.append('alt',$('#f_alt').value);const r=await api('/api/research/image',fd);if(!r.ok)return toast(r.error);const hp=$('#heroprev');hp.src=r.url;hp.style.display='block';toast('올렸습니다')};
load();
</script></body></html>`;
