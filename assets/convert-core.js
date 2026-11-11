// 파일 변환 도구의 순수 함수 (브라우저·node 테스트 공용). window.BHConvert 로 내보낸다.
(function (g) {
  'use strict';

  // "1-3, 5, 8-" → [0,1,2,4,7,8,...] (0부터 센 쪽 번호). 잘못된 입력이면 Error
  function parseRanges(str, total) {
    const out = [];
    const parts = String(str || '').split(/[,\s]+/).filter(Boolean);
    if (!parts.length) throw new Error('쪽 번호를 적어 주세요. 예) 1-3, 5');
    for (const p of parts) {
      const m = /^(\d*)\s*[-~]\s*(\d*)$/.exec(p) || /^(\d+)()$/.exec(p);
      if (!m) throw new Error(`"${p}" 는 쪽 번호로 읽을 수 없습니다.`);
      const single = !p.includes('-') && !p.includes('~');
      const a = m[1] ? Number(m[1]) : 1;
      const b = single ? a : m[2] ? Number(m[2]) : total;
      if (a < 1 || b > total || a > b) throw new Error(`"${p}" 는 1~${total}쪽 범위를 벗어났습니다.`);
      for (let i = a; i <= b; i++) out.push(i - 1);
    }
    return out;
  }

  // 압축하지 않는(stored) zip. 이미 압축된 PDF·JPG 를 묶기만 하므로 충분하다
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  // files: [{ name, bytes: Uint8Array }] → Uint8Array
  function zipStore(files) {
    const enc = new TextEncoder();
    const chunks = [];
    const central = [];
    let offset = 0;
    const used = new Set();
    for (const f of files) {
      let name = f.name;
      for (let i = 2; used.has(name); i++) name = f.name.replace(/(\.[^.]+)?$/, `(${i})$1`);
      used.add(name);
      const nb = enc.encode(name);
      const crc = crc32(f.bytes);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint32(14, crc, true); h.setUint32(18, f.bytes.length, true); h.setUint32(22, f.bytes.length, true); h.setUint16(26, nb.length, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, f.bytes.length, true); c.setUint32(24, f.bytes.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, offset, true);
      chunks.push(new Uint8Array(h.buffer), nb, f.bytes);
      central.push(new Uint8Array(c.buffer), nb);
      offset += 30 + nb.length + f.bytes.length;
    }
    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
    const all = [...chunks, ...central, new Uint8Array(e.buffer)];
    const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
    let p = 0;
    for (const a of all) { out.set(a, p); p += a.length; }
    return out;
  }

  // 그림을 페이지 안에 비율 유지로 맞춘다 → { x, y, w, h }
  function fitBox(iw, ih, pw, ph, margin) {
    const aw = pw - margin * 2, ah = ph - margin * 2;
    const s = Math.min(aw / iw, ah / ih);
    const w = iw * s, h = ih * s;
    return { x: (pw - w) / 2, y: (ph - h) / 2, w, h };
  }

  const fmtSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);
  const baseName = (name) => String(name).replace(/\.[^.]+$/, '');

  // 영수증: 간이영수증 3만 원 초과(경조사비 20만 원 초과)는 적격증빙이 아니라 경고
  function receiptWarning(r) {
    const amt = Number(r.amount) || 0;
    if (r.proof !== '간이영수증') return '';
    if (r.account === '경조사비') return amt > 200000 ? '경조사비 20만 원 초과: 청첩장 등 증빙과 함께 보관' : '';
    return amt > 30000 ? '3만 원 초과 간이영수증: 적격증빙(카드·현금영수증·세금계산서) 아님' : '';
  }
  function summarize(rows, key) {
    const m = new Map();
    for (const r of rows) m.set(r[key] || '미분류', (m.get(r[key] || '미분류') || 0) + (Number(r.amount) || 0));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }

  g.BHConvert = { parseRanges, crc32, zipStore, fitBox, fmtSize, baseName, receiptWarning, summarize };
})(typeof window !== 'undefined' ? window : globalThis);
