// 머니핀다 소개·가이드·공개 링크 화면. 스크립트는 전부 /js 로 분리한다(CSP script-src 'self').
import { GUIDES } from './guides.generated.js';
import { AFF_PAGE, AFF_GUIDE, AFF_NOTICE } from './affiliate.js';

const BASE = 'https://money.pinda.kr';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const html = (body, status = 200, extra = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', ...extra } });

const BIZ_CATS = [['I2', '음식점·카페', '🍚'], ['G2', '소매·유통', '🛍️'], ['S2', '수리·미용', '🛠️'], ['N1', '시설·임대', '🧹'], ['M1', '전문·기술', '📐'], ['L1', '부동산', '🏢'], ['P1', '교육', '📚'], ['Q1', '병원·건강', '🩺'], ['R1', '예술·스포츠', '⚽'], ['I1', '숙박', '🛏️']];

const NAV = [
  ['/lookup', '사업자 조회'], ['/biz', '가게 찾기'], ['/insights', '상권 분석'], ['/accounting', '간편회계시스템'], ['/vat', '부가세'],
  ['/payroll', '급여'], ['/bill', '세금계산서'], ['/guide', '블로그'], ['/help', '이용 안내'],
];

function layout({ title, desc, path, body, noindex = false, ld = '', notice = false }) {
  const nav = NAV.map(([h, t]) => `<a href="${h}"${path === h || path.startsWith(`${h}/`) ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const keywords = [
    '머니핀다',
    '핀다머니',
    '머니핀다 간편회계시스템',
    '개인사업자 회계',
    '간편회계프로그램',
    '간편회계',
    '복식부기',
    '부가세계산기',
    '부가가치세 계산기',
    '일반과세자 부가세 계산',
    '간이과세자 부가세계산기',
    '매입세액공제 계산',
    '부가세 예정고지',
    '종합소득세 계산기',
    '종소세 모의계산',
    '단순경비율 기준경비율',
    '3.3% 계산기',
    '3.3 원천징수 계산기',
    '프리랜서 원천징수 영수증',
    '프리랜서 3.3 세금 환급',
    '사업자등록번호 조회',
    '휴폐업조회',
    '국세청 사업자등록상태조회',
    '전자세금계산서 계산기',
    '세금계산서 역발행',
    '소상공인 회계',
    '소상공인 절세방법',
    '급여명세서 무료 양식',
    '주휴수당 계산기',
    '4대보험 계산기 2026',
    '일용직 소득세 계산',
    '상권분석 무료',
    '소상공인 상권정보시스템',
    '가게 찾기',
    '소상공인 정책자금 2026',
  ].join(', ');
  const baseLd = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${BASE}/#website`,
        url: `${BASE}/`,
        name: '머니핀다',
        alternateName: ['핀다머니', '핀다 머니', '머니핀다 간편회계시스템', '머니핀다 간편회계', '머니핀다 회계'],
        description: '개인사업자 무료 간편회계, 부가세계산기, 3.3% 계산기, 사업자등록번호 조회',
        inLanguage: 'ko-KR',
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${BASE}/biz?find={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${BASE}/#app`,
        name: '머니핀다 간편회계시스템',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'All',
        url: `${BASE}/app`,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'KRW',
        },
        description: '회원가입 없이 브라우저에서 바로 쓰는 무료 개인사업자 간편회계시스템, 부가세계산기, 3.3% 계산기',
      },
      {
        '@type': 'Organization',
        '@id': `${BASE}/#organization`,
        name: '머니핀다',
        url: `${BASE}/`,
        logo: `${BASE}/og.png`,
      },
    ],
  }).replace(/</g, '\\u003c')}</script>`;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="keywords" content="${keywords}"><meta name="author" content="머니핀다">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${BASE}${path === '/' ? '/' : esc(path)}"><meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">`}
<meta name="naver-site-verification" content="7b2a08bc5d94fa1590e0a2037d88467d0e75ab09"><meta property="og:type" content="website"><meta property="og:site_name" content="머니핀다"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${BASE}${esc(path)}"><meta property="og:image" content="${BASE}/og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/fonts/pretendard.css"><link rel="stylesheet" href="/site.css"><link rel="alternate" type="application/rss+xml" title="머니핀다 블로그" href="${BASE}/rss.xml">${baseLd}${ld}</head>
<body><a class="skip" href="#main">본문으로 건너뛰기</a>
<header class="top"><div class="wrap top-in"><a class="logo" href="/"><span class="seal" aria-hidden="true">핀</span>머니핀다</a>
<nav class="desk" aria-label="주 메뉴">${nav}</nav>
<details class="menu"><summary aria-label="메뉴 열기"><span></span><span></span><span></span></summary><nav aria-label="주 메뉴 (모바일)">${nav}</nav></details>
<a class="btn small" href="/app">간편회계시스템 열기</a></div></header>
<main id="main">${notice ? AFF_NOTICE : ''}${body}</main>
<footer class="foot"><div class="wrap foot-in"><div><strong>머니핀다(핀다머니) 간편회계시스템</strong><p>혼자 간편회계시스템을 쓰는 사장님을 위한 회계 도구입니다.<br>가입이 없고 간편회계시스템은 이 브라우저에만 저장되며, 서버에 개인정보를 남기지 않습니다.<br>세무 대리 서비스가 아니며, 화면의 세액은 신고 전 참고용 추정치입니다.</p></div>
<nav aria-label="바닥 메뉴"><a href="/cert">자료 가져오기</a><a href="/terms">이용약관</a><a href="/privacy">개인정보 처리방침</a></nav></div></footer>
<script type="module" src="/js/site.js"></script></body></html>`;
}

// 제휴 배너는 기능을 쓴 뒤 보이도록 머리말과 첫 본문 다음에 넣는다. 고지 문구는 쿠팡 가이드대로 페이지 맨 위에 둔다.
const withAff = (body, aff) => { const end = body.indexOf('</section>', body.indexOf('</section>') + 1) + '</section>'.length; return body.slice(0, end) + aff + body.slice(end); };
const page = (path, title, desc, body, opt = {}) => html(layout({ title, desc, path, body: AFF_PAGE[path] ? withAff(body, AFF_PAGE[path]) : body, notice: !!AFF_PAGE[path], ...opt }));

const hero = (kicker, h1, lead, cta = '') => `<section class="pagehead"><div class="wrap"><p class="kicker">${kicker}</p><h1>${h1}</h1><p class="lead">${lead}</p>${cta}</div></section>`;
const vatCalc = `<form class="receipt flat" data-widget="vat-mini" aria-label="부가세계산">
<label>매출 공급가액<input inputmode="numeric" name="sale" value="30,000,000"></label>
<label>세금계산서·카드 매입 공급가액<input inputmode="numeric" name="buy" value="12,000,000"></label>
<dl><div><dt>매출세액</dt><dd data-out="salesVat">3,000,000원</dd></div><div><dt>매입세액</dt><dd data-out="buyVat">−1,200,000원</dd></div><div class="sum"><dt>납부 예상</dt><dd data-out="payable">1,800,000원</dd></div></dl>
<p class="fine">일반과세자 기준, 공제 전 추정입니다. 간이과세자 계산과 불공제 구분은 간편회계시스템에서 됩니다.</p></form>`;
const start = (label = '가입 없이 간편회계시스템 시작') => `<p class="cta"><a class="btn" href="/app">${label}</a></p>`;
const faq = list => `<section class="band"><div class="wrap"><h2>자주 묻는 내용</h2><div class="faq">${list.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></div></section>`;
const rows = list => `<ol class="rows">${list.map(([t, d, tag]) => `<li><h3>${t}</h3><p>${d}</p>${tag ? `<span class="tag">${tag}</span>` : ''}</li>`).join('')}</ol>`;

const guideCards = list => `<ul class="gcards">${list.map(g => `<li><a href="/guide/${g.slug}"><img class="gthumb" src="/guide-img/${g.slug}.webp" alt="" loading="lazy" width="640" height="400"><small>${esc(g.category)}</small><strong>${esc(g.title)}</strong></a></li>`).join('')}</ul>`;

function home() {
  const card = (tone, title, text, href, mock) => `<li class="sol ${tone}"><h3>${title}</h3><p>${text}</p><a class="sol-go" href="${href}">바로 쓰기 <span aria-hidden="true">→</span></a><div class="sol-mock" aria-hidden="true">${mock}</div></li>`;
  const tiles = list => `<div class="tiles">${list.map(([k, v]) => `<div><small>${k}</small><strong>${v}</strong></div>`).join('')}</div>`;
  const body = `<section class="mhero"><div class="wrap"><p class="mhero-sub">작은 가게의 돈 관리, 가입 없이 바로</p>
<h1>머니핀다로 시작하는<br><span class="typed" data-typed="거래처 확인|자동 회계|부가세 계산|급여 계산|상권 분석">거래처 확인</span></h1>
<form class="bigsearch" data-widget="search" role="search"><label class="skip" for="home-q">사업자번호 또는 업종</label><input id="home-q" name="q" placeholder="사업자번호 10자리 또는 업종(예: 카페)" autocomplete="off" required maxlength="40"><button class="btn">찾기</button></form>
<p class="fine">입력한 내용은 저장하지 않습니다.</p></div></section>
<section class="band solutions"><div class="wrap"><h2>머니핀다로 하는 일</h2><ul class="sols">
${card('t-gray', '사업자 조회와 가게 찾기', '번호로 휴폐업과 과세 유형을 확인하고, 지역과 업종으로 가게를 찾습니다.', '/biz', '<div class="pills"><span><b>계속</b> 예시상회 · 일반과세자</span><span><b>휴업</b> 샘플식당 · 간이과세자</span><span><b>폐업</b> 보기공방 · 면세사업자</span></div>')}
${card('t-green', '세금계산서 작성', '거래처를 고르고 금액만 넣으면 세액이 계산되고 간편회계시스템에도 들어갑니다.', '/bill', tiles([['공급가액', '1,000,000원'], ['세액', '100,000원']]))}
${card('t-ochre', '간편회계시스템', '거래를 적거나 CSV를 올리면 분개와 손익까지 정리됩니다. 부가세 예상액도 함께 봅니다.', '/accounting', tiles([['매출', '24,000,000원'], ['매입', '11,000,000원'], ['인건비', '5,000,000원'], ['영업이익', '8,000,000원']]))}
${card('t-mint', '급여와 4대보험', '정규직, 일용직, 3.3%까지 공제액을 계산하고 명세서 링크를 만듭니다.', '/payroll', tiles([['지급액', '2,500,000원'], ['실수령 예상', '2,260,000원']]))}
${card('t-gray', '골목상권 분석', '시군구와 업종을 고르면 상가 수, 행정동 분포, 인근 지역 비교를 보여 줍니다.', '/insights', '<ul class="bars"><li><div class="bar"><i style="width:82%"></i></div></li><li><div class="bar"><i style="width:55%"></i></div></li><li><div class="bar"><i style="width:30%"></i></div></li></ul>')}
</ul><p class="fine center">카드 안의 숫자와 상호는 설명을 위한 예시입니다.</p></div></section>
<section class="band"><div class="wrap"><h2>세금, 쉽게 읽어 보세요</h2>${guideCards(GUIDES.slice(0, 8))}<p class="cta"><a class="btn ghost" href="/guide">글 전체 보기</a></p></div></section>
<section class="band alt"><div class="wrap split-light"><h2>개인정보를 남기지 않습니다</h2><ul class="plain"><li>회원가입이 없습니다. 이메일도 비밀번호도 받지 않습니다.</li><li>간편회계시스템과 거래처, 직원 급여는 지금 쓰는 브라우저에만 저장됩니다.</li><li>머니핀다 서버에는 데이터베이스가 없습니다.</li></ul><p class="cta"><a class="btn ghost small" href="/privacy">어떻게 처리하는지 보기</a></p></div></section>`;
  return page('/', '머니핀다(핀다머니) 간편회계시스템 — 무료 개인사업자 간편회계 · 부가세계산기 · 3.3% 계산기 · 사업자조회', '머니핀다(핀다머니)는 회원가입 없이 브라우저에서 바로 쓰는 무료 개인사업자 간편회계시스템입니다. 부가세계산기, 3.3% 프리랜서 원천징수 계산기, 사업자등록번호 휴폐업조회, 전자세금계산서 계산, 골목상권 분석을 안전하게 제공합니다.', body);
}

function lookup() {
  const body = hero('사업자 조회', '계약 전에 번호 하나만 넣어 보세요', '거래처가 지금도 영업 중인지, 일반과세자인지 간이과세자인지 국세청 자료로 확인합니다. 가입 없이 쓸 수 있습니다.') + `
<section class="band"><div class="wrap narrow"><form class="tool" data-widget="lookup"><label>사업자등록번호 10자리<input name="biz_no" inputmode="numeric" autocomplete="off" placeholder="000-00-00000" required maxlength="12"></label><button class="btn">조회</button></form><div class="result" data-result aria-live="polite"></div>
<p class="fine">조회 결과는 국세청 사업자등록 상태 자료 기준이며 저장하지 않습니다.</p></div></section>
<section class="band alt"><div class="wrap"><h2>휴폐업조회와 사업자 상태조회로 알 수 있는 것</h2>${rows([
    ['번호 유효성', '체크섬으로 잘못 적은 번호를 먼저 걸러 냅니다.'],
    ['사업 상태', '계속사업자, 휴업자, 폐업자 중 무엇인지와 폐업일을 보여 줍니다.'],
    ['과세 유형', '일반과세자, 간이과세자, 면세사업자를 구분합니다. 세금계산서를 받을 수 있는 상대인지 판단할 때 씁니다.'],
    ['거래처 간편회계시스템 연결', '확인한 거래처를 간편회계시스템에 저장해 두면 세금계산서 작성 때 자동으로 채웁니다. 간편회계시스템은 이 브라우저에만 저장됩니다.'],
  ])}<p class="note">상호나 대표자 이름으로 찾는 검색은 아직 없습니다. 사업자번호를 아는 경우에만 조회됩니다.</p></div></section>`;
  return page('/lookup', '사업자등록번호 조회, 휴폐업·과세유형 상태 무료 확인 | 머니핀다', '사업자등록번호만 넣으면 휴폐업조회와 사업자 상태조회가 바로 됩니다. 계속·휴업·폐업 여부와 일반·간이·면세 과세 유형을 가입 없이 무료로 확인하세요.', body);
}

function biz() {
  const body = `<section class="mhero small"><div class="wrap"><h1>우리 동네 가게,<br>지역과 업종으로 찾아보세요</h1></div></section>
<section class="band"><div class="wrap"><form class="bigsearch" data-widget="biz" role="search"><label class="skip" for="biz-q">업종</label><input id="biz-q" name="find" list="biz-upjong" placeholder="업종 입력 (예: 카페, 세탁소)" autocomplete="off" maxlength="40"><datalist id="biz-upjong"></datalist><button class="btn">찾기</button>
<div class="biz-area"><select name="sido" aria-label="광역"><option value="">광역</option></select><select name="sgg" aria-label="시군구"><option value="">시군구</option></select></div></form>
<div class="cats" data-cats>${BIZ_CATS.map(([c, t, i]) => `<button type="button" data-cat="${c}"><span aria-hidden="true">${i}</span>${t}</button>`).join('')}</div>
<div class="biz-out" data-result aria-live="polite"><p>불러오는 중입니다.</p></div>
<p class="fine">소상공인시장진흥공단 상가 정보 기준입니다. 최근 개업이나 폐업은 반영되지 않았을 수 있으니 거래 전에는 <a href="/lookup">사업자번호로 상태를 확인</a>해 주세요.</p></div></section>` + faq([
    ['어떤 정보를 볼 수 있나요?', '공공 상가 정보에 있는 상호, 업종, 도로명 주소입니다. 대표자 이름과 전화번호는 제공하지 않습니다.'],
    ['상호나 대표자 이름으로 찾을 수 있나요?', '아직은 지역과 업종으로만 찾습니다. 공공 상가 정보에 상호 검색 기능이 없기 때문입니다.'],
    ['휴폐업 여부는 어떻게 확인하나요?', '사업자등록번호를 알면 <a href="/lookup">사업자 조회</a>에서 국세청 자료로 확인합니다.'],
    ['이용료가 있나요?', '없습니다. 가입도 필요 없습니다.'],
    ['내 가게 정보가 잘못 나옵니다.', '머니핀다는 공공 데이터를 그대로 보여 주고 따로 저장하지 않습니다. 정보 수정은 데이터 제공 기관인 소상공인시장진흥공단에 요청해 주세요.'],
  ]);
  return page('/biz', '우리 동네 가게 찾기 - 지역·업종별 상가 검색 | 머니핀다', '시군구와 업종을 고르면 그 지역의 가게 상호와 주소를 무료로 찾아 줍니다. 음식점, 카페, 수리, 부동산, 병원까지 공공 상가 정보를 가입 없이 검색하세요.', body);
}

function insights() {
  const body = hero('골목상권 분석', '가게 낼 자리, 주변에 뭐가 있는지 먼저 세어 봅니다', '주소와 반경을 넣으면 그 안에 있는 상가를 업종별로 집계합니다. 소상공인시장진흥공단의 공개 상가 정보를 씁니다.') + `
<section class="band report-band"><div class="wrap narrow"><h2>우리 동네 업종 리포트</h2><form class="tool col" data-widget="report"><label>시도<select name="sido" required><option value="">불러오는 중</option></select></label><label>시군구<select name="sgg" required><option value="">시도를 먼저 고르세요</option></select></label><label>업종 찾기<input name="find" list="upjong-list" placeholder="예: 카페, 편의점" required autocomplete="off"><datalist id="upjong-list"></datalist></label><button class="btn">리포트 보기</button></form><div class="result" data-result aria-live="polite"></div>
<p class="fine">상가 수와 주민 수로 계산합니다. PDF와 CSV로 받을 수 있습니다. 매출, 영업이익, 유동인구, 임대료는 들어 있지 않습니다.</p>
<h3 class="pop">자주 보는 조합</h3><ul class="pop-list"><li><button type="button" data-pick="11|11680|카페">강남구 카페</button></li><li><button type="button" data-pick="11|11440|카페">마포구 카페</button></li><li><button type="button" data-pick="41|41220|편의점">평택시 편의점</button></li><li><button type="button" data-pick="50|50110|백반/한정식">제주시 백반/한정식</button></li><li><button type="button" data-pick="11|11740|피부 관리실">강동구 피부 관리실</button></li></ul></div></section>
<section class="band alt"><div class="wrap narrow"><h2>주소 반경으로 세어 보기</h2><form class="tool col" data-widget="stores"><label>주소 또는 동네<input name="q" placeholder="예: 서울 마포구 연남동" required maxlength="80"></label><label>반경<select name="radius"><option value="300">300m</option><option value="500" selected>500m</option><option value="1000">1km</option><option value="2000">2km</option></select></label><button class="btn">집계하기</button></form><div class="result" data-result aria-live="polite"></div>
<p class="fine">주소 좌표는 OpenStreetMap 검색으로 찾습니다. 입력한 주소는 저희 서버를 거쳐 전달되고 저장하지 않습니다.</p></div></section>
<section class="band alt"><div class="wrap"><h2>숫자를 읽는 법</h2>${rows([
    ['같은 업종이 몇 곳인가', '많다고 나쁜 자리는 아닙니다. 수요가 검증된 골목일 수도 있으니 평일과 주말에 직접 걸어 보고 판단하세요.'],
    ['없는 업종은 왜 없나', '비어 있는 업종은 기회이거나 수요가 없다는 신호입니다. 인근 동네와 비교해 보면 어느 쪽인지 드러납니다.'],
    ['이 자료가 말해 주지 않는 것', '유동인구, 임대료, 실제 매출은 들어 있지 않습니다. 입점 결정은 이 숫자만으로 하지 마세요.'],
  ])}</div></section>`;
  return page('/insights', '골목상권 분석 - 반경 내 업종 수 집계 | 머니핀다', '주소와 반경을 넣으면 골목상권의 상가를 업종별로 세어 줍니다. 창업 입지를 고를 때 경쟁 업종이 몇 곳인지 가입 없이 무료로 확인하세요.', body);
}

function accounting() {
  const body = hero('간편회계시스템', '회계를 몰라도 쓰는 간편회계시스템', '거래를 적으면 계정과목을 고르고 복식부기 분개까지 끝냅니다. 세금 신고를 직접 하고 싶은 사장님께 맞습니다.', start()) + `
<section class="band"><div class="wrap"><h2>간편장부 서식이나 기장 대행과 무엇이 다른가</h2><div class="tablewrap"><table class="compare"><thead><tr><th></th><th>세무 대리</th><th>머니핀다</th></tr></thead><tbody>
<tr><th>비용</th><td>매달 기장료, 신고 때 조정료</td><td>공개 베타 기간 무료</td></tr>
<tr><th>간편회계시스템</th><td>증빙을 모아 보내면 담당자가 작성</td><td>직접 입력하거나 CSV를 올리면 즉시 분개</td></tr>
<tr><th>세금 신고</th><td>대리인이 신고</td><td>정리된 값을 보고 홈택스에서 직접 신고</td></tr>
<tr><th>현황 확인</th><td>요청해야 받는 경우가 많음</td><td>매출·매입·손익을 언제든 조회</td></tr>
<tr><th>잘 맞는 경우</th><td>거래가 많고 세무 판단이 복잡한 사업장</td><td>거래가 단순한 1인·소규모 사업장</td></tr>
</tbody></table></div></div></section>
<section class="band alt"><div class="wrap"><h2>이런 분께 맞습니다</h2><ul class="plain"><li>기장료가 부담돼서 신고를 직접 해 보려는 분</li><li>막 개업해서 아직 매출이 크지 않은 분</li><li>회계 용어를 몰라 간편회계시스템과 신고가 막막한 분</li></ul></div></section>
<section class="band"><div class="wrap"><h2>들어 있는 기능</h2>${rows([
    ['간편회계시스템', '거래를 입력하거나 CSV로 올리면 적요와 거래처 이름을 보고 계정과목을 자동으로 고릅니다. 틀리면 바로 고칠 수 있습니다.'],
    ['매출·매입 관리', '기간별, 유형별, 거래처별로 매출과 매입, 영업손익을 봅니다.'],
    ['계좌 모아 보기', '여러 계좌를 별칭으로 등록하고 거래와 연결해 잔액을 함께 봅니다. 은행 CSV를 올리면 내역이 들어옵니다. CSV는 브라우저 안에서만 읽습니다.'],
    ['받을 돈·줄 돈', '거래처별 미수금과 미지급금이 자동으로 합산됩니다.'],
    ['받을 돈 청구', '금액과 입금 계좌가 적힌 청구 링크를 만들어 문자나 메신저로 보냅니다. 내용은 링크 안에 들어 있고 서버에 저장되지 않습니다.'],
    ['세금 준비', '부가세, 종합소득세, 법인세 예상액을 계산하고 신고에 쓸 값을 정리합니다.'],
    ['급여', '공제액과 실수령액을 계산하고 명세서 링크를 만듭니다.'],
    ['세금계산서', '필수 칸만 채우는 양식으로 작성하고 인쇄하며 간편회계시스템에 자동 반영합니다.'],
    ['복식부기와 재무제표', '분개장, 시산표, 손익계산서, 재무상태표를 만들고 CSV로 받습니다. 복식부기 신고 대상이 아닌 개인사업자는 기장세액공제도 검토해 보세요.'],
    ['백업과 옮기기', '간편회계시스템 전체를 파일 하나로 내려받아 보관하고, 다른 기기나 브라우저에서 불러옵니다. 동업자와 함께 쓸 때도 이 파일을 주고받습니다.'],
  ])}</div></section>
<section class="band alt"><div class="wrap"><h2>요금</h2><div class="price"><div><h3>공개 베타</h3><p class="amount">0원</p><p>위 기능을 인원과 건수 제한 없이 씁니다. 유료 요금제를 도입하게 되면 시작 30일 전에 사이트에 알립니다. 간편회계시스템은 원래 사장님 브라우저에 있으므로 언제든 파일로 내려받을 수 있습니다.</p></div></div>${start('지금 시작하기')}</div></section>` + faq([
    ['회계 지식이 전혀 없는데 쓸 수 있나요?', '차변과 대변을 몰라도 됩니다. 매출인지 지출인지, 얼마인지, 증빙이 무엇인지만 고르면 분개는 자동으로 만들어집니다.'],
    ['신고 기한을 놓칠까 걱정입니다.', '대시보드에 다음 부가세 신고 기한과 남은 날짜가 표시됩니다. 다만 알림 메일은 보내지 않으니 국세청 안내도 함께 확인하세요.'],
    ['감면이나 공제를 놓치지 않을까요?', '매입 중 공제가 안 되는 항목은 따로 표시해 드립니다. 세액감면처럼 개인 사정을 따져야 하는 항목은 자동으로 판단하지 못하니 국세상담센터(국번없이 126)나 세무사에게 확인하세요.'],
    ['은행이나 카드 내역이 자동으로 들어오나요?', '아직 자동 연동은 없습니다. 은행과 카드사, 홈택스에서 내려받은 CSV 파일을 올리는 방식입니다. <a href="/cert">자료 가져오는 방법</a>을 참고하세요.'],
  ]);
  return page('/accounting', '간편장부 서식 대신 쓰는 무료 간편회계시스템 | 머니핀다', '간편장부 서식을 찾고 계신다면 가입 없이 바로 쓰세요. 거래를 적거나 CSV를 올리면 계정과목 분류와 복식부기 분개가 자동으로 되고, 손익과 미수금까지 무료로 봅니다.', body);
}

function vat() {
  const body = hero('부가세', '신고 전날 당황하지 않게, 미리 계산해 둡니다', '간편회계시스템에서 매출과 매입을 모아 납부세액을 계산하고, 홈택스 신고서에 옮겨 적을 값을 항목별로 보여 줍니다.', start('내 부가세 계산하기')) + `
<section class="band"><div class="wrap narrow"><h2>부가세계산 바로 해 보기</h2>${vatCalc}</div></section>
<section class="band alt"><div class="wrap"><h2>개인사업자 부가세, 이렇게 준비합니다</h2>${rows([
    ['서류를 뒤지지 않아도 됩니다', '평소 쌓아 둔 거래와 내려받은 CSV로 신고 자료가 모입니다.'],
    ['공제되는 매입을 가려 줍니다', '세금계산서, 카드, 현금영수증 매입과 접대비처럼 공제가 안 되는 매입을 구분합니다.'],
    ['홈택스와 대조할 수 있습니다', '매출·매입 합계를 나란히 보여 주므로 홈택스 조회 금액과 맞춰 보며 빠진 거래를 찾습니다.'],
  ])}</div></section>
<section class="band"><div class="wrap"><h2>진행 순서</h2><ol class="steps">
<li><h3>매출 확인</h3><p>기간별 매출을 살펴보고 빠진 현금 매출은 직접 넣습니다.</p></li>
<li><h3>매입 확인</h3><p>불공제 항목을 점검합니다. 사업용 지출인데 증빙이 빠진 건이 있으면 이때 채웁니다.</p></li>
<li><h3>세액 확인</h3><p>일반과세자는 매출세액에서 매입세액을 빼고, 간이과세자는 업종별 부가가치율로 계산합니다.</p></li>
<li><h3>홈택스 신고</h3><p>정리된 값을 홈택스 신고서에 옮겨 적고 제출합니다. 신고는 사장님 명의로 직접 합니다.</p></li>
<li><h3>납부와 보관</h3><p>기한 안에 납부하고 신고서와 증빙을 보관합니다.</p></li></ol>
<p class="note">머니핀다는 신고를 대신 제출하지 않고, 계산 오류에 따른 가산세를 보상하지도 않습니다. 제출 전 금액은 꼭 직접 확인해 주세요.</p></div></section>` + faq([
    ['신고는 어떻게 하나요?', '부가세 화면의 항목별 값을 보면서 홈택스의 부가가치세 신고 화면에 입력합니다. 제출은 홈택스에서 본인 인증 후 직접 합니다.'],
    ['홈택스 금액과 다르면요?', '보통 아직 올리지 않은 거래가 있거나 카드 매입 중 공제 여부를 다르게 고른 경우입니다. 월별 합계를 비교하면 어느 달이 어긋났는지 찾을 수 있습니다.'],
    ['온라인 판매 매출은 어떻게 넣나요?', '스마트스토어나 쿠팡 같은 판매 채널의 정산·부가세 신고용 자료를 내려받아 CSV로 올리면 됩니다. 채널에 따라 자료가 나오는 시점이 다르니 해당 판매자센터를 확인하세요.'],
    ['세금은 어떻게 내나요?', '신고를 마치면 홈택스에서 납부서와 가상계좌를 확인할 수 있고, 인터넷뱅킹이나 카드로 낼 수 있습니다.'],
    ['환급은 언제 받나요?', '일반 환급은 확정신고 기한이 지난 뒤 30일 이내가 원칙입니다. 정확한 지급 일정은 홈택스의 환급 조회에서 확인하세요.'],
    ['제출한 신고서는 어디서 보나요?', '홈택스 신고 내역 조회에서 확인합니다. 머니핀다에는 계산에 쓴 간편회계시스템 값만 남습니다.'],
    ['값이 이상하거나 진행이 안 되면요?', '거래 화면에서 해당 기간의 증빙 종류와 금액을 먼저 확인하세요. 설정의 과세 유형이 실제와 다르면 계산이 달라집니다.'],
  ]);
  return page('/vat', '부가세 계산기, 매출·매입 넣으면 납부세액과 신고값까지 | 머니핀다', '부가세 계산기: 매출과 매입만 넣으면 납부세액 계산이 바로 됩니다. 개인사업자 부가세 공제·불공제 매입을 나누고, 일반과세자와 간이과세자의 홈택스 신고 값을 가입 없이 정리합니다.', body);
}

function payroll() {
  const body = hero('급여', '월급날 공제 계산에 시간 쓰지 않도록', '인원 수와 상관없이 무료입니다. 직원 정보와 급여는 이 브라우저에만 저장되고 서버로 전송되지 않습니다.', start('급여 시작하기')) + `
<section class="band"><div class="wrap narrow"><h2>3.3계산기·일용직 세금계산·세후 급여계산기</h2><form class="tool col" data-widget="pay"><label>근무 형태<select name="kind"><option value="regular">정규직</option><option value="daily">일용직 (일급 입력)</option><option value="biz">사업소득 3.3%</option><option value="other">기타소득 8.8%</option></select></label><label>지급액<input name="pay" inputmode="numeric" value="3,000,000"></label><label>비과세 (식대 등)<input name="nontax" inputmode="numeric" value="200,000"></label><label>공제대상 가족 (본인 포함)<input name="dependents" type="number" min="1" max="20" value="1"></label></form><div class="result" data-result aria-live="polite"></div>
<p class="fine">4대보험은 2026년 요율 기준 근로자 부담분입니다. 소득세는 간이세액표 산식으로 추정한 값이라 실제 표와 차이가 날 수 있으며, 산재보험은 사업주 부담이라 공제하지 않습니다.</p></div></section>
<section class="band alt"><div class="wrap"><h2>들어 있는 기능</h2>${rows([
    ['자동 계산', '정규직, 일용직, 사업소득, 기타소득을 각각의 방식으로 계산합니다. 소득세는 국세청 표에서 확인한 값으로 덮어쓸 수 있습니다.'],
    ['급여 내역서', '지급 총액과 공제 내역을 담은 내역서를 만들어 링크로 전달하거나 인쇄합니다. 내용은 링크 안에 들어 있으니 본인에게만 보내세요. 기본급·수당별 금액과 계산 방법은 아직 표시하지 않으므로 법정 임금명세서로 쓰려면 해당 항목을 따로 갖춰야 합니다.'],
    ['원천세 자료', '월별 인원과 총지급액, 소득세를 유형별로 집계해 원천징수이행상황신고서 작성에 씁니다. 지급명세서 작성용 CSV도 받을 수 있습니다.'],
    ['4대보험 안내', '보험료를 계산하고 신고할 값을 정리합니다. 취득·상실 신고는 4대사회보험 정보연계센터에서 직접 합니다.'],
    ['간편회계시스템 연결', '급여를 저장하면 급여 지출이 간편회계시스템에 자동으로 들어갑니다.'],
  ])}</div></section>`;
  return page('/payroll', '3.3 계산기, 프리랜서 실수령액·일용직 세금·세후 월급 한 번에 | 머니핀다', '프리랜서 3.3계산기, 일용직 세금계산, 세후 급여계산기를 한곳에서 씁니다. 4대보험 공제와 실수령액을 가입 없이 무료로 계산하고 직원 정보는 서버로 보내지 않습니다.', body);
}

function bill() {
  const body = hero('세금계산서', '거래처 고르고, 금액만 넣으세요', '자주 거래하는 곳은 한 번만 저장하면 됩니다. 필수 칸만 있는 양식으로 작성하고 인쇄한 뒤, 홈택스 발급 번호를 붙여 보관합니다.', start('세금계산서 작성하기')) + `
<section class="band"><div class="wrap narrow"><h2>세금계산서 계산기</h2><form class="receipt flat" data-widget="bill-calc" aria-label="세금계산서 계산기"><label>계산 기준<select name="mode"><option value="total">합계 금액으로 나누기</option><option value="supply">공급가액에 세액 더하기</option></select></label><label>금액<input inputmode="numeric" name="amount" value="1,100,000"></label><dl><div><dt>공급가액</dt><dd data-out="supply">1,000,000원</dd></div><div><dt>세액 (10%)</dt><dd data-out="vat">100,000원</dd></div><div class="sum"><dt>합계</dt><dd data-out="total">1,100,000원</dd></div></dl></form></div></section>
<section class="band alt"><div class="wrap">${rows([
    ['거래처 자동 채움', '사업자등록증을 다시 받지 않아도 저장된 거래처에서 상호, 대표자, 주소, 업태, 종목을 불러옵니다.'],
    ['상태 먼저 확인', '작성 전에 상대가 휴업이나 폐업 상태인지, 과세 유형이 무엇인지 국세청 자료로 봅니다.'],
    ['실수 줄이는 입력', '공급가액을 넣으면 세액이 10%로 계산됩니다. 사업자번호가 틀리면 저장되지 않습니다.'],
    ['간편회계시스템 자동 반영', '저장하면 매출과 받을 돈으로 자동 기록됩니다.'],
  ])}<p class="note strong">전자세금계산서 전송은 아직 지원하지 않습니다. 법적으로 유효한 발급은 홈택스에서 하셔야 하며, 머니핀다의 양식은 작성·보관·간편회계시스템 반영을 돕는 용도입니다. 간이과세자 일부와 면세사업자는 세금계산서를 발급할 수 없습니다.</p></div></section>
<section class="band"><div class="wrap"><h2>요금</h2><div class="price"><div><h3>공개 베타</h3><p class="amount">0원</p><p>건수 제한 없이 작성합니다.</p></div></div></div></section>` + faq([
    ['작성한 내역이 홈택스에 조회되나요?', '아닙니다. 머니핀다는 국세청에 전송하지 않습니다. 홈택스에서 발급한 뒤 승인번호를 머니핀다에 적어 두면 함께 보관됩니다.'],
    ['공동인증서가 필요한가요?', '머니핀다에는 필요 없고 인증서를 받지도 않습니다. 홈택스에서 발급할 때는 홈택스의 인증 수단을 쓰게 됩니다.'],
    ['상대방 사업자등록증을 꼭 받아야 하나요?', '번호, 상호, 대표자, 주소, 업태, 종목을 알면 됩니다. 처음 거래할 때 받아서 거래처로 저장해 두면 다음부터는 필요 없습니다.'],
    ['취소할 수 있나요?', '머니핀다에서는 기록을 삭제하면 간편회계시스템에서도 빠집니다. 이미 홈택스에서 발급했다면 수정세금계산서는 홈택스에서 발급해야 합니다.'],
  ]);
  return page('/bill', '세금계산서 계산기, 합계금액으로 공급가액·부가세 나누기 | 머니핀다', '합계 금액을 넣으면 공급가액과 세액을 나눠 주는 세금계산서 계산기입니다. 저장한 거래처로 양식을 작성하고 간편회계시스템에 반영합니다. 국세청 발급은 홈택스에서 합니다.', body);
}

function cert() {
  const body = hero('자료 가져오기', '인증서는 받지 않습니다. 파일만 올리세요', '머니핀다는 공동인증서와 비밀번호를 요구하지 않습니다. 각 기관에서 직접 내려받은 파일을 브라우저 안에서 읽을 뿐이고, 파일 내용은 저희 서버로 전송되지 않습니다.') + `
<section class="band"><div class="wrap"><ol class="steps three">
<li><h3>내려받기</h3><p>홈택스, 카드사, 은행, 판매 채널에 직접 로그인해 거래 내역을 엑셀로 내려받습니다.</p></li>
<li><h3>CSV로 저장</h3><p>엑셀에서 다른 이름으로 저장을 눌러 CSV 형식을 고릅니다.</p></li>
<li><h3>올리기</h3><p>간편회계시스템의 거래 화면에서 파일을 올립니다. 미리보기를 확인한 다음 등록합니다.</p></li></ol></div></section>
<section class="band alt"><div class="wrap"><h2>어디서 받나요</h2>${rows([
    ['세금계산서', '홈택스의 전자세금계산서 목록 조회에서 매출·매입을 각각 내려받습니다. 증빙은 세금계산서로 고르세요.'],
    ['사업용 카드', '홈택스에 등록한 사업용 신용카드 내역이나 카드사 이용 내역을 받습니다. 증빙은 카드로 고르세요.'],
    ['현금영수증', '홈택스의 현금영수증 매입·매출 내역을 받습니다.'],
    ['은행 계좌', '인터넷뱅킹 거래내역을 받습니다. 입금과 출금 칸을 보고 매출과 지출을 자동으로 나눕니다.'],
  ])}<p class="note">계좌 번호 전체는 저장하지 않습니다. 구분할 별칭과 끝 네 자리만 넣으세요.</p></div></section>`;
  return page('/cert', '자료 가져오기 - 인증서 없이 CSV로 | 머니핀다', '공동인증서를 맡기지 않고 홈택스·카드사·은행에서 내려받은 CSV로 간편회계시스템을 채우는 방법을 안내합니다.', body);
}

function help() {
  const body = hero('이용 안내', '처음 30분이면 간편회계시스템이 돌아갑니다', '순서대로 따라 하면 이번 기 부가세 예상액까지 볼 수 있습니다.') + `
<section class="band"><div class="wrap"><ol class="steps">
<li><h3>사업장 설정</h3><p>가입 없이 간편회계시스템을 열고 설정에서 상호, 사업자번호, 과세 유형을 넣습니다. 간이과세자는 업종도 고르세요. 계산이 여기에 맞춰집니다.</p></li>
<li><h3>계좌 등록</h3><p>통장 별칭과 현재 잔액을 넣습니다. 재무상태표의 시작 금액이 됩니다.</p></li>
<li><h3>거래 올리기</h3><p>CSV를 올리거나 직접 입력합니다. 외상 거래는 미정산으로 두면 받을 돈과 줄 돈에 잡힙니다.</p></li>
<li><h3>거래처 저장</h3><p>자주 거래하는 곳을 저장해 두면 세금계산서가 빨라집니다.</p></li>
<li><h3>대시보드 확인</h3><p>이번 달 손익과 다음 신고 기한, 부가세 예상액을 봅니다.</p></li>
<li><h3>백업 파일 받기</h3><p>간편회계시스템은 이 브라우저에만 있습니다. 설정에서 백업 파일을 자주 내려받아 두세요.</p></li></ol></div></section>` + faq([
    ['다른 기기에서도 쓸 수 있나요?', '자동으로 연결되지는 않습니다. 설정에서 백업 파일을 내려받아 다른 기기의 설정에서 불러오세요. 재무제표 화면에서는 표별 CSV도 받을 수 있습니다.'],
    ['브라우저 기록을 지우면 어떻게 되나요?', '사이트 데이터까지 지우면 간편회계시스템도 사라지고 저희도 복구할 수 없습니다. 저희 서버에 사본이 없기 때문입니다. 백업 파일을 꼭 보관해 주세요. 시크릿 창에서는 창을 닫을 때 지워지니 쓰지 마세요.'],
    ['공용 PC에서 써도 되나요?', '권하지 않습니다. 같은 브라우저를 쓰는 사람은 간편회계시스템을 볼 수 있습니다. 비밀번호 잠금은 아직 없으니 개인 기기에서 쓰고, 어쩔 수 없이 썼다면 설정에서 전체 삭제를 해 주세요.'],
    ['탈퇴는 어떻게 하나요?', '계정이 없어서 탈퇴 절차도 없습니다. 설정에서 전체 삭제를 누르면 이 브라우저의 자료가 지워집니다. 삭제 후에는 복구할 수 없으니 필요하면 먼저 백업하세요.'],
    ['세금 상담도 해 주나요?', '머니핀다는 세무 대리인이 아니어서 개별 상담을 하지 않습니다. 국세상담센터(국번없이 126)나 세무사에게 문의해 주세요.'],
    ['자료 보관은 얼마나 해야 하나요?', '세법상 장부와 증빙은 원칙적으로 신고기한부터 5년간 보관합니다. 머니핀다 기록과 별도로 원본을 보관하세요.'],
  ]);
  return page('/help', '이용 안내 | 머니핀다', '가입부터 사업장 설정, 거래 올리기, 부가세 예상액 확인까지 머니핀다를 시작하는 순서를 안내합니다.', body);
}

function terms() {
  return page('/terms', '이용약관 | 머니핀다', '머니핀다 서비스 이용약관입니다.', `<section class="pagehead"><div class="wrap"><h1>이용약관</h1><p class="lead">시행일 2026년 11월 1일</p></div></section><section class="band"><div class="wrap prose">
<h2>제1조 서비스</h2><p>머니핀다는 사업자가 직접 간편회계시스템을 쓰고 세금을 미리 계산하도록 돕는 소프트웨어입니다. 세무 대리, 기장 대행, 세무 상담을 하지 않으며 세금 신고를 대신 제출하지 않습니다.</p>
<h2>제2조 계산 결과</h2><p>화면의 세액과 공제액은 입력한 자료와 일반 기준으로 낸 추정치입니다. 실제 신고와 납부의 책임은 이용자에게 있으며, 이용자는 제출 전 금액을 직접 확인해야 합니다.</p>
<h2>제3조 자료 보관</h2><p>서비스에는 계정이 없고, 입력한 자료는 이용자의 브라우저에만 저장됩니다. 회사는 이 자료의 사본을 갖고 있지 않아 복구해 줄 수 없습니다. 브라우저 데이터 삭제, 기기 분실이나 고장에 대비한 백업과 기기 관리는 이용자의 책임입니다. 이용자는 권리가 있는 자료만 입력합니다.</p>
<h2>제4조 요금</h2><p>공개 베타 기간에는 요금을 받지 않습니다. 유료 요금제를 도입할 경우 시작 30일 전에 알립니다.</p>
<h2>제5조 서비스 변경과 중단</h2><p>베타 서비스이므로 기능이 바뀌거나 중단될 수 있습니다. 중요한 자료는 정기적으로 내려받아 따로 보관해 주세요. 서비스를 종료할 때는 자료를 내려받을 기간을 사이트에 충분히 안내합니다.</p>
<h2>제6조 책임의 제한</h2><p>회사의 고의 또는 중대한 과실이 없는 한, 추정치 사용이나 공공 자료의 오류로 생긴 손해에 대해 책임지지 않습니다.</p></div></section>`);
}

function privacy() {
  return page('/privacy', '개인정보 처리방침 | 머니핀다', '머니핀다의 개인정보 처리방침입니다.', `<section class="pagehead"><div class="wrap"><h1>개인정보 처리방침</h1><p class="lead">시행일 2026년 11월 1일</p></div></section><section class="band"><div class="wrap prose">
<div class="tldr"><strong>핵심 요약</strong> 머니핀다는 회원가입을 받지 않고, 서버에 데이터베이스를 두지 않으며, 입력한 간편회계시스템과 개인정보를 저장하지 않습니다. 간편회계시스템은 이용자의 브라우저에만 저장됩니다.</div>
<h2>수집·저장하지 않는 정보</h2><p>이름, 이메일, 비밀번호, 주민등록번호, 공동인증서, 계좌 비밀번호를 받지 않습니다. 간편회계시스템, 거래처, 직원 이름과 급여, 올린 CSV 파일은 서버로 전송되지 않습니다. 머니핀다는 로그인 쿠키와 방문 분석 도구를 쓰지 않습니다.</p>
<h2>브라우저에 저장되는 정보</h2><p>입력한 자료는 이용자 기기의 브라우저 저장 공간(IndexedDB)에 암호화 없이 저장됩니다. 저희는 이 자료를 볼 수 없고 복구해 줄 수도 없습니다. 같은 브라우저를 쓰는 사람은 볼 수 있으니 공용 기기에서는 쓰지 말아 주세요. 설정의 전체 삭제로 언제든 지울 수 있습니다.</p>
<h2>조회 기능에서 전송되는 정보</h2><p>아래 정보는 입력한 조회를 처리할 때만 전달하고 저장하지 않습니다.</p><ul><li>사업자 조회: 입력한 사업자등록번호를 국세청 공공 API로 전달합니다.</li><li>상권 분석: 입력한 주소를 OpenStreetMap Nominatim으로, 찾은 좌표를 소상공인시장진흥공단 공공 API로 전달합니다. 이용자 IP는 전달하지 않습니다.</li></ul>
<h2>접속 정보</h2><p>사이트는 Cloudflare 네트워크로 제공됩니다. 접속할 때 IP 주소 등 통신에 필요한 정보가 Cloudflare에서 처리되며, 보안과 과도한 요청 차단에 쓰입니다. 이 처리는 Cloudflare 정책을 따르며 국외에서 이뤄질 수 있습니다. 저희는 요청 기록을 저장하거나 수집하는 기능을 쓰지 않습니다.</p>
<h2>공유 링크</h2><p>급여 내역서와 입금 청구 링크의 내용은 주소의 # 뒤에 담겨 있습니다. 이 부분은 브라우저가 저희 서버로 보내지 않습니다. 다만 링크 자체에 이름과 금액, 계좌가 들어 있어 링크를 가진 사람은 누구나 볼 수 있고, 메신저 같은 전달 수단에는 남을 수 있습니다. 받을 사람에게만 보내 주세요. 보낸 링크는 저희가 삭제할 수 없습니다.</p>
<h2>구성원 정보</h2><p>직원 정보를 입력하는 사업주는 해당 직원에게 개인정보 보호법상 필요한 안내와 동의 절차를 직접 갖추어야 합니다.</p>
<h2>외부 링크와 쿠팡 배너</h2><p>일부 페이지에 쿠팡 파트너스, 텐핑, 링크프라이스 제휴 링크가 있습니다. 누르면 해당 업체 사이트로 이동하고, 그때부터는 그 업체의 개인정보 처리방침이 적용됩니다. 상담 신청 내용은 머니핀다가 받지 않습니다. 머니핀다는 누가 눌렀는지 기록하지 않습니다.</p><p>일부 안내 페이지와 블로그 글에는 쿠팡 파트너스 상품 배너가 있습니다. 상품 사진과 가격을 보여 주려고 쿠팡 서버에서 배너를 불러오며, 이때 쿠팡이 접속 IP, 보고 있는 페이지 주소, 쿠키 등을 처리할 수 있습니다. 누르지 않아도 해당됩니다. 간편회계시스템 화면에는 배너를 넣지 않고, 입력한 내용은 배너로 전달되지 않습니다.</p>
<h2>개인정보 보호책임자</h2><p>성명: 박서희<br>직책: 이사<br>이메일: <a href="mailto:cosmos0302@kakao.com">cosmos0302@kakao.com</a></p><p>개인정보 관련 문의는 위 이메일로 보내 주세요. 저희가 간편회계시스템 자료를 갖고 있지 않으므로 자료의 조회와 삭제는 설정 화면에서 직접 하실 수 있습니다.</p></div></section>`);
}

const GUIDE_CTA = {
  '부가세': ['/vat', '내 간편회계시스템으로 부가세 미리 계산하기'], '종합소득세': ['/accounting', '간편회계시스템으로 올해 소득 미리 보기'],
  '창업·사업자': ['/lookup', '사업자번호 조회하기'], '간편회계': ['/accounting', '자동 분개 간편회계시스템 써 보기'], '인건비': ['/payroll', '급여 계산해 보기'],
};
const ORDER = ['부가세', '종합소득세', '간편회계', '인건비', '창업·사업자'];

function guideIndex() {
  const groups = ORDER.map(c => [c, GUIDES.filter(g => g.category === c)]).filter(([, l]) => l.length);
  const body = hero('블로그', '세무 용어를 사장님 말로 풀었습니다', '부가세부터 종합소득세, 창업 절차까지 공식 자료를 확인해 정리했습니다.') +
    groups.map(([c, list], i) => `<section class="band${i % 2 ? ' alt' : ''}"><div class="wrap"><h2>${esc(c)}</h2>${guideCards(list)}</div></section>`).join('');
  return page('/guide', '블로그 - 세금·회계 쉽게 읽기 | 머니핀다', '부가세 신고, 종합소득세, 원천세, 복식부기, 사업자등록까지 소규모 사업자가 알아야 할 세금을 공식 자료 기준으로 풀어 드립니다.', body);
}

function guidePost(g) {
  const related = GUIDES.filter(o => o.category === g.category && o.slug !== g.slug).slice(0, 3);
  const [ctaHref, ctaText] = GUIDE_CTA[g.category] || ['/app', '가입 없이 간편회계시스템 시작'];
  // 입력 파일이 저장소 안에 있고 빌드에서 허용 태그를 검사하므로 body는 그대로 넣는다.
  const body = `<article><section class="pagehead"><div class="wrap narrow"><p class="kicker"><a href="/guide">블로그</a> · ${esc(g.category)}</p><h1>${esc(g.title)}</h1></div></section>
<section class="band"><div class="wrap narrow prose">${g.body}
<p class="cta"><a class="btn" href="${ctaHref}">${ctaText}</a></p>
<p class="fine">일반적인 안내이며 개별 사정에 따라 달라질 수 있습니다. 판단이 필요한 내용은 국세상담센터(국번없이 126)나 세무사에게 확인하세요.</p>
${g.sources?.length ? `<h2 class="srch">참고한 공식 자료</h2><ul class="src">${g.sources.map(s => `<li><a href="${esc(s.url)}" rel="noopener nofollow" target="_blank">${esc(s.name)}</a></li>`).join('')}</ul>` : ''}
</div></section></article>
${AFF_GUIDE[g.category] || ''}
${related.length ? `<section class="band alt"><div class="wrap"><h2>관련 글</h2>${guideCards(related)}</div></section>` : ''}`;
  const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: g.title, description: g.desc, inLanguage: 'ko', mainEntityOfPage: `${BASE}/guide/${g.slug}` }).replace(/</g, '\\u003c')}</script>`;
  return page(`/guide/${g.slug}`, `${g.title} | 머니핀다`, g.desc, body, { ld, notice: !!AFF_GUIDE[g.category] });
}

const shell = () => html(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>내 간편회계시스템 | 머니핀다</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/fonts/pretendard.css"><link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/app.css"></head><body class="app"><div id="root"><p class="loading">불러오는 중입니다.</p></div><script type="module" src="/js/app.js"></script></body></html>`);

// 내용은 주소 # 뒤에 있어 서버가 모른다. site.js가 브라우저에서 그린다.
const shareDoc = (type, title) => html(layout({ title, desc: title, path: `/${type}`, noindex: true, body: `<section class="band"><div class="wrap narrow doc" data-widget="share" data-type="${type}"><p>불러오는 중입니다.</p></div></section>` }), 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });

const notFound = () => html(layout({ title: '페이지를 찾지 못했습니다 | 머니핀다', desc: '', path: '/404', noindex: true, body: hero('404', '찾는 페이지가 없습니다', '주소가 바뀌었거나 삭제된 페이지입니다.', '<p class="cta"><a class="btn" href="/">처음으로</a></p>') }), 404);

function sitemap() {
  const paths = ['/', ...NAV.map(n => n[0]), '/cert', '/terms', '/privacy', ...GUIDES.map(g => `/guide/${g.slug}`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p => `<url><loc>${BASE}${p}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
}

function rss() {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>머니핀다 블로그</title><link>${BASE}/guide</link><description>머니핀다 간편회계시스템의 개인사업자 세금·회계 글</description><language>ko</language>${GUIDES.map(g => `<item><title>${esc(g.title)}</title><link>${BASE}/guide/${g.slug}</link><guid>${BASE}/guide/${g.slug}</guid><description>${esc(g.desc)}</description><pubDate>Sun, 01 Nov 2026 00:00:00 +0900</pubDate></item>`).join('')}</channel></rss>`, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
}

const STATIC_DOCS = { '/slip': () => shareDoc('slip', '급여 내역서'), '/claim': () => shareDoc('claim', '입금 요청') };
const STATIC = { '/': home, '/lookup': lookup, '/biz': biz, '/insights': insights, '/accounting': accounting, '/vat': vat, '/payroll': payroll, '/bill': bill, '/cert': cert, '/help': help, '/terms': terms, '/privacy': privacy, '/guide': guideIndex };

export function renderPage(url) {
  const p = url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : '/';
  if (p === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /api/\nDisallow: /slip\nDisallow: /claim\nSitemap: ${BASE}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (p === '/sitemap.xml') return sitemap();
  if (p === '/rss.xml') return rss();
  if (p === '/blog') return Response.redirect(`${BASE}/guide`, 301);
  if (p === '/app') return shell();
  if (STATIC[p]) return STATIC[p]();
  if (STATIC_DOCS[p]) return STATIC_DOCS[p]();
  const m = p.match(/^\/guide\/([a-z0-9-]+)$/);
  if (m) { const g = GUIDES.find(x => x.slug === m[1]); return g ? guidePost(g) : notFound(); }
  return notFound();
}
