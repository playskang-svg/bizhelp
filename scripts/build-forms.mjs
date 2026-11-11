// 서식 자료실: /forms/ 목록, /forms/<slug>/ 상세, /forms/files/<slug>.docx|xlsx 를 dist/ 에 만든다.
// build-portal.mjs 가 부른다. 파일은 src/forms/ooxml.mjs 가 라이브러리 없이 만든다.
import fs from 'node:fs';
import path from 'node:path';
import { forms } from '../data/forms.mjs';
import { formsIndexPage, formPage, fileUrl } from '../src/forms/pages.mjs';
import { fileBuffer } from '../src/forms/render.mjs';

export function buildForms({ dist }) {
  const write = (rel, content) => {
    const file = path.join(dist, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };
  const seen = new Set();
  for (const f of forms) {
    if (seen.has(f.slug)) throw new Error(`서식 slug 중복: ${f.slug}`);
    seen.add(f.slug);
    if (!f.title || !f.desc || !f.tips?.length || !(f.doc || f.sheet)) throw new Error(`서식 필수 항목 누락: ${f.slug}`);
    write(path.join('forms', f.slug, 'index.html'), formPage(f));
    write(fileUrl(f).slice(1), fileBuffer(f));
  }
  write('forms/index.html', formsIndexPage());
  return ['/forms/', ...forms.map((f) => `/forms/${f.slug}/`)];
}
