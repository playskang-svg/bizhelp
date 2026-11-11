// 파일 변환 도구: /convert/ 와 도구별 페이지, 화면 스크립트와 라이브러리(pdf-lib·heic2any)를 dist/ 에 넣는다.
// build-portal.mjs 가 부른다.
import fs from 'node:fs';
import path from 'node:path';
import { TOOLS, convertIndexPage, convertToolPage } from '../src/convert/pages.mjs';

export function buildConvert({ root, dist }) {
  const write = (rel, content) => {
    const file = path.join(dist, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };
  write('convert/index.html', convertIndexPage());
  for (const t of TOOLS) write(path.join('convert', t.slug, 'index.html'), convertToolPage(t));
  for (const f of ['convert.js', 'convert-core.js']) write(path.join('js', f), fs.readFileSync(path.join(root, 'assets', f)));
  // 라이브러리 파일 이름에 버전이 있어 1년 캐시(worker.js)와 부딪히지 않는다
  for (const f of fs.readdirSync(path.join(root, 'assets/vendor'))) write(path.join('js/vendor', f), fs.readFileSync(path.join(root, 'assets/vendor', f)));
  return ['/convert/', ...TOOLS.map((t) => `/convert/${t.slug}/`)];
}
