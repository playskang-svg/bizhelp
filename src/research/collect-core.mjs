// 비즈헬프 매거진 이슈 수집 코어 — 워커(/research, cron)와 node(scripts/magazine/collect.mjs) 양쪽에서 쓴다.
// 기사·게시글 본문은 가져오지 않는다. 제목·링크·출처·시각만 '신호'로 쓰고, 실제 기사는 공식 원자료를 다시 조사해 쓴다.
// 네트워크는 get(url, init) 함수를 주입받는다(워커는 fetch, node 시험은 캐시 파일).
import { parseRss } from '../api/news.mjs';
import { parsePolicyList, POLICY_DEPTS } from '../api/policy.mjs';
import { articles } from '../../data/articles.mjs';
import { GUIDES } from '../money/guides.generated.js';

// ---------- 장르 ----------
// 독자: 40대 이상. 4개 주제 + 사장님 실무(별도 장르). 장르마다 구글뉴스 검색어 4개(하위 요청 절약).
// lex3/lex2: 장르 관련도 낱말(부분 일치). ACTION 낱말(신청·마감 등)은 모든 장르에 +1.
export const GENRES = {
  money: { label: '돈', queries: ['예금 금리', '연금 수령', '연말정산', '대출 금리 인하'],
    lex3: ['재테크', '연금저축', '퇴직연금', 'IRP', 'ISA', '노후', '은퇴', '예금', '적금', '금리', '대출', '주담대', '주택담보', '전세대출', '신용대출', '연말정산', '절세', '세금', '종부세', '재산세', '상속', '증여', '양도세', '절약', '생활비', '보험료', '퇴직금', '청약', '연금', '환급금'],
    lex2: ['카드', '포인트', '물가', '환율', '금값', '이자', '수익률', '저축', '부동산', '아파트', '집값', '전세', '월세', '배당', '공제', '소득'] },
  health: { label: '건강', queries: ['건강검진', '중년 건강', '건강보험 본인부담', '치매 예방'],
    lex3: ['건강', '건강검진', '검진', '암', '당뇨', '혈당', '고혈압', '혈압', '고지혈증', '콜레스테롤', '치매', '관절', '무릎', '골다공증', '갱년기', '폐경', '수면', '영양제', '비타민', '오메가', '유산균', '독감', '백신', '예방접종', '건강보험', '실손', '근감소', '노안', '백내장', '임플란트', '심장', '뇌졸중', '대상포진', '탈모', '비만'],
    lex2: ['병원', '의사', '약', '운동', '걷기', '식단', '다이어트', '단백질', '증상', '질환', '예방', '치료', '통증', '피로'] },
  policy: { label: '정책', queries: ['기초연금', '정부 지원금 신청', '노인 일자리', '주거급여'],
    lex3: ['복지', '지원금', '수당', '기초연금', '국민연금', '건강보험료', '의료급여', '본인부담', '주거급여', '생계급여', '기초생활', '공공임대', '임대주택', '장기요양', '돌봄', '바우처', '에너지바우처', '근로장려금', '자녀장려금', '노인일자리', '일자리', '보조금', '감면', '무료', '지원사업', '보건복지부', '국토교통부', '행정안전부', '주민센터', '복지로'],
    lex2: ['정부', '지자체', '시행', '개정', '제도', '법안', '예산', '대상', '확대', '인상', '혜택'] },
  life: { label: '라이프', queries: ['중년 여행', '제철 음식', '가성비 가전 추천', '은퇴 후 취미'],
    lex3: ['여행', '국내여행', '해외여행', '맛집', '레시피', '요리', '제철', '김장', '반찬', '캠핑', '등산', '둘레길', '온천', '호텔', '리조트', '항공권', '취미', '인테리어', '이사', '가전', '청소기', '에어프라이어', '안마의자', '제품', '리뷰', '추천', '가성비', '할인', '쇼핑', '골프', '텃밭', '정원', '산책', '패키지'],
    lex2: ['주말', '가족', '부부', '나들이', '축제', '음식', '식재료', '집밥', '살림', '정리', '수납', '선물', '신제품', '후기'] },
  biz: { label: '사장님', queries: ['소상공인 지원사업', '자영업자', '부가가치세 신고', '최저임금 사업주'],
    lex3: ['소상공인', '자영업', '자영업자', '사업자', '사장님', '가맹점', '프랜차이즈', '정책자금', '부가세', '부가가치세', '종합소득세', '종소세', '원천세', '법인세', '간이과세', '최저임금', '4대보험', '고용보험', '산재보험', '폐업', '창업', '카드수수료', '배달앱', '상가', '임대료', '온누리', '지역화폐', '전기요금', '가스요금', '특례보증', '경영안정자금', '소진공', '중기부', '중소벤처기업부'],
    lex2: ['매출', '알바', '장사', '가게', '손님', '중소기업', '채용', '근로자', '세무', '국세청', '고용노동부'] },
};
export const GENRE_IDS = Object.keys(GENRES);
const ACTION = ['신청', '접수', '마감', '공고', '지급', '시행', '개정', '인상', '인하', '환급', '납부', '신고', '기한', '연장', '모집'];

// ---------- 소스 ----------
export const QUERIES = GENRE_IDS.flatMap((g) => GENRES[g].queries.map((q) => ({ q, genre: g })));
// 네이버 뉴스 API 는 장르별 첫 검색어만(하위 요청 절약)
const NAVER_QUERIES = GENRE_IDS.map((g) => ({ q: GENRES[g].queries[0], genre: g }));
// 커뮤니티 화제글: robots 허용 + 공개 목록만. 제목만 신호로 쓴다(본문 복제 금지). 2026-12-09 접근 확인.
// 네이트판(robots 전체 차단)·디시(AI 크롤러 정책)·데이터랩 화면(robots 전체 차단) 제외.
export const COMMUNITY = [
  { name: '82쿡 자유게시판', url: 'https://www.82cook.com/entiz/enti.php?bn=15', kind: '82cook' },
  { name: '뽐뿌 자유게시판', url: 'https://www.ppomppu.co.kr/rss.php?id=freeboard', kind: 'rss' },
  { name: '클리앙 모두의공원', url: 'https://www.clien.net/service/board/park?&od=T31&po=0', kind: 'clien' },
  { name: '보배드림 베스트', url: 'https://www.bobaedream.co.kr/list?code=best', kind: 'bobae' },
];
const TREND_RSS = 'https://trends.google.co.kr/trending/rss?geo=KR';

// 하위 요청: 구글뉴스 20 + 정책 4 + 트렌드 1 + 커뮤니티 4 + 네이버뉴스 5 = 34 (워커 한도 50)
export const sourceUrls = () => [
  ...QUERIES.map(({ q, genre }) => ({ kind: 'gnews', q, genre, url: `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:2d`)}&hl=ko&gl=KR&ceid=KR:ko` })),
  ...['all', 'mss', 'moel', 'mohw'].map((d) => ({ kind: 'policy', q: d, url: `https://www.korea.kr/news/policyNewsList.do${POLICY_DEPTS[d] ? `?repCodeType=A&repCode=${POLICY_DEPTS[d]}` : ''}` })),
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
    if (s.kind === 'gnews') return add('구글뉴스', parseRss(body).map((n) => ({ ...n, via: '구글뉴스', q: s.q, qgenre: s.genre })));
    if (s.kind === 'policy') return add('정책브리핑', parsePolicyList(body).map((n) => ({ title: n.title, link: n.link, source: '정책브리핑', pubDate: n.date || '', via: '정책브리핑', q: s.q })));
    if (s.kind === 'trend') return add('구글트렌드', parseTrends(body));
    if (s.kind === 'community') return add('커뮤니티', parseCommunity(s.parser, body, s.q));
  });
  if (env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET) {
    jobs.push(...NAVER_QUERIES.map(async ({ q, genre }) => {
      const body = await get(`https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(q)}&display=20&sort=date`, {
        headers: { 'X-Naver-Client-Id': env.NAVER_CLIENT_ID, 'X-Naver-Client-Secret': env.NAVER_CLIENT_SECRET },
      });
      let list = [];
      try { list = JSON.parse(body).items || []; } catch { /* 실패면 건너뜀 */ }
      add('네이버뉴스', list.map((n) => ({ title: clean(n.title), link: n.originallink || n.link, source: host(n.originallink || n.link), pubDate: n.pubDate, via: '네이버뉴스', q, qgenre: genre })));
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
  else if (kind === '82cook') out = [...b.matchAll(/<td class="title"><a\s+href="(read\.php\?bn=15&num=\d+)[^"]*">([^<]+)<\/a>/g)].map((m) => mk(m[2], `https://www.82cook.com/entiz/${m[1]}`));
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

// 장르별 관련도: lex3 +3, lex2 +2, ACTION +1(장르 낱말이 하나라도 있을 때). 정치 공방·연예·사건사고·주식 시황은 −4.
const MINUS = ['탄핵', '여야', '의원', '국회의원', '공천', '선거', '후보', '지지율', '검찰', '기소', '구속', '재판', '살인', '사망', '숨져', '화재', '추락', '연인', '열애', '이혼', '배우', '가수', '아이돌', '드라마', '예능', '축구', '야구', '농구', '배구', '우승', '감독', '코스피', '코스닥', '비트코인', '젠슨황', '엔비디아', '방산', '북한', '미사일', '전쟁'];
// 지자체 행사·시상·기부 같은 단신은 독자 쓸모가 적어 −3
const SOFT = ['캠페인', '표창', '수상', '개최', '마무리', '기탁', '전달', '동문회', '봉사', '업무협약', '간담회', '강좌', '교실', '포럼', '세미나', '시상'];
const LEX = GENRE_IDS.map((g) => [g, new Map([...GENRES[g].lex2.map((w) => [w, 2]), ...GENRES[g].lex3.map((w) => [w, 3])])]);
/** 낱말 목록 → { genre, rel, by:{money:..} } */
export function classify(tok) {
  const by = {};
  let minus = 0; let action = 0;
  for (const t of tok) { if (MINUS.some((m) => t.includes(m))) minus += 4; else if (SOFT.some((m) => t.includes(m))) minus += 3; if (ACTION.some((a) => t.includes(a))) action += 1; }
  for (const [g, lex] of LEX) {
    let s = 0;
    for (const t of tok) { let best = 0; for (const [w, v] of lex) if (v > best && t.includes(w)) best = v; s += best; }
    by[g] = s ? s + action - minus : -minus;
  }
  const genre = GENRE_IDS.reduce((a, b) => (by[b] > by[a] ? b : a), GENRE_IDS[0]);
  return { genre, rel: by[genre], by };
}
export const relevance = (tok) => classify(tok).rel;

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
  const sum = Object.fromEntries(GENRE_IDS.map((g) => [g, 0]));
  let rel = -99;
  for (const i of c.items) { const k = classify(i.all || tokens(i.title)); rel = Math.max(rel, k.rel); for (const g of GENRE_IDS) sum[g] += Math.max(0, k.by[g]) + (i.qgenre === g ? 1 : 0); }
  const genre = GENRE_IDS.reduce((a, b) => (sum[b] > sum[a] ? b : a), GENRE_IDS[0]);
  const newest = Math.max(...c.items.map((i) => +new Date(i.pubDate) || 0));
  const hours = newest ? (now - newest) / 36e5 : 48;
  const fresh = hours <= 6 ? 4 : hours <= 24 ? 2 : hours <= 48 ? 1 : 0;
  const bonus = (vias.has('정책브리핑') ? 2 : 0) + (vias.has('구글트렌드') ? 2 : 0) + (vias.has('커뮤니티') ? 2 : 0);
  return { score: +(Math.min(srcs.size, 8) * 1.5 + Math.min(c.items.length, 10) * 0.5 + rel * 1.2 + fresh + bonus).toFixed(1), rel, genre, sources: srcs.size, hours: Math.round(hours), vias: [...vias] };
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
    t.genre = c.genre;
    t.last_seen = stamp;
    t.seen = (t.seen || 0) + 1;
    t.best_score = Math.max(t.best_score || 0, c.score);
    t.existing = matchExisting(c.keywords, extraExisting);
    t.signals = c.items.slice(0, 8).map((i) => ({ title: i.title, source: i.source, via: i.via, link: i.link }));
    t.last = { score: c.score, rel: c.rel, genre: c.genre, sources: c.sources, hours: c.hours, vias: c.vias };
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
