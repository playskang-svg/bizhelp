// 서식별 작성 가이드(선택). 파일 하나 = 서식 하나: data/form-guides/<slug>.mjs 의 default export.
// 형식:
// export default {
//   title: '검색 제목(선택, 없으면 기본 "<서식> 양식 무료 다운로드")',
//   description: '메타 설명(선택)',
//   intro: '맨 위 요약 1~2문장(검색자가 바로 얻는 답)',
//   sections: [{ h: '소제목(질문형 권장)', p: ['문단', ...], ul: ['항목', ...], table: { head: ['열'], rows: [['값']] } }],
//   faq: [{ q: '질문', a: '답' }],
//   links: [{ href: '/insurance/...', label: '관련 가이드 제목' }],
//   updated: '2026-12-11',
// }
// 문구는 비즈헬프가 직접 쓴다(다른 사이트 문장 복사 금지). 수치·기한은 공식 출처 기준, 변경될 수 있다는 안내 포함.
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const dir = dirname(fileURLToPath(import.meta.url));
export const formGuides = {};
for (const name of readdirSync(dir)) {
  if (!name.endsWith('.mjs') || name === 'index.mjs') continue;
  const mod = await import(pathToFileURL(join(dir, name)).href);
  formGuides[name.replace(/\.mjs$/, '')] = mod.default;
}
