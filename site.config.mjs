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
  { href: 'https://tools.tipspedia.kr/biz/vat-split/', label: '계산기' },
  { href: '/about/', label: '소개' },
  {
    href: 'https://landing.bizhelp.kr',
    label: '사업소개페이지 제작',
    external: true,
    featured: true,
  },
];

export const automationService = {
  url: 'https://make.bizhelp.kr/automation',
  name: 'AI 업무자동화 구축',
};

// 헤더 서비스 바에서 번갈아 노출되는 홍보 문구
export const serviceBarSlides = [
  {
    question: '견적·발주·고객응대가 반복되나요?',
    detail: '회사에 맞는 AI 업무자동화를 만나보세요.',
    cta: `${automationService.name} 알아보기`,
    url: automationService.url,
  },
  {
    question: '웹사이트·랜딩페이지에 24시간 챗봇을 달아보세요.',
    detail: '회사 문서를 학습한 AI가 상담을 대신해 업무효율이 올라갑니다.',
    cta: '24시간 AI 챗봇 알아보기',
    url: `${automationService.url}#ai-chatbot`,
  },
];
