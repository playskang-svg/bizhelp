// 파일 변환 도구 화면 동작 (/convert/*). 파일은 서버로 보내지 않고 브라우저 안에서만 처리한다.
// pdf-lib·heic2any 는 필요한 순간에만 /js/vendor/ 에서 불러온다.
(function () {
  'use strict';
  const C = window.BHConvert;
  const tool = document.querySelector('[data-cv-tool]');
  if (!tool || !C) return;
  const $ = (s) => tool.querySelector(s);
  const $$ = (s) => Array.from(tool.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kind = tool.dataset.cvTool;
  const libs = (tool.dataset.libs || '').split(',').filter(Boolean);
  const msg = (t, err) => { const m = $('[data-cv-msg]'); m.textContent = t; m.classList.toggle('err', !!err); };
  const opt = (k) => { const el = $(`[data-o="${k}"]`); return el ? el.value : ''; };

  const loaded = {};
  const load = (src) => loaded[src] || (loaded[src] = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => no(new Error('도구를 불러오지 못했습니다. 새로고침해 주세요.'));
    document.head.appendChild(s);
  }));
  const lib = (name) => load(libs.find((l) => l.includes(name)));

  const save = (blob, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const saveMany = (outs, zipName) => {
    if (outs.length === 1) return save(outs[0].blob, outs[0].name);
    return Promise.all(outs.map(async (o) => ({ name: o.name, bytes: new Uint8Array(await o.blob.arrayBuffer()) })))
      .then((files) => save(new Blob([C.zipStore(files)], { type: 'application/zip' }), zipName));
  };

  // ---------- 이미지 읽기 (HEIC 는 JPG 로 먼저 바꾼다) ----------
  const isHeic = (f) => /\.(heic|heif)$/i.test(f.name) || /hei[cf]/i.test(f.type);
  async function readImage(file) {
    let blob = file;
    if (isHeic(file)) {
      await lib('heic2any');
      const out = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.95 });
      blob = Array.isArray(out) ? out[0] : out;
    }
    try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (e) {
      // 일부 브라우저는 createImageBitmap 옵션을 모른다
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
      } catch (e2) { throw new Error(`${file.name}: 열 수 없는 이미지입니다.`); } finally { URL.revokeObjectURL(url); }
    }
  }
  function draw(bmp, maxW, bg) {
    const w0 = bmp.width, h0 = bmp.height;
    const s = maxW && w0 > maxW ? maxW / w0 : 1;
    const c = document.createElement('canvas');
    c.width = Math.round(w0 * s); c.height = Math.round(h0 * s);
    const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  }
  const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('이 브라우저는 이 형식으로 저장하지 못합니다.'))), type, q));
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  // 사진 → PDF 쪽 (A4 = 595.28 × 841.89pt)
  async function addImagePage(pdf, file, { page, margin, q, caption }) {
    const bmp = await readImage(file);
    const c = draw(bmp, 2400, '#fff');
    const jpg = await pdf.embedJpg(new Uint8Array(await (await toBlob(c, 'image/jpeg', q)).arrayBuffer()));
    const [pw, ph] = page === 'fit' ? [c.width * 0.75 + margin * 2, c.height * 0.75 + margin * 2] : page === 'a4l' ? [841.89, 595.28] : [595.28, 841.89];
    const p = pdf.addPage([pw, ph]);
    const capH = caption ? 40 : 0;
    const box = C.fitBox(c.width, c.height, pw, ph - capH, margin);
    p.drawImage(jpg, { x: box.x, y: box.y + capH, width: box.w, height: box.h });
    if (caption) caption(p, pw);
  }

  // ---------- 파일 목록 (영수증 정리기 제외) ----------
  let files = [];
  const list = $('[data-cv-list]');
  const go = $('[data-cv-go]');
  function render() {
    if (!list) return;
    list.innerHTML = files.map((f, i) => `<li><span class="n">${i + 1}</span><span class="f">${esc(f.name)}</span><span class="s">${C.fmtSize(f.size)}${f.out ? ` → <b>${C.fmtSize(f.out)}</b>` : ''}</span>
      <button type="button" data-mv="${i},-1" aria-label="위로">↑</button><button type="button" data-mv="${i},1" aria-label="아래로">↓</button><button type="button" data-rm="${i}" aria-label="빼기">✕</button></li>`).join('');
    const need = kind === 'pdf-merge' ? 2 : 1;
    go.disabled = files.length < need;
    if (kind === 'pdf-merge' && files.length === 1) msg('합칠 PDF를 하나 더 넣어 주세요.');
  }
  list && list.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.rm) files.splice(Number(b.dataset.rm), 1);
    if (b.dataset.mv) {
      const [i, d] = b.dataset.mv.split(',').map(Number);
      const j = i + d;
      if (j >= 0 && j < files.length) [files[i], files[j]] = [files[j], files[i]];
    }
    render();
  });

  function accept(list2) {
    const arr = Array.from(list2 || []);
    if (!arr.length) return;
    const pdfOnly = kind.startsWith('pdf');
    const ok = arr.filter((f) => (pdfOnly ? /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) : /^image\//.test(f.type) || isHeic(f)));
    if (ok.length < arr.length) msg(`${arr.length - ok.length}개는 ${pdfOnly ? 'PDF' : '이미지'}가 아니라 뺐습니다.`, true); else msg('');
    if (kind === 'receipts') return addReceipts(ok);
    files = tool.querySelector('[data-cv-input]').multiple ? files.concat(ok) : ok.slice(0, 1);
    render();
    if (kind === 'pdf-split' && files[0]) countPages();
  }
  const drop = $('[data-cv-drop]');
  $('[data-cv-input]').addEventListener('change', (e) => { accept(e.target.files); e.target.value = ''; });
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('on'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('on'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('on'); accept(e.dataTransfer.files); });
  const reset = $('[data-cv-reset]');
  reset && reset.addEventListener('click', () => { files = []; msg(''); const pg = $('[data-cv-pages]'); if (pg) pg.textContent = ''; render(); });

  let pageCount = 0;
  async function countPages() {
    try {
      await lib('pdf-lib');
      const doc = await PDFLib.PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
      pageCount = doc.getPageCount();
      $('[data-cv-pages]').textContent = `모두 ${pageCount}쪽입니다.`;
    } catch (e) { msg('PDF를 읽지 못했습니다. 암호가 걸렸거나 손상된 파일일 수 있습니다.', true); }
  }

  // ---------- 실행 ----------
  const RUN = {
    async 'image-to-pdf'() {
      await lib('pdf-lib');
      const pdf = await PDFLib.PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        msg(`${i + 1} / ${files.length}장 넣는 중…`);
        await addImagePage(pdf, files[i], { page: opt('page'), margin: Number(opt('margin')), q: Number(opt('q')) });
      }
      save(new Blob([await pdf.save()], { type: 'application/pdf' }), files.length === 1 ? `${C.baseName(files[0].name)}.pdf` : '이미지묶음.pdf');
      return `${files.length}장을 PDF로 만들었습니다.`;
    },
    async 'pdf-merge'() {
      await lib('pdf-lib');
      const out = await PDFLib.PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        msg(`${i + 1} / ${files.length}번째 파일 합치는 중…`);
        let src;
        try { src = await PDFLib.PDFDocument.load(await files[i].arrayBuffer(), { ignoreEncryption: true }); } catch (e) { throw new Error(`${files[i].name}: 읽을 수 없는 PDF입니다(암호·손상).`); }
        (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
      }
      save(new Blob([await out.save()], { type: 'application/pdf' }), '합친문서.pdf');
      return `${files.length}개 파일, ${out.getPageCount()}쪽을 합쳤습니다.`;
    },
    async 'pdf-split'() {
      await lib('pdf-lib');
      const src = await PDFLib.PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
      const n = src.getPageCount();
      const idx = opt('range').trim() ? C.parseRanges(opt('range'), n) : src.getPageIndices();
      const base = C.baseName(files[0].name);
      if (opt('mode') === 'each') {
        const outs = [];
        for (const i of idx) {
          const d = await PDFLib.PDFDocument.create();
          d.addPage((await d.copyPages(src, [i]))[0]);
          outs.push({ name: `${base}_${i + 1}쪽.pdf`, blob: new Blob([await d.save()], { type: 'application/pdf' }) });
        }
        await saveMany(outs, `${base}_쪽별.zip`);
      } else {
        const d = await PDFLib.PDFDocument.create();
        (await d.copyPages(src, idx)).forEach((p) => d.addPage(p));
        save(new Blob([await d.save()], { type: 'application/pdf' }), `${base}_뽑음.pdf`);
      }
      return `${idx.length}쪽을 뽑았습니다.`;
    },
    async 'image-format'() {
      const to = opt('to');
      const outs = [];
      for (let i = 0; i < files.length; i++) {
        msg(`${i + 1} / ${files.length}장 바꾸는 중…`);
        const c = draw(await readImage(files[i]), 0, to === 'image/jpeg' ? '#fff' : '');
        const blob = await toBlob(c, to, Number(opt('q')));
        files[i].out = blob.size;
        outs.push({ name: `${C.baseName(files[i].name)}.${EXT[to]}`, blob });
      }
      render();
      await saveMany(outs, '변환한이미지.zip');
      return `${outs.length}장을 ${EXT[to].toUpperCase()}로 바꿨습니다.`;
    },
    async 'image-compress'() {
      const to = opt('to');
      const maxW = Number(opt('w'));
      const target = Number(opt('kb')) * 1024;
      const outs = [];
      for (let i = 0; i < files.length; i++) {
        msg(`${i + 1} / ${files.length}장 줄이는 중…`);
        const c = draw(await readImage(files[i]), maxW, '#fff');
        let blob = await toBlob(c, to, 0.9);
        if (target) {
          // 화질을 반씩 좁혀 목표 용량 안에서 가장 높은 화질을 찾는다
          let lo = 0.3, hi = 0.9, best = null;
          for (let k = 0; k < 6 && blob.size > target; k++) {
            const q = (lo + hi) / 2;
            const b = await toBlob(c, to, q);
            if (b.size <= target) { best = b; lo = q; } else hi = q;
          }
          if (blob.size > target) blob = best || (await toBlob(c, to, 0.3));
        }
        files[i].out = blob.size;
        outs.push({ name: `${C.baseName(files[i].name)}_작게.${EXT[to]}`, blob });
      }
      render();
      await saveMany(outs, '줄인이미지.zip');
      const over = target ? outs.filter((o) => o.blob.size > target).length : 0;
      return over ? `${outs.length}장을 줄였습니다. ${over}장은 목표 용량을 넘었으니 가로 크기를 줄여 다시 해 보세요.` : `${outs.length}장을 줄였습니다.`;
    },
  };
  go && go.addEventListener('click', async () => {
    go.disabled = true;
    try { msg(await RUN[kind]()); } catch (e) { msg(e.message || '변환하지 못했습니다.', true); } finally { go.disabled = false; }
  });
  if (kind !== 'receipts') { render(); return; }

  // ---------- 영수증 정리기 ----------
  const KEY = 'bh-receipts-v1';
  const PROOFS = ['카드', '현금영수증', '세금계산서', '계산서', '간이영수증'];
  const ACCOUNTS = ['복리후생비(식대)', '접대비', '소모품비', '여비교통비', '차량유지비', '통신비', '지급수수료', '도서인쇄비', '경조사비', '기타'];
  let rows = [];
  try { rows = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { rows = []; }
  const photos = new Map(); // 줄 id → File (저장하지 않음)
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) { /* 저장 불가 브라우저 */ } };
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const newRow = () => ({ id: Math.random().toString(36).slice(2, 9), date: today(), shop: '', amount: '', proof: '카드', account: '복리후생비(식대)', memo: '' });
  const sel = (name, list2, v) => `<select data-f="${name}">${list2.map((x) => `<option${x === v ? ' selected' : ''}>${x}</option>`).join('')}</select>`;
  const body = $('[data-rc-body]');
  const won = (n) => (Number(n) || 0).toLocaleString('ko-KR');

  function renderRc() {
    body.innerHTML = rows.map((r) => {
      const warn = C.receiptWarning(r);
      const ph = photos.get(r.id);
      return `<tr data-id="${r.id}"${warn ? ' class="warn"' : ''}>
        <td>${ph ? `<img src="${ph.url}" alt="" />` : '<span class="nophoto">없음</span>'}</td>
        <td><input type="date" data-f="date" value="${esc(r.date)}" /></td>
        <td><input data-f="shop" value="${esc(r.shop)}" placeholder="가게 이름" /></td>
        <td><input data-f="amount" inputmode="numeric" value="${esc(r.amount)}" placeholder="0" /></td>
        <td>${sel('proof', PROOFS, r.proof)}</td>
        <td>${sel('account', ACCOUNTS, r.account)}</td>
        <td><input data-f="memo" value="${esc(r.memo)}" placeholder="${r.account === '접대비' ? '상대방·인원' : ''}" />${warn ? `<small>${warn}</small>` : ''}</td>
        <td><button type="button" data-del aria-label="줄 지우기">✕</button></td></tr>`;
    }).join('');
    $('[data-rc-empty]').hidden = rows.length > 0;
    renderSum();
  }
  function renderSum() {
    const total = rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
    const warnN = rows.filter((r) => C.receiptWarning(r)).length;
    const table = (title, pairs) => `<div><h3>${title}</h3><table>${pairs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${won(v)}원</td></tr>`).join('')}</table></div>`;
    $('[data-rc-sum]').innerHTML = rows.length ? `<p class="tot">모두 <b>${rows.length}건 · ${won(total)}원</b>${warnN ? ` · <span class="w">확인 필요 ${warnN}건</span>` : ''}</p>
      <div class="g">${table('계정과목별', C.summarize(rows, 'account'))}${table('증빙별', C.summarize(rows, 'proof'))}</div>` : '';
  }
  body.addEventListener('input', (e) => {
    const tr = e.target.closest('tr');
    const r = rows.find((x) => x.id === tr.dataset.id);
    const f = e.target.dataset.f;
    if (!r || !f) return;
    r[f] = f === 'amount' ? e.target.value.replace(/[^\d]/g, '') : e.target.value;
    if (f === 'amount' && e.target.value !== r.amount) e.target.value = r.amount;
    persist();
    if (f === 'proof' || f === 'account') renderRc(); else renderSum();
    const warn = C.receiptWarning(r);
    tr.classList.toggle('warn', !!warn);
  });
  body.addEventListener('change', (e) => { if (e.target.dataset.f === 'amount') renderRc(); });
  body.addEventListener('click', (e) => {
    if (!e.target.closest('[data-del]')) return;
    const id = e.target.closest('tr').dataset.id;
    rows = rows.filter((r) => r.id !== id);
    photos.delete(id);
    persist(); renderRc();
  });
  function addReceipts(list2) {
    for (const f of list2) {
      const r = newRow();
      r.memo = C.baseName(f.name).slice(0, 30);
      rows.push(r);
      photos.set(r.id, { file: f, url: isHeic(f) ? '' : URL.createObjectURL(f) });
    }
    persist(); renderRc();
    msg(`${list2.length}장을 넣었습니다. 줄마다 날짜·금액을 적어 주세요.`);
  }
  $('[data-rc-add]').addEventListener('click', () => { rows.push(newRow()); persist(); renderRc(); });
  $('[data-rc-clear]').addEventListener('click', () => {
    if (!rows.length || !confirm('적은 영수증을 모두 지울까요? 되돌릴 수 없습니다.')) return;
    rows = []; photos.clear(); persist(); renderRc(); msg('');
  });
  $('[data-rc-csv]').addEventListener('click', () => {
    if (!rows.length) return msg('먼저 영수증을 넣어 주세요.', true);
    const head = ['날짜', '가게·거래처', '금액', '증빙', '계정과목', '메모', '확인 필요'];
    const lines = [head].concat(rows.map((r) => [r.date, r.shop, r.amount, r.proof, r.account, r.memo, C.receiptWarning(r)]))
      .map((a) => a.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(','));
    save(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), `영수증정리_${today()}.csv`);
    msg('엑셀에서 열 수 있는 CSV 파일을 내려받았습니다.');
  });
  $('[data-rc-pdf]').addEventListener('click', async () => {
    const withPhoto = rows.filter((r) => photos.get(r.id));
    if (!withPhoto.length) return msg('사진이 있는 영수증이 없습니다. 사진은 저장되지 않으니 이번에 다시 넣어 주세요.', true);
    try {
      await lib('pdf-lib');
      const pdf = await PDFLib.PDFDocument.create();
      // 한글 글꼴을 넣으면 용량이 커져, 설명 줄은 숫자·영문만 쓰고 한글은 그림으로 그린다
      for (let i = 0; i < withPhoto.length; i++) {
        const r = withPhoto[i];
        msg(`${i + 1} / ${withPhoto.length}장 넣는 중…`);
        const label = document.createElement('canvas');
        label.width = 1600; label.height = 80;
        const g = label.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 1600, 80);
        g.fillStyle = '#111'; g.font = '600 34px "Pretendard Variable", "Malgun Gothic", sans-serif'; g.textBaseline = 'middle';
        g.fillText(`${i + 1}. ${r.date}  ${r.shop || '(가게 미입력)'}  ${won(r.amount)}원  ·  ${r.proof}  ·  ${r.account}`, 10, 40);
        const lab = await pdf.embedPng(new Uint8Array(await (await toBlob(label, 'image/png')).arrayBuffer()));
        await addImagePage(pdf, photos.get(r.id).file, {
          page: 'a4', margin: 28, q: 0.85,
          caption: (p, pw) => { const w = pw - 56; p.drawImage(lab, { x: 28, y: 12, width: w, height: (w * 80) / 1600 }); },
        });
      }
      save(new Blob([await pdf.save()], { type: 'application/pdf' }), `영수증묶음_${today()}.pdf`);
      msg(`영수증 ${withPhoto.length}장을 PDF로 묶었습니다.`);
    } catch (e) { msg(e.message || 'PDF를 만들지 못했습니다.', true); }
  });
  renderRc();
})();
