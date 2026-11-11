// 근로복지공단 고용·산재보험 가입 현황 CSV(연 1회 갱신) → D1 `ins` 테이블 적재용 SQL 묶음
// 원본: https://www.data.go.kr/data/15002150/fileData.do (zip 안에 CSV 여러 개, UTF-8 또는 CP949가 섞여 있음)
// 사용: node scripts/build-ins-db.mjs <CSV 폴더> <출력 폴더>
// 그다음: 000-schema.sql 부터 차례로  npx wrangler d1 execute bizhelp-biz --remote --yes --file <출력폴더>/NNN-ins.sql
//
// 개인정보: 개인사업자(사업자번호 가운데 두 자리가 81~88이 아닌 곳)는 주소를 시군구·읍면동까지만 저장한다 (build-biz-db 와 같은 원칙).
// 사업자번호 하나에 사업장이 여럿이면 하나로 합친다: 대표 사업장(계속 중, 근로자 많은 곳)의 이름·주소·업종,
// 계속 중인 사업장의 상시근로자 합계, 가장 이른 성립일, 사업장 수.
import fs from 'node:fs';
import path from 'node:path';
import { parseCsvLine, coarseAddr } from './build-biz-db.mjs';

export const isCorpBno = (bno) => { const m = Number(bno.slice(3, 5)); return m >= 81 && m <= 88; };
const ACTIVE = /^(계속|일괄계속|계속\(일괄전환\))$/;
const esc = (v) => (v == null || v === '' ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const decode = (buf) => (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf
  ? new TextDecoder('utf-8').decode(buf.subarray(3))
  : new TextDecoder('euc-kr').decode(buf));

/** CSV 한 줄(열 배열) → 사업장 1건, 쓸 수 없으면 null */
export function siteFromCols(c) {
  // 0 연번 1 보험구분 2 사업장명 3 우편번호 4 주소 5 업종코드 6 업종명 7 산재 성립일 8 고용 성립일
  // 9 산재 상시근로자 10 고용 상시근로자 11 산재 사업구분 12 고용 사업구분 13 사업자등록번호 14 사업장관리번호 15 업종코드(11차) 16 업종명(11차)
  if (c.length < 17) return null;
  const bno = c[13].replace(/\D/g, '');
  if (bno.length !== 10) return null;
  const dates = [c[7], c[8]].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).map((d) => d.replace(/-/g, ''));
  return {
    bno,
    name: c[2].trim(),
    addr: c[4].replace(/\s+/g, ' ').trim(),
    ind: (c[16] || c[6]).trim(),
    est: dates.sort()[0] || '',
    workers: Math.max(Number(c[9]) || 0, Number(c[10]) || 0),
    active: ACTIVE.test(c[11]) || ACTIVE.test(c[12]),
  };
}

/** 같은 사업자번호의 사업장들을 하나로 */
export function mergeSites(prev, s) {
  if (!prev) return { ...s, total: s.active ? s.workers : 0, sites: 1 };
  const better = (s.active && !prev.active) || (s.active === prev.active && s.workers > prev.workers);
  const base = better ? { ...s } : { ...prev };
  base.total = prev.total + (s.active ? s.workers : 0);
  base.sites = prev.sites + 1;
  base.est = [prev.est, s.est].filter(Boolean).sort()[0] || '';
  base.active = prev.active || s.active;
  return base;
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const [srcDir, outDir] = process.argv.slice(2);
  if (!srcDir || !outDir) { console.error('사용: node scripts/build-ins-db.mjs <CSV 폴더> <출력 폴더>'); process.exit(1); }
  fs.mkdirSync(outDir, { recursive: true });
  const best = new Map();
  let total = 0, skipped = 0;
  for (const f of fs.readdirSync(srcDir).filter((x) => x.toLowerCase().endsWith('.csv')).sort()) {
    const lines = decode(fs.readFileSync(path.join(srcDir, f))).split(/\r?\n/);
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i]) continue;
      const s = siteFromCols(parseCsvLine(lines[i]));
      if (!s) { skipped++; continue; }
      total++;
      best.set(s.bno, mergeSites(best.get(s.bno), s));
    }
    console.log(`${f}: 누적 ${total}행, 사업자 ${best.size}곳`);
  }

  fs.writeFileSync(path.join(outDir, '000-schema.sql'), `DROP TABLE IF EXISTS ins;
CREATE TABLE ins (
  bno TEXT PRIMARY KEY, corp INTEGER NOT NULL, name TEXT, addr TEXT, ind TEXT,
  est TEXT, workers INTEGER, sites INTEGER, active INTEGER NOT NULL
);
`);
  // D1 문장 길이 한도(100KB) 때문에 100행씩 INSERT, 파일은 약 8MB 단위
  let part = 1, buf = [], size = 0, stmt = [];
  const flushStmt = () => { if (!stmt.length) return; const s = `INSERT OR REPLACE INTO ins VALUES ${stmt.join(',')};\n`; buf.push(s); size += s.length; stmt = []; };
  const flushFile = () => { flushStmt(); if (!buf.length) return; fs.writeFileSync(path.join(outDir, `${String(part++).padStart(3, '0')}-ins.sql`), buf.join('')); buf = []; size = 0; };
  for (const r of best.values()) {
    const corp = isCorpBno(r.bno) ? 1 : 0;
    stmt.push(`(${[esc(r.bno), corp, esc(r.name), esc(corp ? r.addr : coarseAddr(r.addr)), esc(r.ind), esc(r.est), r.total, r.sites, r.active ? 1 : 0].join(',')})`);
    if (stmt.length >= 100) flushStmt();
    if (size > 8e6) flushFile();
  }
  flushFile();
  console.log(`완료: 원본 ${total}행(건너뜀 ${skipped}) → 사업자 ${best.size}곳, SQL ${part - 1}개 파일 → ${outDir}`);
}
