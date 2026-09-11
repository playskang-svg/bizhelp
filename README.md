# 비즈헬프 (bizhelp.kr)

사업자등록·세무회계·4대보험·정부지원금·사업자통장카드 — 소상공인·1인사업자를 위한 실무 가이드 정적 사이트.

## 개발

```bash
npm install
npm run build     # dist/ 생성
npm run serve     # http://localhost:3000
```

## 배포

`main` 브랜치 푸시 → GitHub Actions(`.github/workflows/deploy.yml`) → Cloudflare Workers 자동 배포. 자세한 구조는 [CLAUDE.md](./CLAUDE.md) 참고.
