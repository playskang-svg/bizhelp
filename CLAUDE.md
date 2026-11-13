# 비즈헬프 (bizhelp.kr)

소상공인·1인사업자를 위한 실무 가이드 정적 사이트. 사업자등록·세무회계·4대보험·정부지원금·사업자통장카드 5개 카테고리로 구성된 정보 요약이며, 법률·세무 자문을 대신하지 않는다는 점을 모든 글에 명시한다.

`AGENTS.md`는 이 파일의 링크다.

## 구조

| 경로 | 내용 |
|---|---|
| `data/articles.mjs` | 글 데이터(제목·본문·체크리스트·출처·disclaimer). 글 하나 = 배열 원소 하나 |
| `site.config.mjs` | 사이트 이름, 카테고리 순서·라벨·설명, 내비게이션 |
| `src/templates.mjs` | 모든 화면 템플릿(홈·카테고리·글 상세·소개·문의·개인정보처리방침·이용약관·404·사업자 조회·일괄 조회·오늘의 지표) + JSON-LD(Organization·WebSite·BreadcrumbList·Article). 헤더는 포털형(가운데 사업자번호 검색 + 바로가기 아이콘 줄 + 전체 메뉴 드로어) |
| `assets/site.css` | 디자인 전체 (반응형: 880px, 640px 브레이크포인트). 맨 아래 `bh-` 접두어 블록이 포털 레이아웃(900px·720px 브레이크포인트) |
| `assets/portal.js` | 모든 페이지에서 로드하는 클라이언트 스크립트(드로어, 사업자번호 검증, 홈 가이드 탭, 지표·뉴스·D-day, 조회 결과). 빌드 시 `dist/js/portal.js`로 복사 |
| `scripts/build.mjs` | `data/` → `dist/` 정적 빌드. sitemap.xml·robots.txt 포함 |
| `scripts/build-portal.mjs` | build.mjs 다음에 실행. `/biz/`(사업자 상세, noindex — Worker가 `/biz/{10자리}`를 이 화면으로 연다), `/lookup/`, `/lookup/bulk/`, `/indicators/` 생성, portal.js 복사, sitemap에 추가 |
| `worker-entry.js` | Workers 진입점(wrangler `main`). `/api/*`는 `src/api/`로, 나머지는 기존 `worker.js`로 넘긴다 |
| `src/api/` | 사업자 조회 API — 국세청 상태조회(`/api/biz/status`), 국민연금 사업장(`/api/biz/nps`), 환율·금리·유가(`/api/indicators`), 뉴스(`/api/news`). 키가 없으면 '준비 중'(503)을 돌려주고, `?demo=1`을 붙일 때만 샘플 데이터 |
| `src/money/`, `assets/money/`, `scripts/build-money.mjs` | 구 money.pinda.kr(머니핀다) 기능 — 가게 찾기 `/local/`, 상권 분석 `/insights/`, 간편회계 `/accounting/`(앱 `/accounting/app/`), 계산기 `/tools/vat·payroll·bill/`, 세금 블로그 `/guide/`(26편), 공유 문서 `/slip/`·`/claim/`. `pages.js` 화면의 `<main>`을 꺼내 비즈헬프 레이아웃으로 감싸고 CSS는 `.mp` 범위로 가둔다. 주소표는 `ROUTES` |
| `src/money/api.mjs` | 머니핀다 API(`/api/lookup·geocode·stores·areas·upjong·report·biz·bizrows`, POST+JSON). wrangler `ratelimits`의 `LIMIT` 사용 |
| `scripts/indexnow-submit.mjs` | 배포 후 IndexNow(빙·네이버·얀덱스) 색인 제출 |
| `public/<key>.txt` | IndexNow 키 검증 파일. 파일명=내용, 삭제·변경 금지 |

의존성은 `wrangler`뿐이다. 새 라이브러리를 들이기 전에 먼저 확인한다.

## 명령

```bash
npm run build                   # 빌드 → dist/ (build.mjs + build-portal.mjs)
npm run check                   # 빌드 + 글 필수 필드(제목·본문·출처·disclaimer) 검증
npx wrangler dev                # API까지 포함한 로컬 실행 (.dev.vars 에 키)
npm test                        # 간편회계 계산·저장 모듈 테스트
node scripts/serve.mjs          # http://localhost:3000 미리보기
npm run indexnow -- --days 2    # 최근 변경 URL IndexNow 제출 (배포 후)
```

## API 비밀키 (Cloudflare Workers 시크릿)

`npx wrangler secret put <이름>` 으로 등록한다. 없으면 해당 API가 '준비 중'을 돌려준다(가짜 상태·환율을 운영 화면에 내보내지 않기 위해). 지표·뉴스 카드는 숨겨지고, 조회 화면에는 준비 중 문구가 나온다.

| 이름 | 용도 |
|---|---|
| `DATA_GO_KEY` | 공공데이터포털 — 국세청 사업자 상태조회 + 국민연금 가입 사업장 내역 (money.pinda.kr과 같은 키) |
| `DATA_GO_GOLD_KEY` | 공공데이터포털 금융위원회_일반상품시세정보 금시세(15094805) — stillsk 계정 키. 없으면 `DATA_GO_KEY` 로 호출 |
| `ECOS_API_KEY` | 한국은행 ECOS 환율·기준금리 |
| `OPINET_API_KEY` | 오피넷 유가 |
| `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` | 네이버 뉴스 검색(사진 포함). 키가 없거나 실패하면 구글 뉴스 RSS(사진 없음)로 대신한다. 네이버 앱에 '검색' API가 켜져 있어야 한다(2026-11 기준 새 앱에는 신규 추가 불가) |

money.pinda.kr 은 이 사이트로 301 리다이렉트한다(그쪽 worker 의 `MOVED` 표). 간편회계 앱(`money.pinda.kr/app`)만 남겨 두었다 — 자료가 그 도메인의 브라우저 저장소에 있어 이용자가 백업 파일로 옮겨야 하기 때문이다. 링크프라이스 배너(바로빌·한국정보인증·NICE)는 money.pinda.kr 로 등록돼 있어 뺐다. bizhelp.kr 을 링크프라이스에 등록한 뒤 `src/money/affiliate.js`에 다시 넣는다.

국민연금 평균 급여 추정의 보험료율(`src/api/biz-nps.mjs`의 `PENSION_RATE`)은 해마다 바꾼다.

## 배포 — GitHub Actions → Cloudflare Workers

- `main` 푸시 → `.github/workflows/deploy.yml`이 빌드 검증 → `wrangler deploy` → 라이브 확인 → IndexNow 제출까지 처리한다.
- 커스텀 도메인: `bizhelp.kr`, `www.bizhelp.kr` (wrangler.jsonc `routes`).
- GitHub 저장소 시크릿 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` 등록이 선행 조건이다. 등록 전에는 워크플로가 실패한다.
- `npx wrangler deploy`로 직접 밀지 않는다 — CI 검증·IndexNow 제출을 건너뛰고 이중 배포가 된다.

## 글 작성 원칙

- **본문(태그·공백 제외) 2,000자 이상.** 애드센스 한국 심사에서 가장 흔한 반려 사유가 얇은 콘텐츠다. `npm run build -- --check`(배포 파이프라인에도 포함됨)가 미달 글을 잡아내고 빌드를 실패시킨다. 채우려고 반복하지 말고 빠진 내용(예외 상황, 표, 자주 나오는 질문)을 더해서 늘린다.
- 세무·법률·정부지원금 주제라 단정 표현("무조건", "100% 가능")을 쓰지 않는다.
- 수치·요율·기한은 "변경될 수 있으니 확인이 필요하다"는 문구를 최소 한 곳에 넣는다.
- `sources`에는 실제로 존재하는 공식 기관·서비스명만 적는다(국세청 홈택스, 정부24, 4대사회보험정보연계센터, 소상공인시장진흥공단, K-스타트업 등).
- 카테고리·글 라벨을 바꾸면 `site.config.mjs` 한 곳만 고치면 nav·footer·sitemap에 함께 반영된다.
