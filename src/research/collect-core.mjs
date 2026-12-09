// 비즈헬프 매거진 이슈 수집 코어 — 워커(/research, cron)와 node(scripts/magazine/collect.mjs) 양쪽에서 쓴다.
// 기사·게시글 본문은 가져오지 않는다. 제목·링크·출처·시각만 '신호'로 쓰고, 실제 기사는 공식 원자료를 다시 조사해 쓴다.
// 네트워크는 get(url, init) 함수를 주입받는다(워커는 fetch, node 시험은 캐시 파일).
import { parseRss } from '../api/news.mjs';
import { parsePolicyList, POLICY_DEPTS } from '../api/policy.mjs';
import { articles } from '../../data/articles.mjs';
import { GUIDES } from '../money/guides.generated.js';

// ---------- 장르 ----------
// 독자: 소상공인·사업자. '어떤 문제가 있고 어떻게 풀까'를 나누는 장. 장르 id = 매거진 큰 섹션 slug(src/mag/cards.mjs MAG_TOP).
// 장르마다 구글뉴스 검색어 4개(하위 요청 절약). lex3/lex2: 장르 관련도 낱말(부분 일치). ACTION 낱말(신청·마감 등)은 모든 장르에 +1.
export const GENRES = {
  tax: { label: '세무', queries: ['부가가치세 신고', '종합소득세 자영업자', '국세청 사업자', '세법 개정 소상공인'],
    lex3: ['부가세', '부가가치세', '종합소득세', '종소세', '원천세', '원천징수', '법인세', '간이과세', '일반과세', '세금계산서', '현금영수증', '홈택스', '국세청', '세무서', '세무조사', '가산세', '경정청구', '환급', '연말정산', '기장', '간편장부', '복식부기', '경비', '필요경비', '감가상각', '세액공제', '소득공제', '세법', '세무사', '체납', '납부기한', '사업용카드', '노란우산', '성실신고'],
    lex2: ['세금', '세무', '신고', '공제', '과세', '매입', '매출', '장부', '영수증', '절세', '카드', '통장', '대출', '금리', '사업자'] },
  law: { label: '법률', queries: ['상가임대차 권리금', '자영업자 분쟁 판결', '최저임금 주휴수당 사업주', '개인정보 과태료 소상공인'],
    lex3: ['상가임대차', '임대차', '권리금', '계약갱신', '보증금', '임대료', '명도', '계약서', '분쟁', '소송', '판결', '판례', '대법원', '내용증명', '손해배상', '위약금', '개인정보', '과태료', '표시광고', '공정위', '공정거래위원회', '가맹사업법', '하도급', '노쇼', '환불', '청약철회', '저작권', '상표', '영업정지', '행정처분', '근로계약', '근로시간', '휴게시간', '연장근로', '주휴수당', '해고', '퇴직금', '4대보험', '최저임금', '산재', '직장내'],
    lex2: ['법', '법원', '변호사', '노무사', '노동자', '근무', '노동', '퇴근', '규정', '위반', '처벌', '고소', '임대인', '세입자', '근로자', '알바', '직원', '계약', '갑질'] },
  marketing: { label: '마케팅', queries: ['소상공인 마케팅', '배달앱 광고비 자영업', '네이버 플레이스 리뷰', '숏폼 가게 홍보'],
    lex3: ['마케팅', '광고', '광고비', '리뷰', '별점', '플레이스', '스마트플레이스', '인스타', '인스타그램', '숏폼', '릴스', '유튜브', '틱톡', '체험단', '인플루언서', '검색광고', '키워드광고', '배달앱', '배민', '쿠팡이츠', '요기요', '상세페이지', '스마트스토어', '라이브커머스', '쿠폰', '단골', '멤버십', '브랜딩', '간판', '전단', '당근', '홍보', '매출', '객단가', '재방문', '예약'],
    lex2: ['손님', '고객', '주문', '판매', '온라인', '할인', '이벤트', 'SNS', '콘텐츠', '노출', '검색', '플랫폼', '수수료', '알고리즘', '트렌드'] },
  policy: { label: '정책', queries: ['소상공인 지원사업 신청', '정책자금 자영업자', '중기부 소상공인', '자영업자 지원금'],
    lex3: ['지원사업', '지원금', '정책자금', '경영안정자금', '특례보증', '보증', '소진공', '소상공인시장진흥공단', '중기부', '중소벤처기업부', '신용보증', '지역신보', '희망리턴', '폐업지원', '재창업', '바우처', '스마트상점', '온누리', '지역화폐', '전통시장', '상생', '배달비', '전기요금', '고용지원금', '두루누리', '일자리안정', '청년고용', '보조금', '감면', '공고', '모집', '기업마당', '소상공인24'],
    lex2: ['정부', '지자체', '시행', '개정', '제도', '예산', '대상', '확대', '인상', '혜택', '소상공인', '자영업', '중소기업', '신청', '선정'] },
  economy: { label: '경제', queries: ['자영업자 폐업', '기준금리 소상공인', '소비자물가 외식', '카드승인액 소비'],
    lex3: ['기준금리', '금리', '한국은행', '금통위', '환율', '물가', '소비자물가', '외식물가', '원자재', '원가', '최저임금', '소비', '소비심리', '소비자심리', '카드승인', '카드승인액', '내수', '경기', '불황', '폐업', '폐업률', '창업', '개업', '공실', '공실률', '상권', '임대료', '가계부채', '연체', '연체율', '대출', '고용동향', '프랜차이즈', '배달시장', '편의점', '무인점포', '트렌드', '유행', '품절', '오픈런'],
    lex2: ['경제', '시장', '매출', '가격', '인상', '인하', '하락', '상승', '통계', '조사', '업계', '소상공인', '자영업', '가게', '장사'] },
  life: { label: '생활', queries: ['노란우산공제', '자영업자 국민연금', '자영업자 건강보험료', '자영업자 노후 준비'],
    lex3: ['노란우산', '국민연금', '연금', '퇴직연금', 'IRP', '연금저축', '노후', '은퇴', '건강보험료', '지역가입자', '실손', '보험', '건강검진', '실업급여', '고용보험', '산재보험', '번아웃', '수면', '스트레스', '허리', '근골격', '재테크', '저축', '절약', '생활비', '상속', '증여', '가업승계', '청약', '내집', '주택담보'],
    lex2: ['건강', '돈', '가족', '자녀', '노년', '은퇴', '휴식', '운동', '병원', '보험료', '자산', '이자', '적금', '예금', '집'] },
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
// 공식 기관 보도자료(정책브리핑 부처별 보도자료 목록, robots 'Allow: /' 2026-12-09 확인). 제목만 신호로 쓰고 원문은 기관 사이트에서 다시 확인한다.
// 부처 코드는 policyNewsList 화면의 deptCode 체크박스 값(repCodeType 은 코드 첫 글자). 한국은행(robots 가 /portal/ 만 허용, 목록 경로 미확인)·소진공(정책브리핑 미등록)은 제외.
export const PRESS = [
  { id: 'nts', name: '국세청', code: 'B00004', genre: 'tax' },
  { id: 'ftc', name: '공정거래위원회', code: 'C00001', genre: 'law' },
  { id: 'moleg', name: '법제처', code: 'A00011', genre: 'law' },
  { id: 'pipc', name: '개인정보보호위원회', code: 'C00019', genre: 'law' },
  { id: 'moel', name: '고용노동부', code: 'A00001', genre: 'law' },
  { id: 'mss', name: '중소벤처기업부', code: 'A00032', genre: 'policy' },
  { id: 'moef', name: '재정경제부', code: 'A00041', genre: 'economy' },
  { id: 'data', name: '국가데이터처', code: 'A00038', genre: 'economy' },
];
export const pressUrl = (p) => `https://www.korea.kr/briefing/pressReleaseList.do?repCodeType=${p.code[0]}&repCode=${p.code}`;

// 하위 요청: 구글뉴스 24 + 정책뉴스 2 + 기관 보도자료 8 + 트렌드 1 + 커뮤니티 4 + 네이버뉴스 6 = 45 (워커 한도 50)
export const sourceUrls = () => [
  ...QUERIES.map(({ q, genre }) => ({ kind: 'gnews', q, genre, url: `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:2d`)}&hl=ko&gl=KR&ceid=KR:ko` })),
  ...['all', 'mss'].map((d) => ({ kind: 'policy', q: d, url: `https://www.korea.kr/news/policyNewsList.do${POLICY_DEPTS[d] ? `?repCodeType=A&repCode=${POLICY_DEPTS[d]}` : ''}` })),
  ...PRESS.map((p) => ({ kind: 'press', q: p.name, genre: p.genre, url: pressUrl(p) })),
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
    if (s.kind === 'press') return add('기관 보도자료', parsePress(body, s.q).map((n) => ({ ...n, via: '보도자료', qgenre: s.genre })));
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

export const clean = (s) => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&apos;|&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&#0*(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim();
export const host = (u) => { try { return new URL(u).hostname.replace(/^(www|m|news)\./, ''); } catch { return ''; } };
const tagOf = (s, t) => { const m = s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? clean(m[1]) : ''; };

export function parseTrends(xml) {
  return String(xml || '').split('<item>').slice(1).map((it) => ({
    title: tagOf(it, 'title'), link: tagOf(it, 'ht:news_item_url'), source: '구글트렌드', pubDate: tagOf(it, 'pubDate'),
    traffic: tagOf(it, 'ht:approx_traffic'), via: '구글트렌드', q: tagOf(it, 'ht:news_item_title'),
  })).filter((x) => x.title);
}

/** 정책브리핑 보도자료 목록(pressReleaseList.do) → 제목·링크·날짜·기관. 최근 2주만. */
export function parsePress(html, dept) {
  const out = [];
  const cut = Date.now() - 14 * 864e5;
  for (const m of String(html || '').matchAll(/<a href="(\/briefing\/pressReleaseView\.do\?newsId=\d+)[^"]*">\s*<span class="text">\s*<strong>([\s\S]*?)<\/strong>[\s\S]*?<span class="source">\s*<span>(\d{4}-\d{2}-\d{2})<\/span>\s*<span>([^<]*)<\/span>/g)) {
    const date = m[3];
    if (+new Date(`${date}T09:00:00+09:00`) < cut) continue;
    out.push({ title: clean(m[2]), link: `https://www.korea.kr${m[1]}`, source: clean(m[4]) || dept, pubDate: new Date(`${date}T09:00:00+09:00`).toUTCString() });
  }
  return out.slice(0, 20);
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
const MINUS = ['탄핵', '여야', '의원', '민주당', '국민의힘', '조국당', '혁신당', '개혁신당', '정당', '방송사', '국회의원', '공천', '선거', '후보', '지지율', '검찰', '기소', '구속', '재판', '살인', '사망', '숨져', '화재', '추락', '연인', '열애', '이혼', '배우', '가수', '아이돌', '드라마', '예능', '축구', '야구', '농구', '배구', '우승', '감독', '코스피', '코스닥', '비트코인', '젠슨황', '엔비디아', '방산', '북한', '미사일', '전쟁'];
// 지자체 행사·시상·기부 같은 단신은 독자 쓸모가 적어 −3
const SOFT = ['캠페인', '표창', '수상', '개최', '참석', '컨퍼런스', '콘퍼런스', '취임', '인사발령', '자격시험', '합격', '정기회의', '국제회의', '마무리', '기탁', '전달', '동문회', '봉사', '업무협약', '간담회', '강좌', '교실', '포럼', '세미나', '시상'];
const LEX = GENRE_IDS.map((g) => [g, new Map([...GENRES[g].lex2.map((w) => [w, 2]), ...GENRES[g].lex3.map((w) => [w, 3])])]);
/** 낱말 목록 → { genre, rel, by:{tax:..} } */
export function classify(tok) {
  const by = {}; const strong = {};
  let minus = 0; let action = 0;
  for (const t of tok) { if (MINUS.some((m) => t.includes(m))) minus += 4; else if (SOFT.some((m) => t.includes(m))) minus += 3; if (ACTION.some((a) => t.includes(a))) action += 1; }
  for (const [g, lex] of LEX) {
    let s = 0; let n3 = 0;
    for (const t of tok) { let best = 0; for (const [w, v] of lex) if (v > best && t.includes(w)) best = v; s += best; if (best === 3) n3++; }
    by[g] = s ? s + action - minus : -minus;
    strong[g] = n3;
  }
  const genre = GENRE_IDS.reduce((a, b) => (by[b] > by[a] ? b : a), GENRE_IDS[0]);
  return { genre, rel: by[genre], by, strong: strong[genre] };
}
export const relevance = (tok) => classify(tok).rel;

// 잡음 거르기: 검색어로 모은 기사·보도자료는 그대로 두고, 검색어 없이 들어오는 커뮤니티·구글트렌드 제목은
// 장르 핵심 낱말(lex3)이 1개 이상이고 관련도 5 이상일 때만 후보 재료로 쓴다(예: '멘사냥이…' 같은 잡담 제목 제외).
export const MIN_FREE_REL = 5;
export function keepItem(it) {
  if (it.via !== '커뮤니티' && it.via !== '구글트렌드') return true;
  const k = classify(tokens(it.title));
  return k.strong >= 1 && k.rel >= MIN_FREE_REL;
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
  const sum = Object.fromEntries(GENRE_IDS.map((g) => [g, 0]));
  let rel = -99;
  for (const i of c.items) { const k = classify(i.all || tokens(i.title)); rel = Math.max(rel, k.rel); for (const g of GENRE_IDS) sum[g] += Math.max(0, k.by[g]) + (i.qgenre === g ? 1 : 0); }
  const genre = GENRE_IDS.reduce((a, b) => (sum[b] > sum[a] ? b : a), GENRE_IDS[0]);
  const newest = Math.max(...c.items.map((i) => +new Date(i.pubDate) || 0));
  const hours = newest ? (now - newest) / 36e5 : 48;
  const fresh = hours <= 6 ? 4 : hours <= 24 ? 2 : hours <= 48 ? 1 : 0;
  const bonus = (vias.has('정책브리핑') || vias.has('보도자료') ? 2 : 0) + (vias.has('구글트렌드') ? 2 : 0) + (vias.has('커뮤니티') ? 2 : 0);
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
  const kept = items.filter(keepItem);
  const clusters = cluster(kept).map((c) => ({ ...c, ...score(c, +now) })).filter((c) => c.rel >= 3).sort((a, b) => b.score - a.score);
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
  return { stamp, clusters: clusters.length, dropped: items.length - kept.length, candidates: out, changed: [...changed.values()] };
}

/** 마피아넷 바로가기(API 없음): 연관 키워드 도구와 네이버 상세 분석 */
export const mapiaLinks = (kw) => ({
  assoc: `https://ma-pia.net/keyword/association.php?keyword=${encodeURIComponent(kw)}`,
  analysis: `https://ma-pia.net/analysis/naver/?q=${encodeURIComponent(kw)}`,
});
