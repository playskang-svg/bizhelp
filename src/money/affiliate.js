// 쿠팡 파트너스 psa****@naver.com(AF8819972)로 발급한 검색 결과 딥링크. 다른 계정 링크를 넣지 않는다.
const LINKS = {
  "카드 단말기": "https://link.coupang.com/a/ikn4Q987GK",
  "포스기": "https://link.coupang.com/a/ikn4W2B4HA",
  "LED 오픈 간판": "https://link.coupang.com/a/ikn42FwBZ6",
  "영수증 프린터": "https://link.coupang.com/a/ikn48mSLDg",
  "영수증 보관 파일": "https://link.coupang.com/a/ikn5dSGfx6",
  "금전출납부": "https://link.coupang.com/a/ikn5kekmwm",
  "사무용 계산기": "https://link.coupang.com/a/ikn5pGYTPo",
  "세금계산서 용지": "https://link.coupang.com/a/ikn5vHeaCO",
  "거래명세표": "https://link.coupang.com/a/ikn5ADqD0K",
  "간이영수증": "https://link.coupang.com/a/ikn5F6H0pw",
  "출퇴근 기록기": "https://link.coupang.com/a/ikn5LBt1d6",
  "사업자 명판": "https://link.coupang.com/a/ikn5RIcrbo"
};
// 텐핑 psa1226@naver.com 소문 URL. 캠페인 금지 규정: 외부 폼 수집 금지, 유료를 무료로 오인시키기 금지, 과장 문구 금지, 경쟁사 페이지 게재 금지. 게재 위치를 늘리기 전에 캠페인 주의사항을 다시 읽는다.
// 링크프라이스 사이트 머니핀다(A100709418) 딥링크. 바로빌은 PC 결제만 실적으로 인정되어 모바일에서는 숨긴다. 한국정보인증은 전자세금계산서용·홈택스 개인용 등이 커미션 제외다. 등록 사이트 밖에 쓰면 지급이 중단될 수 있다.
const TENPING = {
  바로빌: ['🧾', '바로빌 전자세금계산서', '전자세금계산서 전문 발행 사이트입니다. PC에서 이용해 주세요.', 'https://lpweb.kr/click.php?m=barobill&amp;a=A100709418&amp;l=9999&amp;l_cd1=3&amp;l_cd2=0&amp;tu=https%3A%2F%2Fwww.barobill.co.kr%2Finfo%2Fdti%2Fissue.asp', 'pc-only'],
  인증서: ['🔐', '한국정보인증 공동인증서', '사업자용 공동인증서를 발급받는 유료 서비스입니다.', 'https://lpweb.kr/click.php?m=signgate&amp;a=A100709418&amp;l=9999&amp;l_cd1=3&amp;l_cd2=0&amp;tu=https%3A%2F%2Fwww.signgate.com%2Fmain%2FentprsMain.sg'],
  신용: ['📊', 'NICE지키미 신용 확인', '대출이나 보증을 알아보기 전에 신용 정보를 확인할 때 씁니다. 유료 상품이 포함됩니다.', 'https://lpweb.kr/click.php?m=mycredit1&amp;a=A100709418&amp;l=9999&amp;l_cd1=3&amp;l_cd2=0&amp;tu=https%3A%2F%2Fwww.credit.co.kr%2Fib20%2Fmnu%2FBZWMAN00001'],
  의무교육: ['🎓', '법정의무교육 상담', '직원이 있는 사업장이 확인할 교육입니다. 유료 교육이며, 교육 담당자가 신청해 주세요.', 'https://Athog.me/t8g4kjixq5'],
  문자: ['✉️', '뿌리오 단체 문자', '단골이나 거래처에 안내 문자를 보낼 때 쓰는 유료 서비스입니다.', 'https://Athog.me/t8hcgmts2i'],
  국수나무: ['🍜', '국수나무 가맹 상담', '국수 전문점 창업을 실제로 고민할 때 신청해 주세요.', 'https://Athog.me/t8hcgmts2j'],
  공차: ['🧋', '공차 가맹 상담', '밀크티 전문점 창업을 실제로 고민할 때 신청해 주세요.', 'https://Athog.me/t8g8nist0t'],
  면식당: ['🍲', '면식당 가맹 상담', '면 요리 전문점 창업을 실제로 고민할 때 신청해 주세요.', 'https://Athog.me/t8hcgmts2k'],
};
const tpBanner = (title, keys) => `<section class="band aff-band noprint"><div class="wrap"><h2>${title}</h2><ul class="affs">${keys.map(k => { const [icon, name, why, url, cls] = TENPING[k]; return `<li${cls ? ` class="${cls}"` : ''}><a href="${url}" target="_blank" rel="sponsored nofollow noopener" referrerpolicy="origin"><span aria-hidden="true">${icon}</span><strong>${name}</strong><small>${why}</small><em>자세히 보기</em></a></li>`; }).join('')}</ul></div></section>`;
const ITEMS = { 단말기: '카드 단말기', 포스: '포스기', 간판: 'LED 오픈 간판', 영수증프린터: '영수증 프린터', 영수증파일: '영수증 보관 파일', 출납부: '금전출납부', 계산기: '사무용 계산기', 세금계산서: '세금계산서 용지', 명세표: '거래명세표', 간이영수증: '간이영수증', 출퇴근: '출퇴근 기록기', 명판: '사업자 명판' };
// 다이나믹 배너(상품 직접 선택) id. 상품 사진과 가격은 쿠팡이 iframe 안에서 그때그때 보여 주므로 사이트에 저장하지 않는다. 그리는 곳은 public/js/site.js.
const CP = { 증빙: 1045874, 세금계산서: 1045875, 직원: 1045876, 개업: 1045877 };
const banner = (title, keys, set) => `<section class="band aff-band noprint"><div class="wrap"><h2>${title}</h2><div class="cp-banner" data-cp="${CP[set]}"></div><ul class="aff-chips">${keys.map(k => `<li><a href="${LINKS[ITEMS[k]]}" target="_blank" rel="sponsored nofollow noopener" referrerpolicy="origin">${ITEMS[k]} 더 보기</a></li>`).join('')}</ul></div></section>`;
export const AFF_PAGE = {
  // bizhelp.kr 통합: 링크프라이스(바로빌·한국정보인증·NICE)는 money.pinda.kr 사이트로 등록돼 있어 다른 사이트에서 쓰면 지급이 중단될 수 있다.
  // 링크프라이스에 bizhelp.kr 을 새로 등록한 뒤에만 다시 넣는다.
  '/vat': banner('부가세 신고 전에 챙기면 좋은 물품', ['영수증파일', '계산기', '영수증프린터'], '증빙'),
  '/accounting': banner('간편회계와 함께 쓰면 편한 물품', ['출납부', '영수증파일', '계산기'], '증빙') + tpBanner('손님에게 알릴 일이 있다면', ['문자']),
  '/bill': banner('세금계산서를 주고받을 때 필요한 물품', ['세금계산서', '명세표', '간이영수증', '명판'], '세금계산서'),
  '/payroll': banner('직원이 있다면 챙겨 둘 물품', ['출퇴근', '계산기'], '직원') + tpBanner('직원이 있다면 함께 확인할 교육', ['의무교육']),
  '/lookup': banner('거래를 시작할 때 쓰는 물품', ['명판', '명세표'], '세금계산서'),
  '/insights': banner('자리를 정했다면 개업 준비 물품', ['단말기', '포스', '간판', '영수증프린터'], '개업') + tpBanner('가맹 창업을 알아본다면', ['국수나무', '공차', '면식당']),
};
export const AFF_GUIDE = {
  '부가세': banner('이 글과 함께 챙기면 좋은 물품', ['영수증파일', '계산기'], '증빙'),
  '종합소득세': banner('이 글과 함께 챙기면 좋은 물품', ['영수증파일', '출납부'], '증빙'),
  '간편회계': banner('이 글과 함께 챙기면 좋은 물품', ['출납부', '영수증파일', '계산기'], '증빙'),
  '인건비': banner('이 글과 함께 챙기면 좋은 물품', ['출퇴근', '계산기'], '직원') + tpBanner('직원이 있다면 함께 확인할 교육', ['의무교육']),
  '창업·사업자': banner('개업 준비에 필요한 물품', ['단말기', '포스', '명판'], '개업'),
};
export const AFF_NOTICE = '<p class="aff-notice noprint">이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다. 이 포스팅은 제휴마케팅이 포함된 광고로 커미션을 지급 받으며, 광고업체로부터 경제적 대가를 받습니다.</p>';
