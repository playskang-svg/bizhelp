// 파일 변환 도구(/convert/)와 영수증 정리기. 모두 브라우저 안에서 처리하고 파일을 서버로 보내지 않는다.
// 화면 동작은 assets/convert.js, 순수 함수는 assets/convert-core.js
import { layout, breadcrumbLd, icon } from '../templates.mjs';
import { site } from '../../site.config.mjs';

const PDFLIB = '/js/vendor/pdf-lib-1.17.1.min.js';
const HEIC = '/js/vendor/heic2any-0.0.4.min.js';

const PRIVACY = `<div class="bh-cv-safe">${icon('shield', 18)}<p><b>파일이 서버로 올라가지 않습니다.</b> 변환은 지금 보고 계신 브라우저 안에서만 이뤄지고, 비즈헬프 서버에는 아무것도 남지 않습니다. 페이지를 연 뒤에는 인터넷이 끊겨도 동작합니다.</p></div>`;

// 도구마다: 화면(ui) + 설명서(steps, faq, notes)
export const TOOLS = [
  {
    slug: 'image-to-pdf',
    tag: 'PDF',
    title: '이미지를 PDF로',
    short: '사진·스캔 이미지 여러 장을 PDF 한 파일로 묶습니다.',
    desc: 'JPG·PNG·WEBP·아이폰 HEIC 사진 여러 장을 순서대로 PDF 한 파일로 묶습니다. 영수증·계약서 사진을 제출용 PDF로 만들 때 쓰세요.',
    libs: [PDFLIB, HEIC],
    ui: `<div class="bh-cv-opts">
        <label>용지 <select data-o="page"><option value="a4">A4 세로</option><option value="a4l">A4 가로</option><option value="fit">사진 크기 그대로</option></select></label>
        <label>여백 <select data-o="margin"><option value="20">보통</option><option value="0">없음</option><option value="40">넓게</option></select></label>
        <label>화질 <select data-o="q"><option value="0.92">높음</option><option value="0.8">보통 (용량 작게)</option></select></label>
      </div>`,
    action: 'PDF 만들기',
    accept: 'image/*,.heic,.heif',
    multiple: true,
    steps: ['아래 상자에 사진을 끌어 놓거나 "파일 고르기"를 눌러 여러 장을 고릅니다. 휴대폰에서는 사진첩에서 바로 고를 수 있습니다.', '목록의 ↑ ↓ 버튼으로 페이지 순서를 맞춥니다. 필요 없는 사진은 ✕로 뺍니다.', '용지 크기와 여백을 고릅니다. 제출용 서류는 "A4 세로", 가로로 찍은 표는 "A4 가로"가 보기 좋습니다.', '"PDF 만들기"를 누르면 잠시 뒤 PDF 파일이 내려받아집니다.'],
    faq: [['아이폰 사진(HEIC)도 되나요?', '됩니다. HEIC 사진은 브라우저 안에서 JPG로 바꾼 뒤 PDF에 넣습니다. 사진이 많으면 몇 초 더 걸립니다.'], ['PDF 용량이 너무 커요.', '화질을 "보통"으로 바꾸면 용량이 크게 줄어듭니다. 그래도 크면 "이미지 용량 줄이기"로 사진을 먼저 줄인 뒤 묶으세요.'], ['사진이 옆으로 누워 들어가요.', '휴대폰이 저장한 회전 정보를 따라 바로 세웁니다. 그래도 누우면 사진 앱에서 한 번 회전해 저장한 뒤 다시 넣어 주세요.']],
    notes: ['한 번에 너무 많은 사진(100장 이상)을 넣으면 휴대폰에서는 메모리가 부족할 수 있습니다. 나눠서 만든 뒤 "PDF 합치기"로 이어 붙이세요.', '스캔한 계약서·신분증은 개인정보가 담겨 있으니 만든 PDF를 보관할 때 주의하세요.'],
  },
  {
    slug: 'pdf-merge',
    tag: 'PDF',
    title: 'PDF 합치기',
    short: 'PDF 여러 개를 원하는 순서로 하나로 합칩니다.',
    desc: '견적서·사업자등록증·통장 사본처럼 따로 있는 PDF 여러 개를 원하는 순서대로 한 파일로 합칩니다.',
    libs: [PDFLIB],
    ui: '',
    action: 'PDF 합치기',
    accept: 'application/pdf,.pdf',
    multiple: true,
    steps: ['합칠 PDF 파일을 두 개 이상 넣습니다.', '↑ ↓ 버튼으로 순서를 정합니다. 위에 있는 파일이 앞쪽 페이지가 됩니다.', '"PDF 합치기"를 누르면 "합친문서.pdf"가 내려받아집니다.'],
    faq: [['암호가 걸린 PDF는요?', '열기 암호가 걸린 PDF는 합칠 수 없습니다. 원래 프로그램에서 암호를 풀어 저장한 뒤 넣어 주세요. 인쇄·편집 제한만 걸린 PDF는 대부분 합쳐집니다.'], ['서명·입력란은 그대로인가요?', '페이지 모양은 그대로 옮기지만, 입력 칸(폼)이나 전자서명 정보는 합친 파일에서 동작하지 않을 수 있습니다. 서명이 중요한 서류는 원본도 함께 보관하세요.'], ['특정 페이지만 넣고 싶어요.', '먼저 "PDF 쪼개기"로 필요한 쪽만 뽑은 뒤 여기서 합치세요.']],
    notes: ['합친 파일의 북마크(목차)는 옮겨지지 않습니다.'],
  },
  {
    slug: 'pdf-split',
    tag: 'PDF',
    title: 'PDF 쪼개기·쪽 뽑기',
    short: '필요한 쪽만 뽑거나 한 쪽씩 나눕니다.',
    desc: 'PDF에서 필요한 쪽만 골라 새 파일로 저장하거나, 모든 쪽을 한 장씩 나눠 묶음(zip)으로 받습니다.',
    libs: [PDFLIB],
    ui: `<div class="bh-cv-opts">
        <label class="wide">뽑을 쪽 <input class="bh-inp" data-o="range" placeholder="예) 1-3, 5, 8-" /></label>
        <label>방식 <select data-o="mode"><option value="one">고른 쪽을 한 파일로</option><option value="each">고른 쪽을 한 장씩 (zip)</option></select></label>
      </div>
      <p class="bh-hint" data-cv-pages></p>`,
    action: '쪽 뽑기',
    accept: 'application/pdf,.pdf',
    multiple: false,
    steps: ['PDF 파일 한 개를 넣습니다. 전체 쪽수가 아래에 표시됩니다.', '뽑을 쪽을 적습니다. "1-3"은 1~3쪽, "5"는 5쪽만, "8-"은 8쪽부터 끝까지입니다. 쉼표로 여러 개를 이어 적을 수 있습니다.', '한 파일로 받을지, 한 장씩 나눠 zip으로 받을지 고릅니다. 비워 두면 모든 쪽이 대상입니다.', '"쪽 뽑기"를 누릅니다.'],
    faq: [['zip 파일은 어떻게 여나요?', '윈도는 파일을 두 번 누르면 열리고, 휴대폰은 "파일" 앱에서 누르면 풀립니다.'], ['쪽 순서를 바꿀 수 있나요?', '적은 순서대로 담습니다. "3, 1, 2"처럼 적으면 3쪽이 맨 앞에 옵니다.']],
    notes: ['열기 암호가 걸린 PDF는 쪼갤 수 없습니다.'],
  },
  {
    slug: 'image-format',
    tag: 'IMG',
    title: '이미지 형식 바꾸기',
    short: 'PNG·JPG·WEBP를 서로 바꾸고, 아이폰 HEIC를 JPG로.',
    desc: 'PNG·JPG·WEBP 사이를 바꾸고 아이폰 HEIC 사진을 어디서나 열리는 JPG로 바꿉니다. 여러 장이면 zip으로 묶어 받습니다.',
    libs: [HEIC],
    ui: `<div class="bh-cv-opts">
        <label>바꿀 형식 <select data-o="to"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WEBP</option></select></label>
        <label>JPG·WEBP 화질 <select data-o="q"><option value="0.92">높음</option><option value="0.82">보통</option><option value="0.7">낮음</option></select></label>
      </div>`,
    action: '변환하기',
    accept: 'image/*,.heic,.heif',
    multiple: true,
    steps: ['바꿀 사진을 넣습니다. 여러 장을 한 번에 넣어도 됩니다.', '바꿀 형식을 고릅니다. 관공서·홈택스 첨부는 대부분 JPG를 받습니다.', '"변환하기"를 누르면 한 장이면 바로, 여러 장이면 zip으로 내려받아집니다.'],
    faq: [['PNG를 JPG로 바꾸면 투명한 부분은요?', 'JPG는 투명을 지원하지 않아 흰색으로 채웁니다. 투명을 지키려면 PNG나 WEBP로 바꾸세요.'], ['WEBP가 뭔가요?', '같은 화질에서 JPG보다 용량이 작은 형식입니다. 홈페이지·블로그용으로 좋지만 오래된 프로그램은 못 열 수 있습니다.'], ['사진 촬영 정보(위치 등)도 남나요?', '변환한 파일에는 촬영 위치·기기 정보가 남지 않습니다. 공유 전에 개인정보를 지우는 용도로도 쓸 수 있습니다.']],
    notes: ['HEIC 변환은 사진 한 장에 1~3초 정도 걸립니다.', 'GIF 움짤은 첫 장면만 변환됩니다.'],
  },
  {
    slug: 'image-compress',
    tag: 'IMG',
    title: '이미지 용량 줄이기',
    short: '첨부 한도에 맞게 용량·가로 크기를 줄입니다.',
    desc: '"10MB 이하만 첨부 가능" 같은 제한에 맞게 사진 용량을 줄입니다. 목표 용량을 정하면 화질을 알아서 맞춥니다. 원본은 그대로 둡니다.',
    libs: [HEIC],
    ui: `<div class="bh-cv-opts">
        <label>가로 크기 <select data-o="w"><option value="0">원본 그대로</option><option value="2400">2400px</option><option value="1600" selected>1600px</option><option value="1080">1080px (SNS)</option><option value="800">800px</option></select></label>
        <label>목표 용량 <select data-o="kb"><option value="0">화질 우선</option><option value="1024">1MB 이하</option><option value="500" selected>500KB 이하</option><option value="300">300KB 이하</option><option value="150">150KB 이하</option></select></label>
        <label>형식 <select data-o="to"><option value="image/jpeg">JPG</option><option value="image/webp">WEBP</option></select></label>
      </div>`,
    action: '용량 줄이기',
    accept: 'image/*,.heic,.heif',
    multiple: true,
    steps: ['줄일 사진을 넣습니다.', '가로 크기와 목표 용량을 고릅니다. 문서 첨부는 1600px·500KB면 글자도 잘 읽힙니다.', '"용량 줄이기"를 누르면 줄어든 용량이 목록에 표시되고 파일이 내려받아집니다.'],
    faq: [['목표 용량보다 크게 나와요.', '사진이 아주 크거나 복잡하면 화질을 최저로 내려도 목표에 못 미칠 수 있습니다. 가로 크기를 한 단계 줄여 다시 해 보세요.'], ['원본이 바뀌나요?', '아니요. 새 파일을 따로 내려받을 뿐 원본 사진은 그대로입니다.']],
    notes: ['글자가 많은 스캔 문서는 800px 이하로 줄이면 작은 글씨가 뭉개질 수 있습니다.'],
  },
  {
    slug: 'receipts',
    tag: '정리',
    title: '영수증 정리기',
    short: '영수증 사진과 금액을 모아 계정과목별 합계와 증빙 묶음 PDF를 만듭니다.',
    desc: '영수증 사진을 넣고 날짜·가게·금액·증빙 종류를 적으면 계정과목별 합계를 내고, 경비로 인정받기 어려운 영수증을 표시합니다. 엑셀(CSV)과 영수증 사진 묶음 PDF로 받을 수 있습니다.',
    libs: [PDFLIB, HEIC],
    ui: '',
    action: '',
    accept: 'image/*,.heic,.heif',
    multiple: true,
    steps: ['영수증 사진을 넣거나, 사진 없이 "줄 추가"로 내역만 적습니다.', '줄마다 날짜·가게(거래처)·금액·증빙 종류·계정과목을 고릅니다. 적은 내용은 이 브라우저에 자동 저장됩니다(사진 제외).', '아래 합계표에서 계정과목별·증빙별 금액을 확인합니다. 빨간 표시가 붙은 줄은 적격증빙이 아니어서 경비 처리 때 불리할 수 있습니다.', '"엑셀로 받기"는 표를, "영수증 PDF 만들기"는 사진을 한 장씩 설명과 함께 묶은 PDF를 내려받습니다. 세무사 사무실에 보낼 때 함께 보내세요.'],
    faq: [['어떤 영수증이 "적격증빙"인가요?', '사업자 간 거래에서는 세금계산서, 계산서, 신용카드 전표, 현금영수증(지출증빙용)이 적격증빙입니다. 3만 원(경조사비는 20만 원)을 넘는 지출을 간이영수증으로만 받으면 증빙불비 가산세(2%)가 붙을 수 있습니다. 기준은 바뀔 수 있으니 확인이 필요합니다.'], ['카드로 쓴 건 영수증 없어도 되나요?', '사업용 카드를 홈택스에 등록했다면 카드 내역이 자동으로 모입니다. 다만 접대비처럼 상대방을 적어 둬야 하는 지출은 이 표에 메모해 두면 좋습니다.'], ['다른 컴퓨터에서도 보이나요?', '아니요. 적은 내용은 지금 쓰는 브라우저에만 저장됩니다. 옮기려면 "엑셀로 받기"로 파일을 보관하세요. 사진은 저장되지 않으니 PDF로 묶어 두세요.']],
    notes: ['이 도구는 정리용입니다. 실제 경비 인정 여부는 업종·상황에 따라 다르니 세무 신고 전에 확인이 필요합니다.', '간편장부·지출결의서 서식은 서식 자료실에서 받을 수 있습니다.'],
  },
];

const toolCard = (t) => `<a class="bh-cv-card" href="/convert/${t.slug}/"><span class="tag">${t.tag}</span><b>${t.title}</b><span>${t.short}</span></a>`;

export function convertIndexPage() {
  const body = `<div class="bh-wrap bh-page"><div class="bh-main">
    <section class="bh-card">
      <div class="bh-card-h"><span class="bh-ci">${icon('swap', 17)}</span><h1>파일 변환 도구</h1></div>
      <p class="bh-sub">서류 제출·첨부에 자주 필요한 PDF·이미지 변환을 설치 없이 바로 합니다. 가입도 필요 없습니다.</p>
      ${PRIVACY}
    </section>
    <section class="bh-card">
      <div class="bh-card-h"><h2>무엇을 하시겠어요?</h2></div>
      <div class="bh-cv-grid">${TOOLS.map(toolCard).join('')}</div>
    </section>
    <section class="bh-card">
      <div class="bh-card-h"><h2>이럴 때 쓰세요</h2></div>
      <ul class="bh-ftips">
        <li>정부지원금·대출 신청서에 사업자등록증, 통장 사본, 신분증 사본을 PDF 한 파일로 내야 할 때 → <a href="/convert/image-to-pdf/">이미지를 PDF로</a>, <a href="/convert/pdf-merge/">PDF 합치기</a></li>
        <li>홈택스·정부24 첨부가 용량 제한에 걸릴 때 → <a href="/convert/image-compress/">이미지 용량 줄이기</a></li>
        <li>아이폰으로 찍은 사진이 PC에서 안 열릴 때 → <a href="/convert/image-format/">이미지 형식 바꾸기</a></li>
        <li>한 달 치 영수증을 세무사에게 보내기 전에 → <a href="/convert/receipts/">영수증 정리기</a>(금액·계정과목 합계), <a href="/receipt/">영수증 정리 도우미</a>(사진을 A4에 자동 배치해 PDF로)</li>
      </ul>
    </section>
  </div></div>`;
  return layout({
    title: `파일 변환 도구 — 이미지 PDF 변환·PDF 합치기·HEIC JPG 변환 | ${site.name}`,
    description: '이미지를 PDF로, PDF 합치기·쪼개기, HEIC를 JPG로, 사진 용량 줄이기, 영수증 정리까지. 파일을 서버에 올리지 않고 브라우저 안에서 무료로 변환합니다.',
    path: '/convert/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '파일 변환 도구', path: '/convert/' }])],
  });
}

function receiptsUi() {
  return `<div class="bh-cv-drop" data-cv-drop>
      <p><b>영수증 사진을 여기에 끌어 놓으세요</b><br><span>또는</span></p>
      <label class="bh-btn ghost">파일 고르기<input type="file" accept="image/*,.heic,.heif" multiple hidden data-cv-input /></label>
      <button type="button" class="bh-btn ghost" data-rc-add>줄 추가 (사진 없이)</button>
    </div>
    <div class="bh-rc-wrap"><table class="bh-rc" data-rc-table>
      <thead><tr><th>사진</th><th>날짜</th><th>가게·거래처</th><th>금액(원)</th><th>증빙</th><th>계정과목</th><th>메모</th><th></th></tr></thead>
      <tbody data-rc-body></tbody>
    </table></div>
    <p class="bh-hint" data-rc-empty>아직 영수증이 없습니다.</p>
    <div class="bh-rc-sum" data-rc-sum></div>
    <div class="bh-chips">
      <button type="button" class="bh-btn accent" data-rc-csv>엑셀로 받기 (CSV)</button>
      <button type="button" class="bh-btn" data-rc-pdf>영수증 PDF 만들기</button>
      <button type="button" class="bh-btn ghost" data-rc-clear>모두 지우기</button>
    </div>
    <p class="bh-hint" data-cv-msg></p>`;
}

function toolUi(t) {
  if (t.slug === 'receipts') return receiptsUi();
  return `<div class="bh-cv-drop" data-cv-drop>
      <p><b>${t.multiple ? '파일을 여기에 끌어 놓으세요' : '파일 하나를 여기에 끌어 놓으세요'}</b><br><span>또는</span></p>
      <label class="bh-btn ghost">파일 고르기<input type="file" accept="${t.accept}"${t.multiple ? ' multiple' : ''} hidden data-cv-input /></label>
    </div>
    <ul class="bh-cv-list" data-cv-list></ul>
    ${t.ui}
    <div class="bh-chips"><button type="button" class="bh-btn accent" data-cv-go disabled>${t.action}</button><button type="button" class="bh-btn ghost" data-cv-reset>비우기</button></div>
    <p class="bh-hint" data-cv-msg></p>`;
}

export function convertToolPage(t) {
  const others = TOOLS.filter((x) => x.slug !== t.slug);
  const body = `<div class="bh-wrap bh-page"><div class="bh-main">
    <nav class="bh-crumb" aria-label="현재 위치"><a href="/">홈</a> › <a href="/convert/">파일 변환 도구</a></nav>
    <section class="bh-card" data-cv-tool="${t.slug}" data-libs="${t.libs.join(',')}">
      <h1 class="bh-title">${t.title}</h1>
      <p class="bh-sub" style="margin:4px 0 14px">${t.desc}</p>
      ${PRIVACY}
      ${toolUi(t)}
    </section>
    <section class="bh-card bh-cv-manual">
      <div class="bh-card-h"><span class="bh-ci">${icon('book', 17)}</span><h2>사용 설명서</h2></div>
      <h3>이렇게 쓰세요</h3>
      <ol>${t.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      <h3>자주 묻는 질문</h3>
      <dl>${t.faq.map(([q, a]) => `<dt>${q}</dt><dd>${a}</dd>`).join('')}</dl>
      <h3>알아 두세요</h3>
      <ul>${t.notes.map((s) => `<li>${s}</li>`).join('')}</ul>
    </section>
    <section class="bh-card">
      <div class="bh-card-h"><h2>다른 변환 도구</h2><a class="bh-more" href="/convert/">전체 ›</a></div>
      <div class="bh-cv-grid">${others.map(toolCard).join('')}</div>
    </section>
  </div></div>`;
  return layout({
    title: `${t.title} — 무료 온라인 변환, 파일 업로드 없음 | ${site.name}`,
    description: `${t.desc} 설치·가입 없이 브라우저 안에서 처리합니다.`,
    path: `/convert/${t.slug}/`,
    body: `${body}<script src="/js/convert-core.js" defer></script><script src="/js/convert.js" defer></script>`,
    jsonLd: [
      breadcrumbLd([{ name: '홈', path: '/' }, { name: '파일 변환 도구', path: '/convert/' }, { name: t.title, path: `/convert/${t.slug}/` }]),
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  });
}
