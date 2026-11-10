// 비즈헬프 사이트 모음(/sites/) 데이터. 허브: site.pinda.kr
// 사이트를 더하거나 뺄 때는 이 파일만 고친다. 그룹 하나 = 카드 하나.
export const sitesHub = { name: '사이트 모음 허브', url: 'https://site.pinda.kr/' };

export const siteGroups = [
  {
    title: '비즈헬프',
    badge: '사업자 실무',
    desc: '소상공인·1인사업자를 위한 행정, 세무, 정부지원 실무 가이드',
    root: 'https://bizhelp.kr',
    items: [
      ['비즈헬프 실무 가이드', 'bizhelp.kr', 'https://bizhelp.kr', '사업자등록, 4대보험, 세무회계, 정책자금 절차 안내'],
      ['사업소개페이지 제작', 'm.bizhelp.kr', 'https://m.bizhelp.kr', '우리 사업다운 신뢰감 있는 랜딩페이지 맞춤 제작'],
      ['비즈헬프온 업무자동화', 'on.bizhelp.kr', 'https://on.bizhelp.kr', '24시간 AI 상담, 견적·발주·정산 자동화'],
    ],
  },
  {
    title: '팁스피디아',
    badge: '생활정보 백과',
    desc: '일상생활의 지혜와 유용한 정보를 큐레이션하는 생활 꿀팁 뉴스룸',
    root: 'https://tipspedia.kr',
    items: [
      ['실무 계산기 모음', 'tools.tipspedia.kr', 'https://tools.tipspedia.kr', '부가세·퇴직금·건강·생활 계산기'],
      ['펫피디아', 'pet.tipspedia.kr', 'https://pet.tipspedia.kr', '강아지·고양이 품종 백과 및 건강·양육 가이드'],
      ['선물저널', 'present.tipspedia.kr', 'https://present.tipspedia.kr', '관계·연령·예산·기념일별 맞춤 선물 추천'],
      ['여행할인쿠폰북', 'travelcoupon.tipspedia.kr', 'https://travelcoupon.tipspedia.kr', '최신 여행 할인코드 및 제휴 프로모션 모음'],
      ['노트북 추천', 'notebook.tipspedia.kr', 'https://notebook.tipspedia.kr', '사무용·작업용·게이밍 용도별 노트북 구매 가이드'],
    ],
  },
  {
    title: '애드블스',
    badge: '비즈니스 & 도구',
    desc: '비즈니스 도구, 세무·퇴직 정보, 실생활 가이드를 제공하는 허브 플랫폼',
    root: 'https://adbles.com',
    items: [
      ['이사팁스', 'isatips.adbles.com', 'https://isatips.adbles.com', '이사 견적 비교, 입주 후 수리 및 인테리어 실무 정보'],
      ['VPN Good Choice', 'vpn.adbles.com', 'https://vpn.adbles.com', '유료 VPN 속도·보안 스펙 비교 및 할인 프로모션'],
      ['영수증 도우미', 'myreceipt.adbles.com', 'https://myreceipt.adbles.com', '간편 영수증 관리 및 지출 정리 도구'],
      ['ProShot', 'proshot.adbles.com', 'https://proshot.adbles.com', '비즈니스 맞춤 AI 프로필 사진 제작 서비스'],
    ],
  },
  {
    title: '놀러가',
    badge: '여행 & 로컬',
    desc: '여행, 주말 나들이, 로컬 명소 및 여가 정보를 소개하는 여행 가이드',
    root: 'https://noluga.com',
    items: [
      ['일본 놀러가', 'japan.noluga.com', 'https://japan.noluga.com', '일본여행 체크리스트 및 도시별 핵심 여행 가이드'],
      ['천안 놀러가', 'cheonan.noluga.com', 'https://cheonan.noluga.com', '천안 로컬 숙소와 주말 놀거리 가이드'],
      ['천안 동남구 놀러가', 'chonan-dongnamgu.noluga.com', 'https://chonan-dongnamgu.noluga.com', '천안 동남구 숙소, 맛집, 카페 명소'],
      ['간단한 재미 테스트', 'funny.noluga.com', 'https://funny.noluga.com', '심리테스트 및 전생 테스트 모음'],
    ],
  },
];
