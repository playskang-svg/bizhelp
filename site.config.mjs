export const site = {
  name: '비즈헬프',
  englishName: 'BizHelp',
  url: 'https://bizhelp.kr',
  title: '비즈헬프 | 사업자를 위한 실무 가이드',
  description:
    '사업자등록·부가세·종합소득세·4대보험·정부지원금 절차를 공식 자료와 기준일로 정리하고, 사업자 상태 조회와 세금·주휴수당·퇴직금 계산기를 가입 없이 제공하는 소상공인·1인사업자 실무 사이트입니다.',
  locale: 'ko',
  themeColor: '#16202c',
  homeLastModified: '2026-11-14',
  indexNowKey: 'c48ab12dc7fdc4861cbdbaf492b41c2d',
  verification: {
    naver: 'ca75b5607ca9a9ed1b88a111e59c786cf9fbb216',
    google: 'ebbsPBVf8YPzzbfOeK6E3tkf5au44bfbmEaxtvdBU90',
    adsense: 'ca-pub-4030620718116834',
  },
};

export const categories = [
  {
    slug: 'register',
    label: '사업자등록',
    shortDesc: '개인사업자 등록 절차와 등록 직후 체크리스트',
    hubTitle: '사업자등록 가이드 — 등록·정정·폐업까지 순서대로',
    hubIntro: '개인사업자 등록은 홈택스에서 온라인으로 신청할 수 있고, 보통 2~3일 안에 처리됩니다(현장 확인이 필요하면 더 걸릴 수 있음). 등록 뒤에는 사업용 계좌·카드 등록, 업종코드 확인, 주소·상호가 바뀌면 정정신고, 그만둘 때는 폐업 신고와 세금 정리 순서로 이어집니다.',
    hubQuestions: [
      ['개인사업자 등록은 어떻게, 무엇을 준비하나요?', 'sole-proprietor-registration-hometax'],
      ['등록 직후 바로 해야 할 일은?', 'business-registration-checklist'],
      ['업종코드는 어떻게 고르고 바꾸나요?', 'business-type-code-guide'],
      ['주소·상호가 바뀌면 무엇을 신고하나요?', 'business-registration-correction-procedure'],
      ['폐업할 때 신고와 세금은 어떤 순서인가요?', 'business-closure-and-tax-settlement'],
    ],
  },
  {
    slug: 'tax',
    label: '세무회계',
    shortDesc: '부가가치세·종합소득세 신고와 경비 처리 기준',
    hubTitle: '세무회계 가이드 — 부가세·종소세 신고 일정과 경비 처리',
    hubIntro: '개인사업자가 챙길 큰 신고는 부가가치세(1월·7월)와 종합소득세(5월)입니다. 2026년 2기 부가세 확정신고는 2027년 1월 25일(월)까지이고, 세금계산서를 제대로 주고받고 경비 증빙을 모아 두면 가산세와 세금 부담을 함께 줄일 수 있습니다.',
    hubQuestions: [
      ['이번 부가세 신고기간은 언제까지인가요?', 'vat-filing-period-2027-january'],
      ['일반·간이과세자는 신고 주기가 어떻게 다른가요?', 'vat-filing-period-guide'],
      ['종합소득세는 언제, 경비는 어디까지 인정되나요?', 'income-tax-filing-expense-guide'],
      ['세금계산서·현금영수증은 언제 무엇을 발급하나요?', 'tax-invoice-receipt-types-guide'],
      ['신고를 늦게 하면 가산세는 얼마인가요?', 'tax-penalty-types-guide'],
    ],
  },
  {
    slug: 'insurance',
    label: '4대보험',
    shortDesc: '사업장 4대보험 가입, 직원 채용 시 신고 절차',
    hubTitle: '4대보험 가이드 — 직원 채용·퇴사 신고 기한과 보험료',
    hubIntro: '직원을 한 명이라도 고용하면 사업장 4대보험 가입 대상이 되고, 입사·퇴사 때마다 다음 달 15일까지 취득·상실신고를 해야 합니다. 보험료는 보수월액에 요율을 곱해 계산하며, 저임금 근로자는 두루누리 지원으로 일부를 줄일 수 있습니다.',
    hubQuestions: [
      ['직원을 처음 뽑으면 4대보험은 어떻게 가입하나요?', 'business-4major-insurance-registration-guide'],
      ['입사자 취득신고 기한은 언제까지인가요?', 'social-insurance-acquisition-report-deadline'],
      ['직원이 퇴사하면 상실신고는 어떻게 하나요?', 'employee-resignation-insurance-loss-report-guide'],
      ['4대보험료는 얼마나 나오나요?', 'four-major-insurance-premium-calculation-guide'],
      ['보험료 지원(두루누리)은 누가 받나요?', 'durunuri-social-insurance-subsidy-guide'],
    ],
  },
  {
    slug: 'support',
    label: '정부지원금',
    shortDesc: '소상공인 정책자금과 창업지원사업 찾는 법',
    hubTitle: '정부지원금 가이드 — 소상공인 대출·지원금·폐업지원 찾는 법',
    hubIntro: '소상공인 지원은 크게 저금리 정책자금(대출)과 갚지 않는 지원금(창업·폐업·고용 지원)으로 나뉩니다. 2026년 4분기 정책자금 기준금리는 4.12%이고, 대부분 예산이 떨어지면 먼저 마감되므로 공고 일정부터 확인하는 것이 순서입니다.',
    hubQuestions: [
      ['소상공인 대출, 지금 신청할 수 있는 것은?', 'sbiz-loan-2026-q4-guide'],
      ['정책자금은 어떤 종류가 있나요?', 'sbiz-policy-fund-types-2026'],
      ['정책자금 신청이 반려되는 이유는?', 'policy-fund-rejection-reasons'],
      ['폐업할 때 받을 수 있는 지원금은?', 'sbiz-closure-support-2026'],
      ['우리 지역 지원사업은 어디서 찾나요?', 'local-government-sbiz-support-guide'],
    ],
  },
  {
    slug: 'bank',
    label: '사업자통장카드',
    shortDesc: '사업자통장 개설과 사업자카드 발급·활용',
    hubTitle: '사업자통장·카드 가이드 — 개설 서류부터 대출·신용 관리까지',
    hubIntro: '사업용 계좌와 카드를 개인 것과 나눠 홈택스에 등록해 두면 부가세·종소세 신고 때 매입 자료가 자동으로 모이고 경비 증빙도 쉬워집니다. 개설 서류는 은행마다 조금씩 다르며, 사업자 신용점수는 정책자금·대출 금리에 영향을 줍니다.',
    hubQuestions: [
      ['사업자통장은 어떻게 만들고 무엇을 준비하나요?', 'business-bank-account-opening-guide'],
      ['개인·사업자통장을 왜 나눠야 하나요?', 'why-separate-business-bank-account'],
      ['사업자카드는 어떤 조건으로 발급되나요?', 'business-debit-credit-card-guide'],
      ['정책자금 대출과 은행 신용대출은 무엇이 다른가요?', 'policy-fund-loan-vs-credit-loan'],
      ['사업자 신용점수는 어떻게 관리하나요?', 'business-owner-credit-score-management'],
    ],
  },
  {
    slug: 'mail',
    label: '업무메일',
    shortDesc: '사업자 이메일 만들기와 업무 메일 작성·설정',
    hubTitle: '업무메일 가이드 — 사업자 이메일 만들기부터 메일 작성까지',
    hubIntro: '회사 도메인 이메일은 거래처 신뢰와 인수인계의 기본입니다. 도메인 메일 비용 비교부터 무료 방법의 한계, 구글 워크스페이스·네이버웍스 설정, 견적서·계약서 메일 문구까지 순서대로 정리합니다. 요금과 기능은 변경될 수 있으니 결제 전에 공식 안내를 확인하세요.',
    hubQuestions: [
      ['사업자 이메일은 얼마면 만들 수 있나요?', 'business-email-domain-cost-comparison'],
      ['회사 이메일을 무료로 만들 수 있나요?', 'free-business-email-options-limits'],
      ['구글 워크스페이스 MX 설정은 어떻게 하나요?', 'google-workspace-signup-mx-setup'],
      ['네이버웍스 무료 플랜으로 메일을 쓸 수 있나요?', 'naver-works-mail-plan-free-plan'],
      ['카페24 웹메일과 구글 워크스페이스 중 무엇이 맞나요?', 'cafe24-webmail-vs-google-workspace'],
    ],
  },
];

export const nav = [
  ...categories.map((c) => ({ href: `/${c.slug}/`, label: c.label })),
  { href: 'https://tools.tipspedia.kr/', label: '계산기' },
  { href: '/about/', label: '소개' },
  {
    href: 'https://m.bizhelp.kr',
    label: '우리 가게 홈페이지',
    external: true,
    featured: true,
  },
];

export const automationService = {
  url: 'https://on.bizhelp.kr/',
  name: '비즈헬프온 업무자동화',
};

// 헤더 서비스 바에서 번갈아 노출되는 홍보 문구 (모두 on.bizhelp.kr로 연결)
export const serviceBarSlides = [
  {
    question: '퇴근 후 들어온 문의, 아침까지 기다리게 하시나요?',
    detail: '홈페이지에 24시간 AI 상담을 달면 밤에도 고객 연락처를 받아 둡니다.',
    cta: '24시간 AI 상담 보기',
    url: automationService.url,
  },
  {
    question: '작은 회사도, 자영업도 가능합니다.',
    detail: '우리 업장만의 업무 프로그램을 만들어 드립니다.',
    cta: '맞춤 업무 프로그램 보기',
    url: automationService.url,
  },
  {
    question: '견적서·발주서, 아직 손으로 쓰시나요?',
    detail: '견적·발주·정산을 자동화해 같은 숫자를 세 번 옮겨 적지 않게 합니다.',
    cta: '견적·정산 자동화 보기',
    url: automationService.url,
  },
  {
    question: '매일 아침 배차표를 다시 짜고 계신가요?',
    detail: '흩어진 운송 요청을 모아 배차 초안을 자동으로 만듭니다.',
    cta: '물류 자동화 보기',
    url: automationService.url,
  },
];
