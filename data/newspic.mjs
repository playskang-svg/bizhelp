// 뉴스픽 파트너스 제휴 기사 (홈 '사업자 소식'과 /news/ 에 섞어 보여 준다)
// 링크는 반드시 psaksg@gmail.com 계정으로 로그인한 뉴스픽 파트너스의 '링크복사' 버튼이 만든 단축 링크(im.newspic.kr)만 넣는다.
//  - API로는 발급되지 않는다: ego-browser 로 partners.newspic.kr 에 들어가 버튼을 눌러 받는다
//  - 넣기 전 확인: 단축 링크의 연결 주소가 같은 nid 이고 cp=M3PBr38g (psaksg 계정 코드) 인지
// 기사는 금방 낡으므로 주 1~2회 바꾼다.
// 애드센스 심사 보호: 이 목록은 화면이 뜬 뒤 /newspic.json 으로 불러와 정적 HTML(심사 로봇이 보는 본문)에는 들어가지 않는다.
//  - 언론사 기사만 넣는다(유머·커뮤니티 글 금지). 선정적 사생활 가십·성적 표현·사건 사고 자극 기사는 넣지 않는다.
//  - 실명 인물 이슈는 연합뉴스 등 보도 기사로, 경제·산업 맥락이 있는 것만 몇 건 이하로.
//  - 링크는 rel="sponsored", 목록 아래에 제휴 고지 문구를 둔다(portal.js).
export const NEWSPIC_CODE = 'M3PBr38g';
export const NEWSPIC_CATS = [['econ', '경제'], ['issue', '이슈']];

export const newspic = [
  { cat: 'econ', nid: '2026111116564751190', link: 'https://im.newspic.kr/YXY91MS', source: '연합뉴스', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/d9bcd247-e17b-460b-8a29-7809dbb71689.jpg', title: "미국 '빅스텝' 우려 속 국고채 금리 급등…3년물 연 3.729%(종합)" },
  { cat: 'issue', nid: '2026111117334420758', link: 'https://im.newspic.kr/qBEkqNm', source: '연합뉴스', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/944bd349-c62c-4cc0-867f-0e33ed498b86.jpg', title: '"젠슨황 연인 앨리스황, 10조원 엔비디아 AI칩 中 판매 도왔다"(종합)' },
  { cat: 'econ', nid: '2026111113542447313', link: 'https://im.newspic.kr/qB83UIa', source: '경기일보', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/5b368700-412a-4475-858b-2e2289928df1.jpg', title: '[속보] 주식 열풍에 ‘빚투’ 역대급 증가…은행 가계대출 첫 1천200조 돌파' },
  { cat: 'econ', nid: '2026111122275121568', link: 'https://im.newspic.kr/if91kNn', source: '데일리 포스트', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/8980e22d-8797-45d3-8ebb-e23a3a33a1fc.jpg', title: '이마트, 3분기 별도 영업익 1660억원…전년比 46.3% ‘급증’' },
  { cat: 'econ', nid: '2026111122570018714', link: 'https://im.newspic.kr/22d7fGw', source: '나남뉴스', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/dd2227bf-74b0-4c51-98d7-e75ce3228eae.jpg', title: '"성과급만 8억인데 학력제한 없어" SK하이닉스 생산직 채용 일정 \'후끈\'' },
  { cat: 'issue', nid: '2026111117543575966', link: 'https://im.newspic.kr/C3fdQC5', source: '연합뉴스', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/49b6cb86-f8b4-4212-9aac-8658dc31d0a4.jpg', title: '주중 미 대사, 젠슨황 불륜 파문에 "미중관계 험난" 평가' },
  { cat: 'econ', nid: '2026111122401463584', link: 'https://im.newspic.kr/TYjWCai', source: '이데일리', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/ada428ac-46ee-48d3-9266-46579193acfa.jpg', title: "'명품 팔아도 남는 게 없다'…한국투자증권, 신세계 목표가 5개월새 반토막" },
  { cat: 'issue', nid: '2026111114524651171', link: 'https://im.newspic.kr/fzBR3vk', source: '연합뉴스', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/27edd510-8dc3-4cc7-8506-9c03c5b5e18d.jpg', title: '"차기 엔비디아 수장 후보로 리사 수 AMD CEO도 거론"' },
  { cat: 'econ', nid: '2026111107322269703', link: 'https://im.newspic.kr/NnUckM8', source: '경기일보', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/10/0cabdf25-fde9-44f8-8e7a-6669914e6767.jpg', title: '“연봉 최대 5억” 55세도 합격…경쟁률 13:1 뚫은 ‘고소득 전문직’' },
  { cat: 'econ', nid: '2026111121423011771', link: 'https://im.newspic.kr/5GdlrVj', source: '이데일리', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/df09a877-f2ca-47d3-8d3a-7d02461e1d79.jpg', title: '[TODAY엔비디아]2027년 수요 불확실성에 목표가 200달러로 낮춰…"주가 박스권"' },
  { cat: 'issue', nid: '2026111122511084166', link: 'https://im.newspic.kr/7bNyMTp', source: '위키트리', image: 'https://images-cdn.newspic.kr/thumb1/2026/11/11/7877cbbe-d5d1-47a2-9eca-ccab8b411fb9.jpg', title: '앤트로픽 IPO 투자자, 최대 643억 달러 내도 의결권은 창업자 7명 손에' },
].map((x) => ({ ...x, pubDate: `${x.nid.slice(0, 4)}-${x.nid.slice(4, 6)}-${x.nid.slice(6, 8)}T${x.nid.slice(8, 10)}:${x.nid.slice(10, 12)}:00+09:00`, partner: true }));
