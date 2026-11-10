// DART 법인 목록(corpCode.xml) → D1 `dart` 표 적재용 SQL.
// 사용: node scripts/build-dart-db.mjs <CORPCODE.xml> <출력폴더>
// 그다음: npx wrangler d1 execute bizhelp-biz --remote --yes --file <출력폴더>/dart-N.sql
import fs from 'node:fs';
import path from 'node:path';
import { normName } from './build-biz-db.mjs';

const [src, outDir] = process.argv.slice(2);
if (!src || !outDir) { console.error('사용: node scripts/build-dart-db.mjs <CORPCODE.xml> <출력폴더>'); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });

const xml = fs.readFileSync(src, 'utf8');
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const rows = [];
for (const m of xml.matchAll(/<list>([\s\S]*?)<\/list>/g)) {
  const f = (t) => unesc((m[1].match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [, ''])[1]).trim();
  const name = f('corp_name');
  if (!name) continue;
  rows.push(`(${q(f('corp_code'))},${q(name)},${q(normName(name))},${f('stock_code') ? 1 : 0})`);
}

const parts = [['DROP TABLE IF EXISTS dart;', 'CREATE TABLE dart (corp_code TEXT PRIMARY KEY, name TEXT NOT NULL, nname TEXT NOT NULL, listed INTEGER NOT NULL DEFAULT 0);', 'CREATE INDEX dart_nname ON dart(nname);']];
for (let i = 0; i < rows.length; i += 100) parts.push([`INSERT OR REPLACE INTO dart (corp_code,name,nname,listed) VALUES ${rows.slice(i, i + 100).join(',')};`]);

// 약 8MB 단위 파일로 쪼갠다 (원격 업로드 한도)
let n = 0, buf = [], size = 0;
const flush = () => { if (buf.length) fs.writeFileSync(path.join(outDir, `dart-${String(++n).padStart(2, '0')}.sql`), buf.join('\n') + '\n'); buf = []; size = 0; };
for (const p of parts) { const s = p.join('\n'); if (size + s.length > 8_000_000) flush(); buf.push(s); size += s.length; }
flush();
console.log(`법인 ${rows.length}개 → SQL ${n}개 파일 (${outDir})`);
