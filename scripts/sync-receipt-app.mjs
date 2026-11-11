// 영수증 정리 도우미(저장소 playskang-svg/receipt, React+Vite)를 bizhelp.kr/receipt/ 용으로 빌드해 apps/receipt/ 에 복사한다.
// 영수증 앱은 자기 package.json 으로 따로 빌드하고, bizhelp 에는 결과 파일만 들어온다 (bizhelp 의존성은 wrangler 뿐).
// 앱을 고친 뒤 실행:  node scripts/sync-receipt-app.mjs [영수증 저장소 경로]
// 빌드 결과는 build-portal.mjs 가 dist/receipt/ 로 복사한다.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.resolve(process.argv[2] || path.join(root, '..', 'receipt'));
if (!fs.existsSync(path.join(src, 'package.json'))) {
  console.error(`영수증 앱 저장소가 없습니다: ${src}`);
  process.exit(1);
}
const out = path.join(root, 'apps', 'receipt');
const run = (cmd) => execSync(cmd, { cwd: src, stdio: 'inherit' });
if (!fs.existsSync(path.join(src, 'node_modules'))) run('npm ci');
// 타입 검사(tsc -b)는 앱 저장소의 npm run build 가 맡고, 여기서는 bizhelp 경로(base)로만 다시 묶는다
run(`npx vite build --base=/receipt/ --outDir "${out}" --emptyOutDir`);
console.log(`복사 완료: ${path.relative(root, out)} → 배포 주소 https://bizhelp.kr/receipt/`);
