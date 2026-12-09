// 비즈헬프 매거진 이슈 수집 코어 — 워커(/research, cron)와 node(scripts/magazine/collect.mjs) 양쪽에서 쓴다.
// 기사·게시글 본문은 가져오지 않는다. 제목·링크·출처·시각만 '신호'로 쓰고, 실제 기사는 공식 원자료를 다시 조사해 쓴다.
// 네트워크는 get(url, init) 함수를 주입받는다(워커는 fetch, node 시험은 캐시 파일).
import { parseRss } from '../api/news.mjs';
import { parsePolicyList, POLICY_DEPTS } from '../api/policy.mjs';
import { articles } from '../../data/articles.mjs';
import { GUIDES } from '../money/guides.generated.js';

// ---------- 소스 ----------
// 사장님이 돈·기한과 엮이는 주제 위주. 워커 하위 요청 한도(50) 안에 들도록 개수를 맞춘다.
export const QUERIES = [
  '소상공인', '자영업자', '소상공인 지원사업', '정책자금 소상공인', '부가가치세 신고', '종합소득세',
  '세법 개정 시행', '최저임금', '4대보험 사업주', '폐업 소상공인', '창업 지원사업', '카드수수료 가맹점',
  '전기요금 소상공인', '배달앱 수수료', '고용지원금 사업주', '상가 임대료', '온누리상품권', '간이과세자',
];
// 네이버 뉴스 API 는 위 검색어 중 앞쪽 일부만(하위 요청 절약)
const NAVER_QUERIES = QUERIES.slice(0, 10);
// 커뮤니티 화제글: robots 허용 + 공개 목록만. 제목만 신호로 쓴다(본문 복제 금지). 2026-12-09 접근 확인.
// 네이트판(robots 전체 차단)·디시(AI 크롤러 정책) 제외.
export const COMMUNITY = [
  { name: '뽐뿌 자유게시판', url: 'https://www.ppomppu.co.kr/rss.php?id=freeboard', kind: 'rss' },
  { name: '클리앙 모두의공원', url: 'https://www.clien.net/service/board/park?&od=T31&po=0', kind: 'clien' },
  { name: '보배드림 베스트', url: 'https://www.bobaedream.co.kr/list?code=best', kind: 'bobae' },
];
const TREND_RSS = 'https://trends.google.co.kr/trending/rss?geo=KR';

export const sourceUrls = () => [
  ...QUERIES.map((q) => ({ kind: 'gnews', q, url: `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:2d`)}&hl=ko&gl=KR&ceid=KR:ko` })),
  ...['all', 'mss', 'moel', 'moef'].map((d) => ({ kind: 'policy', q: d, url: `https://www.korea.kr/news/policyNewsList.do${POLICY_DEPTS[d] ? `?repCodeType=A&repCode=${POLICY_DEPTS[d]}` : ''}` })),
  { kind: 'trend', q: 'KR', url: TREND_RSS },
  ...COMMUNITY.map((c) => ({ kind: 'community', q: c.name, url: c.url, parser: c.kind })),
];

const UA = { 'user-agent': 'Mozilla/5.0 (compatible; bizhelp-magazine)' };

/** 모든 소스를 모은다. get(url, init) → 본문 문자열(실패면 ''). env 에 네이버 키가 있으면 네이버 뉴스도. */
export async function collect(get, env = {}) {
  const items = [];
  const stat = {};
  const add = (k, got) => { stat[k] = (stat[k] || 0) + got.length; items.push(...got); };
  const jobs = sourceUrls().map(async (s) => {
    const body = await get(s.url, { headers: UA });
    if (s.kind === 'gnews') return add('구글뉴스', parseRss(body).map((n) => ({ ...n, via: '구글뉴스', q: s.q })));
    if (s.kind === 'policy') return add('정책브리핑', parsePolicyList(body).map((n) => ({ title: n.title, link: n.link, source: '정책브리핑', pubDate: n.date || '', via: '정책브리핑', q: s.q })));
    if (s.kind === 'trend') return add('구글트렌드', parseTrends(body));
    if (s.kind === 'community') return add('커뮤니티', parseCommunity(s.parser, body, s.q));
  });
  if (env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET) {
    jobs.push(...NAVER_QUERIES.map(async (q) => {
      const body = await get(`https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(q)}&display=20&sort=date`, {
        headers: { 'X-Naver-Client-Id': env.NAVER_CLIENT_ID, 'X-Naver-Client-Secret': env.NAVER_CLIENT_SECRET },
      });
      let list = [];
      try { list = JSON.parse(body).items || []; } catch { /* 실패면 건너뜀 */ }
      add('네이버뉴스', list.map((n) => ({ title: clean(n.title), link: n.originallink || n.link, source: host(n.originallink || n.link), pubDate: n.pubDate, via: '네이버뉴스', q })));
    }));
  }
  await Promise.all(jobs);
  return { items, stat };
}

export const clean = (s) => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&apos;|&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
export const host = (u) => { try { return new URL(u).hostname.replace(/^(www|m|news)\./, ''); } catch { return ''; } };
const tagOf = (s, t) => { const m = s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? clean(m[1]) : ''; };

export function parseTrends(xml) {
  return String(xml || '').split('<item>').slice(1).map((it) => ({
    title: tagOf(it, 'title'), link: tagOf(it, 'ht:news_item_url'), source: '구글트렌드', pubDate: tagOf(it, 'pubDate'),
    traffic: tagOf(it, 'ht:approx_traffic'), via: '구글트렌드', q: tagOf(it, 'ht:news_item_title'),
  })).filter((x) => x.title);
}

export function parseCommunity(kind, body, name) {
  const b = String(body || '');
  const mk = (title, link) => ({ title: clean(title), link, source: name, pubDate: new Date().toUTCString(), via: '커뮤니티', q: name });
  let out = [];
  if (kind === 'rss') out = b.split('<item>').slice(1).map((it) => mk(tagOf(it, 'title'), tagOf(it, 'link')));
  else if (kind === 'clien') out = [...b.matchAll(/<a class="list_subject" href="([^"]+)"[\s\S]*?class="subject_fixed"[^>]*title="([^"]+)"/g)].map((m) => mk(m[2], `https://www.clien.net${m[1].replace(/&amp;/g, '&')}`));
  else if (kind === 'bobae') out = [...b.matchAll(/<a class="bsubject" href="([^"]+)"[^>]*>([^<]+)/g)].map((m) => mk(m[2], `https://www.bobaedream.co.kr${m[1].replace(/&amp;/g, '&')}`));
  return out.filter((x) => x.title).slice(0, 40);
}

// ---------- 낱말·묶음·점수 ----------
const JOSA = /(으로써|으로서|에서는|에게서|까지는|부터는|으로|에서|에게|까지|부터|처럼|보다|이라|이나|라도|은|는|이|가|을|를|에|의|와|과|도|만|로|께|서|들)$/;
const STOP = new Set(['종합', '속보', '단독', '포토', '영상', '기자', '뉴스', '오늘', '내일', '올해', '내년', '지난해', '관련', '위해', '통해', '대한', '이번', '확대', '강화', '추진', '개최', '발표', '진행', '실시', '선정', '참석', '방문', '현장', '사진', '정부', '대통령', '장관', '시장', '도지사', '군수', '구청장', '위원회', '협약', '체결', '기념', '최대', '역대', '것', '수', '등', '및', '더', '또', '첫', '새', '총', '전국', '지역']);
export function tokens(title) {
  return [...new Set(String(title)
    .replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】/g, ' ')
    .split(/[^0-9A-Za-z가-힣]+/)
    .map((w) => w.replace(JOSA, ''))
    .filter((w) => w.length >= 2 && !STOP.has(w) && !/^\d+$/.test(w)))];
}

// 사장님 관련도: 돈·기한·제도 단어는 +, 정치 공방·연예·사건사고·투자는 −
const PLUS3 = ['소상공인', '자영업', '자영업자', '사업자', '사장님', '가맹점', '프랜차이즈', '정책자금', '지원금', '보조금', '부가세', '부가가치세', '종합소득세', '종소세', '원천세', '법인세', '간이과세', '세액공제', '세법', '최저임금', '4대보험', '고용보험', '산재보험', '국민연금', '건강보험', '폐업', '창업', '대출', '보증', '카드수수료', '배달앱', '임대료', '상가', '온누리', '지역화폐', '전기요금', '가스요금'];
const PLUS2 = ['신청', '접수', '마감', '공고', '지급', '시행', '개정', '인상', '인하', '감면', '환급', '납부', '신고', '기한', '연장', '모집', '지원사업', '금리', '수수료', '세금', '과세', '면세', '공제', '고용', '채용', '근로자', '매출', '물가', '중소기업', '중소벤처기업부', '중기부', '국세청', '고용노동부', '알바', '월세', '장사', '가게', '손님'];
const MINUS = ['탄핵', '여야', '의원', '국회의원', '공천', '선거', '후보', '지지율', '검찰', '기소', '구속', '재판', '살인', '사망', '숨져', '화재', '추락', '연인', '열애', '결혼', '이혼', '배우', '가수', '아이돌', '드라마', '예능', '축구', '야구', '골프', '경기', '우승', '감독', '주가', '코스피', '코스닥', '비트코인', '젠슨황', '엔비디아', '반도체', '방산', '북한', '미사일'];
const W = new Map([...PLUS3.map((w) => [w, 3]), ...PLUS2.map((w) => [w, 2])]);
export function relevance(tok) {
  let s = 0;
  for (const t of tok) {
    for (const [w, v] of W) if (t.includes(w)) { s += v; break; }
    if (MINUS.some((m) => t.includes(m))) s -= 4;
  }
  return s;
}

export const jaccard = (a, b) => { const A = new Set(a); const B = new Set(b); let n = 0; for (const x of A) if (B.has(x)) n++; return n / (A.size + B.size - n || 1); };
export const overlap = (a, b) => { const B = new Set(b); return a.filter((x) => B.has(x)).length; };

export function cluster(items) {
  const cl = [];
  // 전체의 4% 넘게 나오는 낱말(소상공인·지원 등)은 '같은 사건' 판단에서 뺀다. 10% 넘는 낱말은 이름표에서도 무게를 낮춘다
  const df = new Map();
  for (const it of items) { it.all = tokens(it.title); for (const t of it.all) df.set(t, (df.get(t) || 0) + 1); }
  const common = new Set([...df].filter(([, n]) => n > items.length * 0.04).map(([t]) => t));
  const huge = new Set([...df].filter(([, n]) => n > items.length * 0.1).map(([t]) => t));
  for (const it of items) {
    it.tok = it.all.filter((t) => !common.has(t));
    if (it.tok.length < 2) { if (it.all.length < 3) continue; it.tok = it.all; }
    let best = null; let bs = 0;
    for (const c of cl) {
      const s = Math.max(jaccard(it.tok, c.tok), overlap(it.tok, c.core) >= 2 ? 0.34 : 0);
      if (s > bs) { bs = s; best = c; }
    }
    if (best && bs >= 0.3) { best.items.push(it); best.tok = [...new Set([...best.tok, ...it.tok])]; }
    else cl.push({ items: [it], tok: [...it.tok], core: it.tok.slice(0, 4) });
  }
  for (const c of cl) {
    const freq = new Map();
    for (const it of c.items) for (const t of it.all) freq.set(t, (freq.get(t) || 0) + (huge.has(t) ? 0.3 : 1));
    c.keywords = [...freq.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, 4).map(([t]) => t);
    c.core = c.keywords;
  }
  // 흔하지 않은 3자 이상 키워드를 공유하는 묶음은 같은 주제로 합친다
  const merged = [];
  for (const c of cl) {
    const key = c.keywords.filter((k) => k.length >= 3 && !common.has(k));
    const m = merged.find((x) => x.keywords.filter((k) => k.length >= 3 && !common.has(k)).some((k) => key.includes(k)));
    if (m) m.items.push(...c.items); else merged.push(c);
  }
  return merged;
}

export function score(c, now = Date.now()) {
  const srcs = new Set(c.items.map((i) => i.source || i.via));
  const vias = new Set(c.items.map((i) => i.via));
  const rel = Math.max(...c.items.map((i) => relevance(i.all || tokens(i.title))));
  const newest = Math.max(...c.items.map((i) => +new Date(i.pubDate) || 0));
  const hours = newest ? (now - newest) / 36e5 : 48;
  const fresh = hours <= 6 ? 4 : hours <= 24 ? 2 : hours <= 48 ? 1 : 0;
  const bonus = (vias.has('정책브리핑') ? 2 : 0) + (vias.has('구글트렌드') ? 2 : 0) + (vias.has('커뮤니티') ? 2 : 0);
  return { score: +(Math.min(srcs.size, 8) * 1.5 + Math.min(c.items.length, 10) * 0.5 + rel * 1.2 + fresh + bonus).toFixed(1), rel, sources: srcs.size, hours: Math.round(hours), vias: [...vias] };
}

// ---------- 기존 글·장부 비교 ----------
const EXISTING = [
  ...articles.map((a) => ({ kind: '실무 가이드', title: a.title, url: `/${a.category}/${a.slug}/`, tok: tokens(`${a.title} ${(a.keywords || []).join(' ')}`) })),
  ...GUIDES.map((g) => ({ kind: '세금 블로그', title: g.title, url: `/guide/${g.slug}/`, tok: tokens(g.title) })),
];
export function matchExisting(kw, extra = []) {
  let best = null; let bs = 0;
  for (const e of [...EXISTING, ...extra]) { const s = overlap(kw, e.tok); if (s > bs) { bs = s; best = e; } }
  return bs >= 2 ? { kind: best.kind, title: best.title, url: best.url } : null;
}

// 문자열 해시(FNV-1a) — 워커·node 공용, 주제 id 용
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}
export const kstStamp = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }).format(d);
export const kstDay = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(d);

/**
 * 한 번 수집 → 묶음 → 장부(topics 배열) 갱신. 순수 함수: 장부를 받아 바뀐 장부와 이번 후보를 돌려준다.
 * topics: [{id, keywords[], title, first_seen, last_seen, seen, best_score, status, article_slug, existing, signals}]
 * extraExisting: 매거진(D1)에 이미 있는 기사 [{kind,title,url,tok}]
 */
export function updateLedger(items, topics, { now = new Date(), extraExisting = [], limit = 40 } = {}) {
  const stamp = kstStamp(now);
  const day = kstDay(now).replace(/-/g, '');
  const clusters = cluster(items).map((c) => ({ ...c, ...score(c, +now) })).filter((c) => c.rel >= 3).sort((a, b) => b.score - a.score);
  const changed = new Map();
  const out = [];
  for (const c of clusters.slice(0, limit)) {
    let t = topics.find((x) => overlap(c.keywords, x.keywords) >= 2 || jaccard(c.keywords, x.keywords) >= 0.5);
    const isNew = !t;
    if (!t) {
      t = { id: `t${day}-${hash(c.keywords.join(' '))}`, keywords: c.keywords, title: c.items[0].title, first_seen: stamp, seen: 0, best_score: 0, status: 'candidate', article_slug: null };
      topics.push(t);
    }
    t.last_seen = stamp;
    t.seen = (t.seen || 0) + 1;
    t.best_score = Math.max(t.best_score || 0, c.score);
    t.existing = matchExisting(c.keywords, extraExisting);
    t.signals = c.items.slice(0, 8).map((i) => ({ title: i.title, source: i.source, via: i.via, link: i.link }));
    t.last = { score: c.score, rel: c.rel, sources: c.sources, hours: c.hours, vias: c.vias };
    changed.set(t.id, t);
    out.push({ ...t, kind: t.status === 'published' ? '이미 발행' : t.existing ? '기존 글 보강' : isNew ? '새 주제' : '장부에 있는 주제' });
  }
  return { stamp, clusters: clusters.length, candidates: out, changed: [...changed.values()] };
}

/** 마피아넷 바로가기(API 없음): 연관 키워드 도구와 네이버 상세 분석 */
export const mapiaLinks = (kw) => ({
  assoc: `https://ma-pia.net/keyword/association.php?keyword=${encodeURIComponent(kw)}`,
  analysis: `https://ma-pia.net/analysis/naver/?q=${encodeURIComponent(kw)}`,
});
