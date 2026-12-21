// 비즈헬프 매거진 공용 조각: 빌드(node)와 워커 양쪽에서 쓴다. node 전용 모듈(fs 등)을 쓰지 않는다.
// 항목 모양(item): { url, title, dek, cat, kind, img, imgAlt, credit, date, updated }

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 매거진 큰 섹션 = 리서치 장르 id. 비즈헬프는 '사장님의 문제를 어떻게 풀까'를 빠르게 나누는 장이다.
// 세무·법률·마케팅·정책·경제(최신 흐름과 업계 화제) + 사장님 본인의 돈·노후·건강(사장님 생활).
export const MAG_TOP = [
  { slug: 'tax', label: '세무', full: '세무·회계', guide: ['tax'], desc: '부가세·종합소득세·원천세 신고, 경비 처리, 바뀌는 세법. 세무서에서 막힌 문제를 어떻게 풀었는지 나눕니다.', hue: [16, 72] },
  { slug: 'law', label: '법률', full: '법률·노무', guide: [], desc: '상가 임대차·권리금·계약 분쟁·노무·개인정보·표시광고. 분쟁이 생겼을 때 먼저 할 일과 판례·법령 근거.', hue: [222, 52] },
  { slug: 'marketing', label: '마케팅', full: '마케팅·매출', guide: [], desc: '리뷰·플레이스·인스타·숏폼·배달앱 광고·검색광고. 손님을 늘린 방법과 실패한 이유를 숫자로 봅니다.', hue: [330, 55] },
  { slug: 'policy', label: '정책', full: '정책·지원금', guide: [], desc: '지원사업·정책자금·보증·바뀌는 제도. 누가, 얼마를, 언제까지, 어떻게 신청하는지.', hue: [150, 46] },
  { slug: 'economy', label: '경제', full: '경제·트렌드', guide: [], desc: '금리·환율·물가·소비 흐름, 자영업 폐업·창업 통계, 업계 화제와 가십. 가게 장사에 어떤 영향이 오는지.', hue: [38, 78] },
  { slug: 'life', label: '생활', full: '사장님 생활', guide: [], desc: '사장님 본인의 돈·노후·건강. 노란우산·연금·건강검진·보험처럼 일하면서 챙길 것.', hue: [345, 60] },
];
// 작은 섹션(큰 섹션 아래). guide: 기존 실무 가이드 카테고리
export const MAG_SUBS = [
  { slug: 'finance', label: '금융·대출', full: '금융·대출', parent: 'tax', guide: ['bank'], desc: '사업자통장·카드·대출·금리, 돈 관리의 기본.', hue: [190, 55] },
  { slug: 'labor', label: '노무·4대보험', full: '노무·4대보험', parent: 'law', guide: ['insurance'], desc: '직원 채용부터 4대보험·최저임금·퇴직금까지 사업주가 챙길 일.', hue: [210, 60] },
  { slug: 'startup', label: '창업·인허가', full: '창업·인허가', parent: 'law', guide: ['register'], desc: '사업자등록, 영업신고·인허가, 업종 선택 등 시작할 때 필요한 절차.', hue: [265, 48] },
  { slug: 'support', label: '지원금·정책자금', full: '지원금·정책자금', parent: 'policy', guide: ['support'], desc: '정책자금·보증·지원사업 공고를 대상·금액·기한·신청 순서로 정리합니다.', hue: [150, 46] },
  { slug: 'industry', label: '업종 리포트', full: '업종 리포트', parent: 'marketing', guide: [], desc: '업종별 손님 리뷰가 말해 주는 것, 원가·인허가·운영 체크포인트를 깊게 봅니다.', hue: [32, 80] },
  { slug: 'product', label: '제품·도구 분석', full: '제품·도구 분석', parent: 'marketing', guide: ['mail'], desc: 'POS·키오스크·카드단말기·배달앱·세무 프로그램을 사장님 입장에서 비교합니다.', hue: [300, 45] },
];
export const MAG_CATS = [...MAG_TOP, ...MAG_SUBS];
// 옛 섹션 주소·분류 호환(2026-12 개편 전 돈·건강·사장님)
export const CAT_ALIAS = { money: 'life', health: 'life', biz: 'tax' };
export const catOf = (slug) => MAG_CATS.find((c) => c.slug === slug) || MAG_CATS.find((c) => c.slug === CAT_ALIAS[slug]) || MAG_TOP[0];
export const topOf = (slug) => { const c = catOf(slug); return c.parent ? catOf(c.parent) : c; };
export const inTop = (top, slug) => catOf(slug).slug === top || catOf(slug).parent === top;
export const subsOf = (top) => MAG_SUBS.filter((c) => c.parent === top);
// 기존 실무 가이드 카테고리 → 매거진 섹션
export const GUIDE_TO_MAG = { tax: 'tax', support: 'support', insurance: 'labor', register: 'startup', bank: 'finance', mail: 'product' };
// 글 형식: 문제 해결 노트가 기본
export const KINDS = { solve: '해결', analysis: '분석', issue: '이슈', review: '리뷰' };
export const kindBadge = (k) => (KINDS[k] ? `<span class="mz-kind mz-kind-${k}">${KINDS[k]}</span>` : '');

// '고민 올리기' 띠
export const askBand = () => `<aside class="mz-askband" aria-label="고민 올리기"><div><b>가게 운영하다 막힌 문제가 있나요?</b><span>세금·법률·마케팅·지원금, 어떤 문제든 올려 주세요. 편집팀이 조사해 해결 글로 나눕니다.</span></div><a href="/mag/ask/">고민 올리기 →</a></aside>`;
// 기사 끝 띠: 그 글의 분야를 미리 고른 고민 올리기
export const askAfter = (genre) => `<aside class="mz-askband" aria-label="비슷한 고민 올리기"><div><b>이 글이 도움이 됐나요?</b><span>우리 가게 사정은 조금 다르다면, 비슷한 고민을 올려 주세요. 편집팀이 조사해 해결 글로 답합니다.</span></div><a href="/mag/ask/?genre=${esc(genre)}">비슷한 고민 올리기 →</a></aside>`;

// 기사 아래 '바로 써 볼 도구': 비즈헬프 계산기·판단기. kw 가 글 제목·키워드에 있을 때만 보여 준다.
export const TOOL_LINKS = [
  { url: '/tools/weekly-holiday-pay/', name: '주휴수당 계산기', genre: 'law', kw: ['주휴', '알바', '시급', '최저임금', '근로시간', '단시간'] },
  { url: '/tools/severance-pay/', name: '퇴직금 계산기', genre: 'law', kw: ['퇴직금', '퇴사', '근속', '퇴직'] },
  { url: '/tools/annual-leave/', name: '연차 계산기', genre: 'law', kw: ['연차', '휴가'] },
  { url: '/tools/income-tax/', name: '종합소득세 계산기', genre: 'tax', kw: ['종합소득세', '종소세', '소득세', '경비', '노란우산'] },
  { url: '/tools/delivery-fee/', name: '배달앱 주문 1건 손익 계산기', genre: 'marketing', kw: ['배달', '배달앱', '수수료', '광고비'] },
  { url: '/tools/national-pension/', name: '지역가입자 국민연금 보험료 계산기', genre: 'life', kw: ['국민연금', '연금 보험료', '지역가입자'] },
  { url: '/start/simplified-or-general/', name: '간이·일반과세자 판단기', genre: 'tax', kw: ['간이과세', '일반과세', '부가세', '부가가치세', '매입세액'] },
  { url: '/start/individual-or-corporation/', name: '개인사업자·법인 비교', genre: 'tax', kw: ['법인', '법인전환', '개인사업자'] },
  { url: '/start/industry-code/', name: '업종코드 찾기', genre: 'policy', kw: ['업종코드', '업종', '사업자등록'] },
  { url: '/start/apply/', name: '사업자등록 준비서류·홈택스 신청', genre: 'policy', kw: ['사업자등록', '개업', '창업', '홈택스'] },
  { url: '/tax-calendar/', name: '세금 신고 일정', genre: 'tax', kw: ['신고기한', '납부기한', '신고', '원천세', '부가세'] },
  { url: '/lookup/', name: '거래처 휴·폐업 조회', genre: 'law', kw: ['거래처', '폐업', '휴업', '사업자번호', '세금계산서'] },
];
export function toolsFor(text, n = 3) {
  const t = String(text || '');
  const hit = TOOL_LINKS.map((x) => ({ x, s: x.kw.filter((k) => t.includes(k)).length })).filter((o) => o.s).sort((a, b) => b.s - a.s).map((o) => o.x);
  return hit.slice(0, n); // 맞는 도구가 없으면 상자를 그리지 않는다(관련 없는 도구 노출 금지)
}
export const toolBox = (list) => (list.length ? `<section class="mz-atools" aria-labelledby="tools-h"><h2 id="tools-h">바로 써 볼 도구</h2><div class="mz-prod">${list.map((x) => `<a href="${esc(x.url)}"><b>${esc(x.name)}</b><span>비즈헬프 무료 도구 · 입력값은 저장하지 않습니다</span></a>`).join('')}</div></section>` : '');

// 오늘의 트렌드 칸(데이터는 portal.js 가 /api/research/trend-public 에서 채운다)
export const trendBlock = () => `<section class="mz-trend" aria-labelledby="trend-h" data-mag-trend>
  <header class="mz-trend-h"><h2 id="trend-h">오늘의 트렌드</h2><div class="mz-trend-tabs" role="tablist">${MAG_TOP.slice(0, 5).map((c, i) => `<button type="button" role="tab" data-genre="${c.slug}" aria-selected="${i === 0}">${c.label}</button>`).join('')}</div></header>
  <ol class="mz-trend-list" data-trend-list><li class="mz-trend-empty">지금 많이 찾는 키워드를 불러오고 있습니다.</li></ol>
</section>`;

export const INDUSTRIES = [
  { slug: 'restaurant', label: '음식점', kw: ['음식점', '식당', '외식', '배달', '위생', '식품'], lead: '배달앱 수수료, 원재료 가격, 위생·영업신고, 리뷰 관리까지 식당 운영의 숫자와 절차.' },
  { slug: 'cafe', label: '카페·베이커리', kw: ['카페', '커피', '베이커리', '디저트', '일회용'], lead: '원두·우유 원가, 일회용품 규제, 상권 경쟁과 단골을 만드는 리뷰 포인트.' },
  { slug: 'beauty', label: '미용·네일', kw: ['미용', '헤어', '네일', '피부', '뷰티'], lead: '미용업 신고, 예약·노쇼 관리, 시술 후기에서 반복되는 불만과 칭찬.' },
  { slug: 'academy', label: '학원·교습소', kw: ['학원', '교습', '교육', '수강'], lead: '학원 등록·교습비 게시, 강사 근로계약, 학부모 리뷰가 보는 기준.' },
  { slug: 'seller', label: '온라인 셀러', kw: ['통신판매', '스마트스토어', '쿠팡', '온라인', '쇼핑몰', '전자상거래'], lead: '통신판매업 신고, 부가세·정산 주기, 상세페이지와 상품 리뷰 분석.' },
  { slug: 'clinic', label: '병의원·약국', kw: ['병원', '의원', '약국', '의료', '치과', '한의원'], lead: '의료기관 세무와 인력 운영, 환자 후기에서 드러나는 서비스 품질.' },
  { slug: 'interior', label: '인테리어·시공', kw: ['인테리어', '시공', '건설', '공사', '리모델링'], lead: '건설업 등록 기준, 견적·계약 분쟁, 시공 후기에서 신뢰를 얻는 방법.' },
  { slug: 'lodging', label: '숙박·펜션', kw: ['숙박', '펜션', '민박', '게스트하우스', '호텔'], lead: '숙박업 신고, 예약 플랫폼 수수료, 성수기 가격과 숙박 후기 관리.' },
];

export const PRODUCTS = [
  { slug: 'pos', label: 'POS·키오스크', lead: '설치비·월 요금·수수료 구조와 업종별로 맞는 기능.' },
  { slug: 'card-terminal', label: '카드단말기·PG', lead: '가맹점 수수료, 정산 주기, 단말기 약정 조건 비교.' },
  { slug: 'delivery-app', label: '배달앱', lead: '중개수수료·배달비·광고 상품을 매출 구간별로 계산.' },
  { slug: 'accounting-sw', label: '세무·회계 프로그램', lead: '간편장부 앱과 기장 서비스, 홈택스 연동 범위.' },
  { slug: 'reservation', label: '예약·리뷰 플랫폼', lead: '네이버 예약·플레이스, 리뷰 관리 도구의 비용과 효과.' },
  { slug: 'payroll', label: '급여·근태 관리', lead: '출퇴근 기록, 급여 계산, 4대보험 연동 서비스.' },
];

// 사진이 없을 때 쓰는 섹션별 타이포 그래픽(SVG). 언론 사진 대신 쓴다.
export function catArt(catSlug, word = '', { w = 640, h = 400 } = {}) {
  const c = catOf(catSlug);
  const [hu, sat] = c.hue;
  const id = `g${catSlug}${(word.length * 7) % 97}`;
  const big = esc(String(word || c.label).replace(/[·].*$/, '').slice(0, 6));
  return `<svg class="mz-art" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(c.label)}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hu} ${sat}% 92%)"/><stop offset="1" stop-color="hsl(${(hu + 28) % 360} ${sat}% 78%)"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#${id})"/><circle cx="${w * 0.82}" cy="${h * 0.22}" r="${h * 0.32}" fill="hsl(${hu} ${sat}% 70% / .35)"/><circle cx="${w * 0.12}" cy="${h * 0.95}" r="${h * 0.42}" fill="hsl(${(hu + 40) % 360} ${sat}% 60% / .22)"/><text x="${w * 0.07}" y="${h * 0.62}" font-family="Pretendard, 'Noto Sans KR', sans-serif" font-weight="900" font-size="${h * 0.26}" letter-spacing="-6" fill="hsl(${hu} ${sat}% 22% / .88)">${big}</text><text x="${w * 0.07}" y="${h * 0.78}" font-family="Pretendard, sans-serif" font-weight="700" font-size="${h * 0.065}" fill="hsl(${hu} ${sat}% 25% / .7)">BIZHELP · ${esc(c.label)}</text></svg>`;
}

export function media(it, { eager = false, w = 640, h = 400 } = {}) {
  if (it.img) return `<img src="${esc(it.img)}" alt="${esc(it.imgAlt || '')}" width="${w}" height="${h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />`;
  return catArt(it.cat, it.artWord || '', { w, h });
}

const fmt = (d) => (d ? String(d).slice(0, 10).replace(/-/g, '.') : '');
const kicker = (it) => `${kindBadge(it.kind)}<span class="mz-kick" style="--h:${catOf(it.cat).hue[0]}">${esc(it.kicker || catOf(it.cat).full || catOf(it.cat).label)}</span>`;

// 리드(크게)
export const leadCard = (it) => `<article class="mz-lead">
  <a class="mz-lead-m" href="${esc(it.url)}">${media(it, { eager: true, w: 960, h: 600 })}</a>
  <div class="mz-lead-t">${kicker(it)}<h2><a href="${esc(it.url)}">${esc(it.title)}</a></h2>${it.dek ? `<p>${esc(it.dek)}</p>` : ''}<span class="mz-date">${fmt(it.updated || it.date)}</span></div>
</article>`;

// 사진+제목(중간)
export const featCard = (it) => `<article class="mz-feat"><a href="${esc(it.url)}"><span class="mz-m">${media(it)}</span>${kicker(it)}<h3>${esc(it.title)}</h3>${it.dek ? `<p>${esc(it.dek)}</p>` : ''}</a></article>`;

// 제목만(작게) — 사진 없는 헤드라인
export const headLine = (it, n) => `<li><a href="${esc(it.url)}">${n ? `<b class="mz-n">${n}</b>` : ''}<span>${kicker(it)}<strong>${esc(it.title)}</strong></span></a></li>`;

// 뉴스룸형 한 줄: 작은 사진 + 제목(+시각). 모든 기사에 사진을 붙인다.
const fmtT = (d) => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); return m ? `${m[2]}.${m[3]}${m[4] ? ` ${m[4]}:${m[5]}` : ''}` : ''; };
export const thumbRow = (it, { time = false } = {}) => `<li><a class="nr-row" href="${esc(it.url)}"><span class="nr-th">${media(it, { w: 240, h: 150 })}</span><span class="nr-rt">${kicker(it)}<strong>${esc(it.title)}</strong>${time && fmtT(it.updated || it.date) ? `<time>${fmtT(it.updated || it.date)}</time>` : ''}</span></a></li>`;

// 섹션 블록(뉴스룸형): 사진 기사 1 + 썸네일 줄 4
export function sectionBlock(cat, items, more) {
  if (!items.length) return '';
  const [first, ...rest] = items;
  return `<section class="mz-sec nr-sec" style="--h:${catOf(cat.slug).hue[0]}" aria-labelledby="sec-${cat.slug}">
  <header class="mz-sec-h"><h2 id="sec-${cat.slug}"><a href="${esc(more)}">${esc(cat.full || cat.label)}</a></h2><a href="${esc(more)}">더 보기 →</a></header>
  <div class="mz-sec-b">${featCard(first)}<ol class="nr-rows">${rest.slice(0, 4).map((x) => thumbRow(x, { time: true })).join('')}</ol></div>
</section>`;
}

export const industryTiles = () => `<div class="mz-ind">${INDUSTRIES.map((x, i) => `<a href="/mag/industry/${x.slug}/" style="--h:${(i * 41 + 18) % 360}"><b>${esc(x.label)}</b><span>${esc(x.lead)}</span></a>`).join('')}</div>`;
export const productTiles = () => `<div class="mz-prod">${PRODUCTS.map((x) => `<a href="/mag/product/${x.slug}/"><b>${esc(x.label)}</b><span>${esc(x.lead)}</span></a>`).join('')}</div>`;

// 메인 앞면(뉴스룸형 3단): 톱기사+부톱 2 | 주요 기사 4 | 최신 기사 6. 워커가 D1 발행 기사로 같은 틀을 다시 그린다.
export const FRONT_N = 13;
export function frontBlock(items) {
  const [lead, ...rest] = items;
  if (!lead) return '';
  const subs = rest.slice(0, 2);
  const main = rest.slice(2, 6);
  const latest = rest.slice(6, 12);
  return `<div class="nr-front">
  <div class="nr-col nr-col-a">${leadCard(lead)}${subs.length ? `<div class="nr-subs">${subs.map(featCard).join('')}</div>` : ''}</div>
  ${main.length ? `<section class="nr-col nr-col-b" aria-labelledby="nr-main-h"><h2 class="nr-h" id="nr-main-h">주요 기사</h2><ol class="nr-rows">${main.map((x) => thumbRow(x)).join('')}</ol></section>` : ''}
  ${latest.length ? `<section class="nr-col nr-col-c" aria-labelledby="nr-new-h"><h2 class="nr-h" id="nr-new-h"><span class="nr-live" aria-hidden="true"></span>최신 기사</h2><ol class="nr-rows nr-rows-s">${latest.map((x) => thumbRow(x, { time: true })).join('')}</ol></section>` : ''}
</div>
`;
}

// 뉴스룸 날짜 줄(워커가 요청 시각 KST로 다시 채운다)
export function dateLine(todayCount = 0, now = new Date()) {
  const k = new Date(now.getTime() + 9 * 3600e3);
  const d = `${k.getUTCFullYear()}년 ${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 ${'일월화수목금토'[k.getUTCDay()]}요일`;
  return `<b>비즈헬프 뉴스룸</b><span>${d}</span>${todayCount ? `<span class="nr-new">오늘 새 기사 ${todayCount}건</span>` : ''}<span class="nr-dl-d">세무·법률·마케팅·정책·경제, 사장님이 알아야 할 소식</span><a href="/mag/">전체 기사 →</a>`;
}

export const itemListLd = (items, name) => ({
  '@context': 'https://schema.org', '@type': 'ItemList', name,
  itemListElement: items.slice(0, 10).map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: `https://bizhelp.kr${x.url}`, name: x.title })),
});
