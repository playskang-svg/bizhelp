# 비즈헬프 (bizhelp.kr)

소상공인·1인사업자를 위한 실무 가이드 정적 사이트. 사업자등록·세무회계·4대보험·정부지원금·사업자통장카드 5개 카테고리로 구성된 정보 요약이며, 법률·세무 자문을 대신하지 않는다는 점을 모든 글에 명시한다.

`AGENTS.md`는 이 파일의 링크다.

## 구조

| 경로 | 내용 |
|---|---|
| `data/articles.mjs` | 글 데이터(제목·본문·체크리스트·출처·disclaimer). 글 하나 = 배열 원소 하나 |
| `site.config.mjs` | 사이트 이름, 카테고리 순서·라벨·설명, 내비게이션 |
| `src/templates.mjs` | 모든 화면 템플릿(홈·카테고리·글 상세·소개·문의·개인정보처리방침·이용약관·404) + JSON-LD(Organization·WebSite·BreadcrumbList·Article) |
| `assets/site.css` | 디자인 전체 (반응형: 880px, 640px 브레이크포인트) |
| `scripts/build.mjs` | `data/` → `dist/` 정적 빌드. sitemap.xml·robots.txt 포함 |
| `scripts/indexnow-submit.mjs` | 배포 후 IndexNow(빙·네이버·얀덱스) 색인 제출 |
| `public/<key>.txt` | IndexNow 키 검증 파일. 파일명=내용, 삭제·변경 금지 |

의존성은 `wrangler`뿐이다. 새 라이브러리를 들이기 전에 먼저 확인한다.

## 명령

```bash
node scripts/build.mjs          # 빌드 → dist/
node scripts/build.mjs --check  # 빌드 + 글 필수 필드(제목·본문·출처·disclaimer) 검증
node scripts/serve.mjs          # http://localhost:3000 미리보기
npm run indexnow -- --days 2    # 최근 변경 URL IndexNow 제출 (배포 후)
```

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
