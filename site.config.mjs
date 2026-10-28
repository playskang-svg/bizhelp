export const site = {
  name: '비즈헬프',
  englishName: 'BizHelp',
  url: 'https://bizhelp.kr',
  title: '비즈헬프 | 사업자를 위한 실무 가이드',
  description:
    '사업자등록부터 세무회계, 4대보험, 정부지원금, 사업자통장·카드까지. 소상공인·1인사업자가 실제로 부딪히는 절차를 정리합니다.',
  locale: 'ko',
  themeColor: '#16202c',
  homeLastModified: '2026-10-25',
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
  },
  {
    slug: 'tax',
    label: '세무회계',
    shortDesc: '부가가치세·종합소득세 신고와 경비 처리 기준',
  },
  {
    slug: 'insurance',
    label: '4대보험',
    shortDesc: '사업장 4대보험 가입, 직원 채용 시 신고 절차',
  },
  {
    slug: 'support',
    label: '정부지원금',
    shortDesc: '소상공인 정책자금과 창업지원사업 찾는 법',
  },
  {
    slug: 'bank',
    label: '사업자통장카드',
    shortDesc: '사업자통장 개설과 사업자카드 발급·활용',
  },
];

export const nav = [
  ...categories.map((c) => ({ href: `/${c.slug}/`, label: c.label })),
  { href: 'https://tools.tipspedia.kr/', label: '계산기' },
  { href: '/about/', label: '소개' },
  {
    href: 'https://landing.bizhelp.kr',
    label: '사업소개페이지 제작',
    external: true,
    featured: true,
  },
];

export const automationService = {
  url: 'https://on.bizhelp.kr/',
  name: 'On비즈헬프 업무자동화',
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
