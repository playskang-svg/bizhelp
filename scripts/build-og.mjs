// 글마다 SNS 공유용 OG 카드(1200×630)를 만든다 → assets/og/<slug>-<hash>.png + data/og.json
// 렌더러는 snsogg 스킬(C:\Window_DEV\.claude\skills\snsogg)이라 로컬에서만 돈다. 결과 PNG는 커밋해서 CI 빌드가 그대로 쓴다.
//   node scripts/build-og.mjs
import { mkdir, writeFile, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { articles } from '../data/articles.mjs';
import { sns } from '../data/sns.mjs';

const SKILL = 'C:/Window_DEV/.claude/skills/snsogg/render.mjs';
const { renderCard } = await import(pathToFileURL(SKILL).href);


const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'assets', 'og');
await mkdir(outDir, { recursive: true });

const THEME = { brand: '#ffffff', accent: '#f0a37f', cta: 'linear-gradient(135deg, #b5461e, #e07a3f)', sub: '#e7ddd4' };
const cardOf = Object.fromEntries(sns.map((s) => [s.slug, s.card]));
const manifest = {};

for (const a of articles) {
  const card = {
    layout: 'article',
    badge: a.categoryLabel,
    title: a.title,
    hook: cardOf[a.slug] || a.summary,
    footerText: 'bizhelp.kr · 사장님 실무 가이드',
    cta: '자세히 보기 →',
    theme: THEME,
    // 구글 폰트 서브셋은 가끔 굵기가 섞여 그려져 로컬 TTF로 고정
    fontFiles: { 400: 'C:/Windows/Fonts/malgun.ttf', 700: 'C:/Windows/Fonts/malgunbd.ttf' },
  };
  const hash = createHash('sha1').update(JSON.stringify(card)).digest('hex').slice(0, 10);
  const file = `${a.slug}-${hash}.png`;
  if (!existsSync(path.join(outDir, file))) {
    await writeFile(path.join(outDir, file), await renderCard(card));
    console.log('생성:', file);
  }
  manifest[a.slug] = `/assets/og/${file}`;
}

const keep = new Set(Object.values(manifest).map((p) => path.basename(p)));
for (const f of await readdir(outDir)) if (!keep.has(f)) await rm(path.join(outDir, f));

await writeFile(path.join(root, 'data', 'og.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`OG 카드 ${Object.keys(manifest).length}장 → assets/og/`);
