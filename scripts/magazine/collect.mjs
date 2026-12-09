#!/usr/bin/env node
// 비즈헬프 매거진 이슈 수집기(node 판). 로직은 src/research/collect-core.mjs 와 같다(워커 /research·cron 과 공용).
// 결과: data/magazine/topics.json(장부), data/magazine/candidates/YYYY-MM-DD.json·.md. 사이트 화면은 건드리지 않는다.
//   node scripts/magazine/collect.mjs                     # 인터넷에서 모은다
//   node scripts/magazine/collect.mjs --cache <폴더>       # 미리 받아 둔 응답(파일명=URL sha1 앞 16자)으로 돌린다
//   node scripts/magazine/collect.mjs --save-cache <폴더>  # 받은 응답을 저장도 한다
//   네이버 뉴스: 환경변수 NAVER_CLIENT_ID / NAVER_CLIENT_SECRET
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { collect, updateLedger, sourceUrls, kstDay } from '../../src/research/collect-core.mjs';

export { sourceUrls };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'data/magazine');
const args = process.argv.slice(2);
const argOf = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const CACHE = argOf('--cache');
const SAVE = argOf('--save-cache');
export const cacheKey = (url) => crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);

async function get(url, init) {
  if (CACHE) { const f = path.join(CACHE, `${cacheKey(url)}.txt`); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; }
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(url, { ...init, signal: ctrl.signal });
    const body = r.ok ? await r.text() : '';
    if (SAVE && body) { fs.mkdirSync(SAVE, { recursive: true }); fs.writeFileSync(path.join(SAVE, `${cacheKey(url)}.txt`), body); }
    return body;
  } catch { return ''; } finally { clearTimeout(t); }
}

async function main() {
  const { items, stat } = await collect(get, CACHE ? {} : process.env);
  if (!items.length) { console.error('모은 기사가 없습니다(인터넷 연결 또는 캐시 폴더 확인).'); process.exit(1); }
  const f = path.join(OUT, 'topics.json');
  let ledger = { updated: null, topics: [] };
  try { ledger = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* 첫 실행 */ }
  const r = updateLedger(items, ledger.topics);
  ledger.updated = r.stamp;
  const top = r.candidates.filter((o) => o.kind !== '이미 발행').slice(0, 15);
  const day = kstDay();
  fs.mkdirSync(path.join(OUT, 'candidates'), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(ledger, null, 1));
  fs.writeFileSync(path.join(OUT, 'candidates', `${day}.json`), JSON.stringify({ collectedAt: r.stamp, stat, total: items.length, candidates: top }, null, 1));
  const md = [`# 비즈헬프 매거진 키워드 후보 (${r.stamp} KST)`, '', `수집: ${Object.entries(stat).map(([k, v]) => `${k} ${v}건`).join(', ')} / 묶음 ${r.clusters}개`, '',
    '| 순위 | 구분 | 키워드 | 점수 | 출처 수 | 기존 글 |', '|---|---|---|---|---|---|',
    ...top.map((o, i) => `| ${i + 1} | ${o.kind} | ${o.keywords.join(' · ')} | ${o.last.score} | ${o.last.sources} | ${o.existing ? `[${o.existing.title}](https://bizhelp.kr${o.existing.url})` : ''} |`),
    '', '## 신호 (제목만, 본문 복제 없음)', '',
    ...top.flatMap((o, i) => [`**${i + 1}. ${o.keywords.join(' · ')}**`, ...o.signals.slice(0, 5).map((s) => `- ${s.title} (${s.source || s.via})`), '']),
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'candidates', `${day}.md`), md);
  console.log(`수집 ${items.length}건 (${Object.entries(stat).map(([k, v]) => `${k} ${v}`).join(', ')}) → 묶음 ${r.clusters}개 → 후보 ${top.length}개 (장부 ${ledger.topics.length}개)`);
  top.slice(0, 12).forEach((o, i) => console.log(`${String(i + 1).padStart(2)}. [${o.kind}] ${o.keywords.join(' · ')}  (${o.last.score}점, 출처 ${o.last.sources}, ${o.last.vias.join('/')})`));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
