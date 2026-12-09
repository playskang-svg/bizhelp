// 비즈헬프 매거진 공용 조각: 빌드(node)와 워커 양쪽에서 쓴다. node 전용 모듈(fs 등)을 쓰지 않는다.
// 항목 모양(item): { url, title, dek, cat, img, imgAlt, credit, date, updated }

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 매거진 큰 섹션(40대 이상 독자): 돈·건강·정책·라이프 + 사장님(사업자 실무)
export const MAG_TOP = [
  { slug: 'money', label: '돈', full: '돈·재테크', desc: '재테크·연금·노후자금·대출·세금·절약. 내 지갑에 바로 닿는 숫자를 정리합니다.', hue: [38, 78] },
  { slug: 'health', label: '건강', full: '건강', desc: '중장년 건강검진·질환 예방·건강보험·영양. 병원 가기 전에 알아 둘 것.', hue: [158, 50] },
  { slug: 'policy', label: '정책', full: '정책·제도', desc: '복지·지원금·연금·의료·주거 제도, 무엇이 바뀌고 누가 받는지.', hue: [214, 62] },
  { slug: 'life', label: '라이프', full: '라이프스타일', desc: '잘 먹고 잘 사는 법. 식생활·레시피·여행·취미·주거·제품 리뷰.', hue: [345, 60] },
  { slug: 'biz', label: '사장님', full: '사장님 실무', desc: '세무·지원금·노무·창업·업종 리포트·제품 분석까지 사업자 실무.', hue: [16, 72] },
];
// 사장님 아래 작은 섹션(기존 실무 가이드 카테고리와 연결)
export const MAG_SUBS = [
  { slug: 'tax', label: '세무·회계', parent: 'biz', guide: ['tax'], desc: '부가세·종합소득세·원천세 신고와 경비 처리, 바뀌는 세법을 사장님 기준으로 풉니다.', hue: [16, 72] },
  { slug: 'support', label: '지원금·정책자금', parent: 'biz', guide: ['support'], desc: '정책자금·보증·지원사업 공고를 대상·금액·기한·신청 순서로 정리합니다.', hue: [150, 46] },
  { slug: 'labor', label: '노무·4대보험', parent: 'biz', guide: ['insurance'], desc: '직원 채용부터 4대보험·최저임금·퇴직금까지 사업주가 챙길 일.', hue: [210, 60] },
  { slug: 'startup', label: '창업·등록', parent: 'biz', guide: ['register'], desc: '사업자등록, 인허가, 업종 선택 등 시작할 때 필요한 절차.', hue: [265, 48] },
  { slug: 'finance', label: '금융·통장', parent: 'biz', guide: ['bank'], desc: '사업자통장·카드·대출·금리, 돈 관리의 기본.', hue: [190, 55] },
  { slug: 'industry', label: '업종 리포트', parent: 'biz', guide: [], desc: '업종별 손님 리뷰가 말해 주는 것, 원가·인허가·운영 체크포인트를 깊게 봅니다.', hue: [32, 80] },
  { slug: 'product', label: '제품 분석', parent: 'biz', guide: [], desc: 'POS·키오스크·카드단말기·배달앱·세무 프로그램을 사장님 입장에서 비교합니다.', hue: [330, 55] },
];
export const MAG_CATS = [...MAG_TOP, ...MAG_SUBS];
export const catOf = (slug) => MAG_CATS.find((c) => c.slug === slug) || MAG_TOP[4];
export const topOf = (slug) => { const c = catOf(slug); return c.parent ? catOf(c.parent) : c; };
export const inTop = (top, slug) => slug === top || catOf(slug).parent === top;
// 기존 실무 가이드 카테고리 → 사장님 하위 섹션
export const GUIDE_TO_MAG = { tax: 'tax', support: 'support', insurance: 'labor', register: 'startup', bank: 'finance' };

// 오늘의 트렌드 칸(데이터는 portal.js 가 /api/research/trend-public 에서 채운다)
export const trendBlock = () => `<section class="mz-trend" aria-labelledby="trend-h" data-mag-trend>
  <header class="mz-trend-h"><h2 id="trend-h">오늘의 트렌드</h2><div class="mz-trend-tabs" role="tablist">${MAG_TOP.slice(0, 4).map((c, i) => `<button type="button" role="tab" data-genre="${c.slug}" aria-selected="${i === 0}">${c.label}</button>`).join('')}</div></header>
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
const kicker = (it) => `<span class="mz-kick" style="--h:${catOf(it.cat).hue[0]}">${esc(it.kicker || catOf(it.cat).full || catOf(it.cat).label)}</span>`;

// 리드(크게)
export const leadCard = (it) => `<article class="mz-lead">
  <a class="mz-lead-m" href="${esc(it.url)}">${media(it, { eager: true, w: 960, h: 600 })}</a>
  <div class="mz-lead-t">${kicker(it)}<h2><a href="${esc(it.url)}">${esc(it.title)}</a></h2>${it.dek ? `<p>${esc(it.dek)}</p>` : ''}<span class="mz-date">${fmt(it.updated || it.date)}</span></div>
</article>`;

// 사진+제목(중간)
export const featCard = (it) => `<article class="mz-feat"><a href="${esc(it.url)}"><span class="mz-m">${media(it)}</span>${kicker(it)}<h3>${esc(it.title)}</h3>${it.dek ? `<p>${esc(it.dek)}</p>` : ''}</a></article>`;

// 제목만(작게) — 사진 없는 헤드라인
export const headLine = (it, n) => `<li><a href="${esc(it.url)}">${n ? `<b class="mz-n">${n}</b>` : ''}<span>${kicker(it)}<strong>${esc(it.title)}</strong></span></a></li>`;

// 섹션 블록: 큰 글 1 + 제목 3
export function sectionBlock(cat, items, more) {
  if (!items.length) return '';
  const [first, ...rest] = items;
  return `<section class="mz-sec" aria-labelledby="sec-${cat.slug}">
  <header class="mz-sec-h"><h2 id="sec-${cat.slug}">${esc(cat.label)}</h2><a href="${esc(more)}">더 보기 →</a></header>
  <div class="mz-sec-b">${featCard(first)}<ol class="mz-heads">${rest.slice(0, 4).map((x) => headLine(x)).join('')}</ol></div>
</section>`;
}

export const industryTiles = () => `<div class="mz-ind">${INDUSTRIES.map((x, i) => `<a href="/mag/industry/${x.slug}/" style="--h:${(i * 41 + 18) % 360}"><b>${esc(x.label)}</b><span>${esc(x.lead)}</span></a>`).join('')}</div>`;
export const productTiles = () => `<div class="mz-prod">${PRODUCTS.map((x) => `<a href="/mag/product/${x.slug}/"><b>${esc(x.label)}</b><span>${esc(x.lead)}</span></a>`).join('')}</div>`;

// 메인 앞면(리드+주요+많이 본 글). 워커가 D1 발행 기사로 같은 틀을 다시 그린다.
export function frontBlock(items) {
  const [lead, ...rest] = items;
  if (!lead) return '';
  const side = rest.slice(0, 2);
  const picks = rest.slice(2, 7);
  return `<div class="mz-front">
  ${leadCard(lead)}
  <div class="mz-front-side">
    <div class="mz-mini">${side.map(featCard).join('')}</div>
    ${picks.length ? `<section class="mz-pick" aria-labelledby="pick-h"><h2 id="pick-h">에디터 픽</h2><ol class="mz-heads mz-heads-n">${picks.map((x, i) => headLine(x, i + 1)).join('')}</ol></section>` : ''}
  </div>
</div>
`;
}

export const itemListLd = (items, name) => ({
  '@context': 'https://schema.org', '@type': 'ItemList', name,
  itemListElement: items.slice(0, 10).map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: `https://bizhelp.kr${x.url}`, name: x.title })),
});
