// 공정위 통신판매사업자 CSV(시도별) → D1 적재용 SQL 묶음
// 사용: node scripts/build-biz-db.mjs <CSV 폴더> <출력 폴더>
// 원본: https://www.ftc.go.kr/www/dataOpen.do?key=3815 (매주 일요일 갱신)
//
// 개인정보 원칙(2026-11-09 ASL님 결정 "개인은 가려서 표시"):
//  - 개인사업자: 대표자는 가운데 글자를 가리고(김*진), 주소는 읍·면·동까지만 저장한다. 전화·이메일은 저장하지 않는다.
//  - 법인: 대표자·도로명 주소를 그대로 저장한다.
// 사업자번호 하나에 신고가 여럿이면 정상영업 > 최근 신고일 순으로 하나만 남긴다.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';


/** 따옴표를 지원하는 CSV 한 줄 파서 (줄 안의 쉼표·"" 처리) */
export function parseCsvLine(line) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out;
}

export const maskName = (s) => {
  const t = [...String(s || '').trim()];
  if (t.length <= 1) return t.join('');
  if (t.length === 2) return t[0] + '*';
  return t[0] + '*'.repeat(t.length - 2) + t[t.length - 1];
};

/** 개인 주소: 앞에서부터 숫자·* 가 나오기 전까지(시도 시군구 읍면동) */
export const coarseAddr = (s) => {
  const keep = [];
  for (const w of String(s || '').trim().split(/\s+/)) {
    if (/[\d*]/.test(w)) break;
    keep.push(w);
    if (/(동|읍|면|가|리)$/.test(w) && keep.length >= 3) break;
  }
  return keep.join(' ');
};

export const normName = (s) => String(s || '')
  .replace(/주식회사|유한회사|유한책임회사|합자회사|합명회사|\(주\)|\(유\)|㈜|\s+/g, '')
  .toLowerCase();

const isBno = (s) => /^\d{3}-?\d{2}-?\d{5}$/.test(s);
const RANK = { 정상영업: 3, 휴업처리: 2 };
const esc = (v) => (v == null || v === '' ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const [srcDir, outDir] = process.argv.slice(2);
  if (!srcDir || !outDir) { console.error('사용: node scripts/build-biz-db.mjs <CSV 폴더> <출력 폴더>'); process.exit(1); }
  fs.mkdirSync(outDir, { recursive: true });
  const best = new Map(); // bno -> row
  let total = 0, skipped = 0;
  for (const f of fs.readdirSync(srcDir).filter((x) => x.endsWith('.csv')).sort()) {
    const rl = readline.createInterface({ input: fs.createReadStream(path.join(srcDir, f), 'utf8'), crlfDelay: Infinity });
    let head = true;
    for await (const line of rl) {
      if (head) { head = false; continue; }
      const c = parseCsvLine(line);
      // 0 통신판매번호 1 신고기관명 2 상호 3 사업자등록번호 4 법인여부 5 대표자명 6 전화 7 이메일 8 신고일자
      // 9 소재지(지번) 10 소재지(도로명) 11 업소상태 12 신고기관연락처 13 판매방식 14 취급품목 15 도메인 16 호스트
      if (c.length < 15 || !isBno(c[3]) || !/^\d{8}$/.test(c[8])) { skipped++; continue; }
      total++;
      const bno = c[3].replace(/-/g, '');
      const corp = c[4] === '법인' ? 1 : 0;
      const nz = (v) => (v && v !== 'null' ? v.replace(/\^/g, ',').trim() : ''); // 원본은 주소 속 쉼표를 ^ 로 적는다
      const row = {
        bno, corp,
        name: nz(c[2]),
        ceo: corp ? nz(c[5]) : maskName(nz(c[5])),
        addr: corp ? nz(c[10]) || nz(c[9]) : coarseAddr(nz(c[9]) || nz(c[10])),
        office: nz(c[1]),
        reported: c[8],
        state: nz(c[11]),
        sale: nz(c[13]),
        items: nz(c[14]),
      };
      const prev = best.get(bno);
      const score = (r) => (RANK[r.state] || 1) * 1e8 + Number(r.reported);
      if (!prev || score(row) > score(prev)) best.set(bno, row);
    }
    console.log(`${f}: 누적 ${total}행, 사업자 ${best.size}곳`);
  }

  const schema = `DROP TABLE IF EXISTS biz;
CREATE TABLE biz (
  bno TEXT PRIMARY KEY, corp INTEGER NOT NULL, name TEXT, nname TEXT, ceo TEXT, addr TEXT, office TEXT,
  reported TEXT, state TEXT, sale TEXT, items TEXT, src TEXT NOT NULL
);
CREATE INDEX biz_nname ON biz(nname);
CREATE INDEX biz_ceo ON biz(ceo) WHERE corp = 1;
`;
  fs.writeFileSync(path.join(outDir, '000-schema.sql'), schema);
  // D1 문장 길이 한도(100KB) 때문에 100행씩 INSERT, 파일은 약 8MB 단위(원격 업로드 실패 방지)
  const rows = [...best.values()];
  let part = 1, buf = [], size = 0, stmt = [];
  const flushStmt = () => {
    if (!stmt.length) return;
    const s = `INSERT OR REPLACE INTO biz VALUES ${stmt.join(',')};\n`;
    buf.push(s); size += s.length; stmt = [];
  };
  const flushFile = () => {
    flushStmt();
    if (!buf.length) return;
    fs.writeFileSync(path.join(outDir, `${String(part++).padStart(3, '0')}-data.sql`), buf.join(''));
    buf = []; size = 0;
  };
  for (const r of rows) {
    stmt.push(`(${[esc(r.bno), r.corp, esc(r.name), esc(normName(r.name)), esc(r.ceo), esc(r.addr), esc(r.office), esc(r.reported), esc(r.state), esc(r.sale), esc(r.items), "'ftc'"].join(',')})`);
    if (stmt.length >= 100) flushStmt();
    if (size > 8e6) flushFile();
  }
  flushFile();
  console.log(`완료: 원본 ${total}행(건너뜀 ${skipped}) → 사업자 ${rows.length}곳, SQL ${part - 1}개 파일 → ${outDir}`);
}
