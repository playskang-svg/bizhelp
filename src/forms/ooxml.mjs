// 자료실 서식 파일(.docx/.xlsx)을 라이브러리 없이 만든다. Office Open XML = XML 몇 개를 zip 으로 묶은 것.
// zip 은 node:zlib(deflateRawSync, crc32)만 쓴다.
import zlib from 'node:zlib';

const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- zip ----------
export function zip(files) {
  const enc = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;
  // 고정 날짜(2026-01-01)로 빌드할 때마다 같은 파일이 나오게 한다
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const [name, content] of Object.entries(files)) {
    const nameBuf = Buffer.from(enc.encode(name));
    const raw = Buffer.from(typeof content === 'string' ? enc.encode(content) : content);
    const data = zlib.deflateRawSync(raw);
    const crc = zlib.crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 파일명
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  const n = Object.keys(files).length;
  end.writeUInt16LE(n, 8);
  end.writeUInt16LE(n, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// 테스트용: zip 을 풀어 {이름: 문자열} 로 돌려준다
export function unzip(buf) {
  const out = {};
  const endAt = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(endAt + 10);
  let p = buf.readUInt32LE(endAt + 16);
  for (let i = 0; i < count; i++) {
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extra = buf.readUInt16LE(p + 30);
    const comment = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = zlib.inflateRawSync(buf.subarray(start, start + size));
    if (zlib.crc32(raw) !== buf.readUInt32LE(p + 16)) throw new Error(`crc 불일치: ${name}`);
    out[name] = raw.toString('utf8');
    p += 46 + nameLen + extra + comment;
  }
  return out;
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const FONT = '맑은 고딕';

// ---------- docx ----------
// blocks: 서식 데이터의 블록 배열 (data/forms.mjs 형식). 공통 해석은 src/forms/render.mjs 의 normalize 가 한다.
const run = (text, { b, sz, color } = {}) =>
  `<w:r><w:rPr>${b ? '<w:b/>' : ''}${color ? `<w:color w:val="${color}"/>` : ''}${sz ? `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>` : ''}</w:rPr><w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>`;
const para = (text, { align, b, sz, before = 0, after = 120, color, ind } = {}) => {
  const lines = String(text).split('\n');
  const runs = lines.map((l, i) => (i ? '<w:r><w:br/></w:r>' : '') + run(l, { b, sz, color })).join('');
  return `<w:p><w:pPr><w:spacing w:before="${before}" w:after="${after}" w:line="320" w:lineRule="auto"/>${ind ? `<w:ind w:left="${ind}"/>` : ''}${align ? `<w:jc w:val="${align}"/>` : ''}</w:pPr>${runs}</w:p>`;
};
const cell = (text, w, { shade, b, align, span = 1 } = {}) =>
  `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${shade ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F3F5"/>' : ''}<w:vAlign w:val="center"/></w:tcPr>${para(text ?? '', { b, align, after: 0, sz: 20 })}</w:tc>`;
const table = (rows, widths, { headShade = true, firstColShade = false, minH = 420 } = {}) => {
  const border = '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="6" w:space="0" w:color="555555"/>`).join('') + '</w:tblBorders>';
  const grid = widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('');
  const trs = rows
    .map((r, ri) => `<w:tr><w:trPr><w:trHeight w:val="${minH}"/></w:trPr>${r.map((c, ci) => {
      // 칸 값이 { text, span } 이면 오른쪽 칸들을 합친다 (홀수 개 라벨의 마지막 줄)
      const span = c?.span || 1;
      const head = (headShade && ri === 0) || (firstColShade && ci % 2 === 0 && span === 1);
      return cell(c?.text ?? c, widths.slice(ci, ci + span).reduce((a, x) => a + x, 0), { shade: head, b: head, align: head ? 'center' : undefined, span });
    }).join('')}</w:tr>`)
    .join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:jc w:val="center"/>${border}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${trs}</w:tbl>${para('', { after: 120 })}`;
};
const FULL = 9638; // A4 본문 폭(여백 20mm) twip

function docxBody(doc) {
  const out = [para(doc.title, { align: 'center', b: true, sz: 36, after: 360 })];
  for (const b of doc.blocks) {
    switch (b.type) {
      case 'p': out.push(para(b.text)); break;
      case 'h': out.push(para(b.text, { b: true, sz: 22, before: 160, after: 80 })); break;
      case 'note': out.push(para(b.text, { sz: 18, color: '666666' })); break;
      case 'to': out.push(para(b.text, { b: true, sz: 24, before: 120, after: 240 })); break;
      case 'date': out.push(para(b.text, { align: 'center', before: 240, after: 240 })); break;
      case 'list':
        b.items.forEach((t, i) => out.push(para(`${b.ordered ? `${i + 1}. ` : '□ '}${t}`, { after: 80, ind: 120 })));
        break;
      case 'kv': {
        // 라벨|값 쌍을 한 줄에 2쌍씩 (b.wide 면 1쌍씩)
        const per = b.wide ? 1 : 2;
        const rows = [];
        for (let i = 0; i < b.items.length; i += per) {
          const r = [];
          if (per === 2 && !b.items[i + 1]) r.push(b.items[i][0], { text: b.items[i][1], span: 3 });
          else for (let j = 0; j < per; j++) { const it = b.items[i + j]; r.push(it[0], it[1]); }
          rows.push(r);
        }
        const widths = per === 1 ? [2200, FULL - 2200] : [1700, 3119, 1700, 3119];
        out.push(table(rows, widths, { headShade: false, firstColShade: true, minH: b.tall ? 900 : 440 }));
        break;
      }
      case 'grid': {
        const w = b.cols.map((c) => c.w);
        const sum = w.reduce((a, c) => a + c, 0);
        const widths = w.map((x) => Math.round((x / sum) * FULL));
        const rows = [b.cols.map((c) => c.name), ...b.rows];
        out.push(table(rows, widths, { minH: 440 }));
        break;
      }
      case 'sign':
        out.push(para('', { after: 120 }));
        for (const party of b.parties) {
          out.push(para(`[${party.role}]`, { b: true, after: 40 }));
          out.push(table(party.fields.map((f) => [f.label, f.sign ? '                                         (서명 또는 인)' : '']), [2200, FULL - 2200], { headShade: false, firstColShade: true, minH: 440 }));
        }
        break;
      default: throw new Error(`알 수 없는 블록: ${b.type}`);
    }
  }
  out.push(para(doc.footer, { sz: 16, color: '888888', before: 240, align: 'center' }));
  return out.join('');
}

export function docx(doc) {
  const document = `${XML}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${docxBody(doc)}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const styles = `${XML}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:eastAsia="${FONT}" w:cs="${FONT}"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-US" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
  return zip({
    '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'word/document.xml': document,
    'word/styles.xml': styles,
  });
}

// ---------- xlsx ----------
const colName = (i) => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
// 스타일 번호: 0 기본, 1 제목, 2 표 머리, 3 칸(테두리), 4 라벨(굵게), 5 숫자 칸, 6 합계 숫자, 7 안내(회색)
const XLSX_STYLES = `${XML}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0;-#,##0;"/></numFmts><fonts count="4"><font><sz val="10"/><name val="${FONT}"/></font><font><b/><sz val="16"/><name val="${FONT}"/></font><font><b/><sz val="10"/><name val="${FONT}"/></font><font><sz val="9"/><color rgb="FF777777"/><name val="${FONT}"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9EEF5"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF888888"/></left><right style="thin"><color rgb="FF888888"/></right><top style="thin"><color rgb="FF888888"/></top><bottom style="thin"><color rgb="FF888888"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/><xf numFmtId="164" fontId="2" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const xcell = (ref, v, s) => {
  if (v === '' || v == null) return `<c r="${ref}" s="${s}"/>`;
  if (typeof v === 'number') return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
  if (typeof v === 'string' && v.startsWith('=')) return `<c r="${ref}" s="${s}"><f>${xmlEsc(v.slice(1))}</f></c>`;
  return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
};

// sheet: { title, top: [[라벨, 값]], cols: [{name, w, num, calc}], rows: [[...]], total: [열 번호], notes: [문자열], footer }
export function xlsx(sheet) {
  const rows = [];
  const merges = [];
  let r = 1;
  const last = colName(sheet.cols.length - 1);
  rows.push(`<row r="${r}" ht="28" customHeight="1">${xcell(`A${r}`, sheet.title, 1)}</row>`);
  merges.push(`A${r}:${last}${r}`);
  r += 2;
  for (const [k, v] of sheet.top) {
    rows.push(`<row r="${r}">${xcell(`A${r}`, k, 4)}${xcell(`B${r}`, v ?? '', 3)}${sheet.cols.slice(2).map((_, i) => xcell(`${colName(i + 2)}${r}`, '', 3)).join('')}</row>`);
    if (sheet.cols.length > 2) merges.push(`B${r}:${last}${r}`);
    r++;
  }
  if (sheet.top.length) r++;
  const headRow = r;
  rows.push(`<row r="${r}" ht="22" customHeight="1">${sheet.cols.map((c, i) => xcell(`${colName(i)}${r}`, c.name, 2)).join('')}</row>`);
  r++;
  const first = r;
  for (const data of sheet.rows) {
    // 수식 안의 {r} 은 이 줄 번호, {r-3} 은 세 줄 위
    const rowRef = (f) => f.replace(/\{r([+-]\d+)?\}/g, (_, d) => r + Number(d || 0));
    rows.push(`<row r="${r}">${sheet.cols.map((c, i) => {
      const cellV = data[i];
      const v = typeof cellV === 'string' && cellV.startsWith('=') ? rowRef(cellV) : c.calc && cellV === '' ? `=${rowRef(c.calc)}` : cellV;
      return xcell(`${colName(i)}${r}`, v, c.num ? 5 : 3);
    }).join('')}</row>`);
    r++;
  }
  const lastData = r - 1;
  if (sheet.total.length) {
    rows.push(`<row r="${r}">${sheet.cols.map((c, i) => {
      const ref = `${colName(i)}${r}`;
      if (i === 0) return xcell(ref, '합계', 4);
      return sheet.total.includes(i) ? xcell(ref, `=SUM(${colName(i)}${first}:${colName(i)}${lastData})`, 6) : xcell(ref, '', 4);
    }).join('')}</row>`);
    r++;
  }
  r++;
  for (const n of [...sheet.notes, sheet.footer]) {
    rows.push(`<row r="${r}">${xcell(`A${r}`, n, 7)}</row>`);
    r++;
  }
  const cols = sheet.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w}" customWidth="1"/>`).join('');
  const ws = `${XML}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="${headRow}" topLeftCell="A${headRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${sheet.cols.length > 7 ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  const sheetName = xmlEsc(sheet.title.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '));
  return zip({
    '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${XML}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': ws,
    'xl/styles.xml': XLSX_STYLES,
  });
}
