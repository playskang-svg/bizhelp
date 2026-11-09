// 머니핀다 간편회계시스템 앱. 저장과 집계 모두 브라우저에서 한다. 서버로 보내는 것은 사업자번호 상태 조회뿐이다.
import { won, categorize, CATEGORIES, SIMPLE_RATES, RATES, vatSummary, vatPeriod, isDeductible, journal, trialBalance, statements, incomeTax, corpTax, calcPay, validBizNo, parseCsv, rowsToTxs, toCsv } from './calc.js';
import { createStore, idbAdapter } from './store.js';
import { encodeShare } from './share.js';

const root = document.getElementById('root');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => Number(String(v ?? '').replace(/[^\d-]/g, '')) || 0;
const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const thisYear = () => Number(today().slice(0, 4));
const EVIDENCE = { tax: '세금계산서', card: '카드', cash: '현금영수증', receipt: '간이영수증', none: '증빙 없음' };
const TAX_TYPE = { general: '일반과세자', simple: '간이과세자', corp: '법인사업자' };
const PAY_KIND = { regular: '정규직', daily: '일용직', biz: '사업소득 3.3%', other: '기타소득 8.8%' };

async function lookupStatus(bizNo) {
  const r = await fetch('/api/lookup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ biz_no: bizNo }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || '조회하지 못했습니다.');
  return d;
}

const store = createStore(idbAdapter(), lookupStatus);
const api = store.api;

let me = null;
let acts = {};

function toast(msg, bad = false) {
  const t = document.createElement('div');
  t.className = `toast${bad ? ' bad' : ''}`;
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 3500);
}

const guard = fn => async (...a) => {
  try { return await fn(...a); } catch (e) { toast(e.message || '오류가 났습니다.', true); }
};

function formData(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else o[el.name] = el.dataset.money !== undefined ? num(el.value) : el.value;
  }
  return o;
}

function field(label, name, value = '', attr = '') {
  return `<label>${label}<input name="${name}" value="${esc(value)}" ${attr}></label>`;
}
const money = (label, name, value = 0) => field(label, name, value ? won(value) : '', 'inputmode="numeric" data-money');
const select = (label, name, options, value) => `<label>${label}<select name="${name}">${Object.entries(options).map(([k, v]) => `<option value="${esc(k)}"${String(k) === String(value) ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;

function dialog(title, inner, onSubmit, submitLabel = '저장') {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog" class="dlg"><header><h2>${esc(title)}</h2><button type="button" class="x" aria-label="닫기" data-close>×</button></header><div class="dlg-body">${inner}</div><footer><button type="button" class="btn ghost" data-close>닫기</button>${onSubmit ? `<button class="btn" value="ok">${esc(submitLabel)}</button>` : ''}</footer></form>`;
  document.body.append(d);
  d.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => d.close()));
  d.addEventListener('close', () => d.remove());
  const form = d.querySelector('form');
  form.addEventListener('input', e => { if (e.target.dataset.money !== undefined) e.target.value = e.target.value ? won(num(e.target.value)) : ''; });
  form.addEventListener('submit', guard(async e => {
    e.preventDefault();
    if (!onSubmit) return d.close();
    const done = await onSubmit(formData(form), d);
    if (done !== false) d.close();
  }));
  d.showModal();
  return d;
}

function download(name, text, type = 'text/csv;charset=utf-8') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const copy = async (text, ok = '복사했습니다.') => {
  try { await navigator.clipboard.writeText(text); toast(ok); } catch { window.prompt('이 주소를 복사해 주세요.', text); }
};

const yearOptions = y => { const n = thisYear(); return [n + 1, n, n - 1, n - 2, n - 3, n - 4].filter(v => v <= n || v === y).map(v => `<option value="${v}"${v === y ? ' selected' : ''}>${v}년</option>`).join(''); };
const total = t => (Number(t.supply) || 0) + (Number(t.vat) || 0);

/* ---- 공통 틀 ---- */
const MENU = [
  ['dashboard', '한눈에 보기'], ['txs', '거래'], ['reports', '매출·매입'], ['accounts', '계좌'], ['ar', '받을 돈·줄 돈'], ['partners', '거래처'],
  ['invoices', '세금계산서'], ['vat', '부가세'], ['tax', '소득세·법인세'], ['payroll', '급여'], ['books', '복식부기·재무제표'], ['settings', '설정'],
];

function frame(view, title, body) {
  root.innerHTML = `<div class="shell"><aside><a class="logo" href="/"><span class="seal" aria-hidden="true">핀</span>머니핀다</a><p class="bizname">${esc(me.business.name || '상호 미입력')}</p>
<nav aria-label="메뉴">${MENU.map(([k, t]) => `<a href="#${k}"${k === view ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav><p class="local-note">간편회계시스템은 이 브라우저에만 저장됩니다.</p></aside>
<main class="content"><h1>${esc(title)}</h1>${body}</main></div>`;
}

document.addEventListener('click', guard(async e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const fn = acts[b.dataset.act];
  if (fn) await fn(b.dataset, b);
}));

const onChange = (sel, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener('change', guard(() => fn(el))));

/* ---- 대시보드 ---- */
async function dashboard() {
  const [txs, accounts] = await Promise.all([api('txs'), api('accounts')]);
  const t = today(), ym = t.slice(0, 7), y = Number(t.slice(0, 4));
  const biz = me.business;
  const sum = (list, k) => list.filter(x => x.kind === k).reduce((s, x) => s + (Number(x.supply) || 0), 0);
  const month = txs.filter(x => x.date.startsWith(ym));
  const year = txs.filter(x => x.date.startsWith(String(y)));
  const recv = txs.filter(x => x.kind === 'sale' && !x.settled).reduce((s, x) => s + total(x), 0);
  const pay = txs.filter(x => x.kind === 'purchase' && !x.settled).reduce((s, x) => s + total(x), 0);
  const balance = accountBalances(accounts, txs).reduce((s, a) => s + a.balance, 0);
  const half = t.slice(5, 7) <= '06' ? 1 : 2;
  const per = vatPeriod(y, half, biz.tax_type);
  const inPer = txs.filter(x => x.date >= per.from && x.date <= per.to);
  const yearSales = year.filter(x => x.kind === 'sale').reduce((s, x) => s + total(x), 0);
  const v = vatSummary(inPer, { taxType: biz.tax_type, simpleRate: biz.simple_rate, annualSales: biz.tax_type === 'simple' ? yearSales : null });
  const dday = Math.round((Date.parse(per.due) - Date.parse(t)) / 864e5);
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(y, Number(t.slice(5, 7)) - 1 - i, 1)).toISOString().slice(0, 7);
    const l = txs.filter(x => x.date.startsWith(d));
    months.push({ m: d, s: sum(l, 'sale'), p: sum(l, 'purchase') });
  }
  const max = Math.max(1, ...months.flatMap(m => [m.s, m.p]));
  const setup = [];
  const backupOld = me.hasData && (!me.lastBackup || (Date.parse(t) - Date.parse(me.lastBackup)) / 864e5 > 14);
  if (!biz.name || !biz.biz_no) setup.push('<a href="#settings">상호와 사업자번호, 과세 유형을 넣어 주세요.</a>');
  if (!accounts.length) setup.push('<a href="#accounts">통장을 등록해 잔액을 잡아 주세요.</a>');
  if (!txs.length) setup.push('<a href="#txs">거래를 넣거나 CSV를 올려 주세요.</a>');
  frame('dashboard', '한눈에 보기', `
${backupOld ? `<section class="panel todo"><h2>백업할 때가 됐습니다</h2><p>간편회계시스템은 이 브라우저에만 있어 저희도 복구할 수 없습니다. 마지막 백업: ${esc(me.lastBackup) || '없음'}. <a href="#settings">백업 파일 받기</a></p></section>` : ''}
${setup.length ? `<section class="panel todo"><h2>시작하려면</h2><ol>${setup.map(s => `<li>${s}</li>`).join('')}</ol></section>` : ''}
<div class="stats">
<div><dt>이번 달 매출</dt><dd>${won(sum(month, 'sale'))}원</dd></div><div><dt>이번 달 지출</dt><dd>${won(sum(month, 'purchase'))}원</dd></div>
<div><dt>이번 달 손익</dt><dd class="${sum(month, 'sale') - sum(month, 'purchase') < 0 ? 'neg' : ''}">${won(sum(month, 'sale') - sum(month, 'purchase'))}원</dd></div><div><dt>계좌 잔액</dt><dd>${won(balance)}원</dd></div>
<div><dt>받을 돈</dt><dd>${won(recv)}원</dd></div><div><dt>줄 돈</dt><dd>${won(pay)}원</dd></div></div>
<section class="panel"><h2>${esc(per.label)} 부가세</h2><p class="big">${v.exempt ? '납부 면제 예상' : v.payable < 0 ? `환급 ${won(-v.payable)}원 예상` : `${won(v.payable)}원 예상`}</p><p>신고·납부 기한 ${esc(per.due)}${dday >= 0 ? ` (${dday}일 남음)` : ''}. 기한이 주말이나 공휴일이면 다음 영업일까지입니다. <a href="#vat">자세히 보기</a></p></section>
<section class="panel"><h2>최근 6개월</h2><div class="chart" role="img" aria-label="최근 6개월 매출과 지출 막대그래프">${months.map(m => `<div class="col"><div class="pair"><i class="s" style="height:${Math.round(m.s / max * 100)}%" title="매출 ${won(m.s)}원"></i><i class="p" style="height:${Math.round(m.p / max * 100)}%" title="지출 ${won(m.p)}원"></i></div><span>${Number(m.m.slice(5))}월</span></div>`).join('')}</div><p class="legend"><i class="s"></i>매출 <i class="p"></i>지출</p></section>`);
}

function accountBalances(accounts, txs) {
  return accounts.map(a => ({ ...a, balance: Number(a.opening) + txs.filter(t => t.account_id === a.id && t.settled).reduce((s, t) => s + (t.kind === 'sale' ? total(t) : -total(t)), 0) }));
}

/* ---- 거래 ---- */
const txState = { from: `${thisYear()}-01-01`, to: `${thisYear()}-12-31`, kind: '', q: '' };

function txDialog(t, accounts, reload) {
  const v = t || { date: today(), kind: 'purchase', evidence: 'card', settled: 1 };
  const d = dialog(t ? '거래 고치기' : '거래 넣기', `<div class="grid2">
${field('날짜', 'date', v.date, 'type="date" required')}${select('종류', 'kind', { sale: '매출', purchase: '지출·매입' }, v.kind)}
${field('거래처', 'partner_name', v.partner_name, 'maxlength="100"')}${field('적요', 'memo', v.memo, 'maxlength="200"')}
${money('공급가액', 'supply', v.supply)}${money('세액', 'vat', v.vat)}
${select('증빙', 'evidence', EVIDENCE, v.evidence)}${select('계정과목', 'category', { '': '자동 분류', 매출: '매출', ...Object.fromEntries(CATEGORIES.map(c => [c, c])) }, v.category || '')}
${select('계좌', 'account_id', { '': '연결 안 함', ...Object.fromEntries(accounts.map(a => [a.id, a.name])) }, v.account_id || '')}
<label class="check"><input type="checkbox" name="settled"${v.settled ? ' checked' : ''}> <span>입금·출금 끝남 (해제하면 받을 돈·줄 돈)</span></label></div>
<p class="fine">합계만 아시면 합계 칸에 넣어 나누세요: <input class="mini" data-gross inputmode="numeric" placeholder="합계 금액" aria-label="합계 금액"></p>`, async b => {
    if (!b.category) b.category = categorize(`${b.partner_name} ${b.memo}`, b.kind);
    if (b.kind === 'sale') b.category = '매출';
    if (t) await api(`txs/${t.id}`, 'PUT', b); else await api('txs', 'POST', b);
    toast('저장했습니다.');
    reload();
  });
  d.querySelector('[data-gross]').addEventListener('input', e => {
    const g = num(e.target.value);
    e.target.value = g ? won(g) : '';
    const sup = Math.round(g / 1.1);
    d.querySelector('[name=supply]').value = won(sup);
    d.querySelector('[name=vat]').value = won(g - sup);
  });
}

async function readCsvFile(file) {
  const buf = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('euc-kr').decode(buf); }
}

function importDialog(accounts, reload) {
  let parsed = null;
  const d = dialog('CSV 올리기', `<p>홈택스·카드사·은행에서 받은 파일을 CSV로 저장해 올려 주세요. <a href="/cert" target="_blank">받는 방법</a></p>
<div class="grid2">${select('이 파일은', 'kind', { purchase: '지출·매입', sale: '매출' }, 'purchase')}${select('증빙', 'evidence', EVIDENCE, 'tax')}
${select('계좌', 'account_id', { '': '연결 안 함', ...Object.fromEntries(accounts.map(a => [a.id, a.name])) }, '')}<label>파일<input type="file" accept=".csv,text/csv" name="_file" required></label></div>
<p class="fine">입금·출금 칸이 있는 은행 파일은 칸에 따라 매출과 지출을 나눕니다. 입금이 모두 매출은 아니니 미리보기 후 거래 화면에서 고쳐 주세요.</p><div data-preview></div>`, async (b, dlg) => {
    if (!parsed) { toast('파일을 먼저 골라 주세요.', true); return false; }
    const rows = parsed.txs.map(t => ({ ...t, account_id: b.account_id || null }));
    for (let i = 0; i < rows.length; i += 500) await api('txs/bulk', 'POST', { rows: rows.slice(i, i + 500) });
    toast(`${won(rows.length)}건을 넣었습니다.`);
    reload();
  }, '등록');
  const redo = guard(async () => {
    const f = d.querySelector('[name=_file]').files[0];
    const box = d.querySelector('[data-preview]');
    if (!f) return;
    parsed = null;
    if (f.size > 5e6) { box.innerHTML = '<p class="bad">5MB 이하 파일만 올릴 수 있습니다.</p>'; return; }
    try {
      parsed = rowsToTxs(parseCsv(await readCsvFile(f)), { kind: d.querySelector('[name=kind]').value, evidence: d.querySelector('[name=evidence]').value });
      box.innerHTML = `<p><strong>${won(parsed.txs.length)}건</strong>을 찾았습니다.${parsed.skipped ? ` 날짜나 금액이 없는 ${won(parsed.skipped)}줄은 건너뜁니다.` : ''}</p>
<div class="tablewrap"><table class="data"><thead><tr><th>날짜</th><th>종류</th><th>거래처</th><th>과목</th><th class="r">공급가액</th><th class="r">세액</th></tr></thead><tbody>${parsed.txs.slice(0, 5).map(t => `<tr><td>${esc(t.date)}</td><td>${t.kind === 'sale' ? '매출' : '지출'}</td><td>${esc(t.partner_name)}</td><td>${esc(t.category)}</td><td class="r">${won(t.supply)}</td><td class="r">${won(t.vat)}</td></tr>`).join('')}</tbody></table></div>`;
    } catch (e) { box.innerHTML = `<p class="bad">${esc(e.message)}</p>`; }
  });
  ['_file', 'kind', 'evidence'].forEach(n => d.querySelector(`[name=${n}]`).addEventListener('change', redo));
}

async function txsView() {
  const [all, accounts] = await Promise.all([api(`txs?from=${txState.from}&to=${txState.to}`), api('accounts')]);
  const q = txState.q.toLowerCase();
  const list = all.filter(t => (!txState.kind || t.kind === txState.kind) && (!q || `${t.partner_name} ${t.memo} ${t.category}`.toLowerCase().includes(q)));
  const shown = list.slice(0, 500);
  const sale = list.filter(t => t.kind === 'sale').reduce((s, t) => s + Number(t.supply), 0);
  const buy = list.filter(t => t.kind === 'purchase').reduce((s, t) => s + Number(t.supply), 0);
  frame('txs', '거래', `<div class="bar-tools"><button class="btn small" data-act="add">거래 넣기</button><button class="btn small ghost" data-act="import">CSV 올리기</button><button class="btn small ghost" data-act="export">CSV 받기</button><button class="btn small ghost danger" data-act="bulkdel">고른 거래 지우기</button></div>
<div class="filters">${field('시작', 'from', txState.from, 'type="date"')}${field('끝', 'to', txState.to, 'type="date"')}${select('종류', 'kind', { '': '전체', sale: '매출', purchase: '지출·매입' }, txState.kind)}${field('찾기', 'q', txState.q, 'placeholder="거래처, 적요"')}</div>
<p class="meta">${won(list.length)}건 · 매출 ${won(sale)}원 · 지출 ${won(buy)}원${list.length > 500 ? ' · 최근 500건만 표시합니다. 기간을 줄여 보세요.' : ''}</p>
${list.length ? `<div class="tablewrap"><table class="data"><thead><tr><th><input type="checkbox" id="all" aria-label="전체 선택"></th><th>날짜</th><th>거래처·적요</th><th>과목</th><th>증빙</th><th class="r">공급가액</th><th class="r">세액</th><th>상태</th><th></th></tr></thead><tbody>
${shown.map(t => `<tr><td><input type="checkbox" class="pick" value="${t.id}" aria-label="선택"></td><td>${esc(t.date)}</td><td><span class="kind ${t.kind}">${t.kind === 'sale' ? '매출' : '지출'}</span> ${esc(t.partner_name)}<small>${esc(t.memo)}</small></td><td>${esc(t.category)}</td><td>${EVIDENCE[t.evidence] || ''}${isDeductible(t) || t.kind === 'sale' || !Number(t.vat) ? '' : '<small class="warn">불공제</small>'}</td><td class="r">${won(t.supply)}</td><td class="r">${won(t.vat)}</td><td>${t.settled ? '완료' : (t.kind === 'sale' ? '받을 돈' : '줄 돈')}</td><td><button class="linklike" data-act="edit" data-id="${t.id}">고치기</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">이 기간에 거래가 없습니다.</p>'}`);
  acts = {
    add: () => txDialog(null, accounts, txsView),
    import: () => importDialog(accounts, txsView),
    edit: ({ id }) => {
      const t = list.find(x => x.id === Number(id));
      const d = txDialog(t, accounts, txsView);
      return d;
    },
    export: () => download(`거래_${txState.from}_${txState.to}.csv`, toCsv([['날짜', '종류', '거래처', '적요', '계정과목', '증빙', '공급가액', '세액', '정산'], ...list.map(t => [t.date, t.kind === 'sale' ? '매출' : '지출', t.partner_name, t.memo, t.category, EVIDENCE[t.evidence], t.supply, t.vat, t.settled ? '완료' : '미정산'])])),
    bulkdel: async () => {
      const ids = [...root.querySelectorAll('.pick:checked')].map(c => Number(c.value));
      if (!ids.length) return toast('지울 거래를 골라 주세요.', true);
      if (!confirm(`거래 ${ids.length}건을 지울까요? 되돌릴 수 없습니다.`)) return;
      await api('txs/bulk-delete', 'POST', { ids });
      toast('지웠습니다.');
      txsView();
    },
  };
  root.querySelector('#all')?.addEventListener('change', e => root.querySelectorAll('.pick').forEach(c => { c.checked = e.target.checked; }));
  onChange('.filters input, .filters select', el => { txState[el.name] = el.value; txsView(); });
}

/* ---- 매출·매입 ---- */
const repState = { year: thisYear(), by: 'month' };

async function reports() {
  const y = repState.year;
  const txs = await api(`txs?from=${y}-01-01&to=${y}-12-31`);
  const key = { month: t => t.date.slice(0, 7), partner: t => t.partner_name || '(이름 없음)', category: t => t.category || '기타비용' }[repState.by];
  const map = new Map();
  for (const t of txs) {
    const k = key(t);
    const r = map.get(k) || { k, sale: 0, buy: 0, n: 0 };
    if (t.kind === 'sale') r.sale += Number(t.supply); else r.buy += Number(t.supply);
    r.n++;
    map.set(k, r);
  }
  const list = [...map.values()].sort(repState.by === 'month' ? (a, b) => a.k.localeCompare(b.k) : (a, b) => (b.sale + b.buy) - (a.sale + a.buy));
  const S = list.reduce((s, r) => s + r.sale, 0), B = list.reduce((s, r) => s + r.buy, 0);
  frame('reports', '매출·매입', `<div class="filters"><label>연도<select name="year">${yearOptions(y)}</select></label>${select('묶는 기준', 'by', { month: '월별', partner: '거래처별', category: '유형별(계정과목)' }, repState.by)}</div>
<div class="stats"><div><dt>매출</dt><dd>${won(S)}원</dd></div><div><dt>지출</dt><dd>${won(B)}원</dd></div><div><dt>영업손익</dt><dd class="${S - B < 0 ? 'neg' : ''}">${won(S - B)}원</dd></div></div>
${list.length ? `<div class="tablewrap"><table class="data"><thead><tr><th>${{ month: '월', partner: '거래처', category: '유형' }[repState.by]}</th><th class="r">건수</th><th class="r">매출</th><th class="r">지출</th><th class="r">손익</th></tr></thead><tbody>${list.map(r => `<tr><td>${esc(r.k)}</td><td class="r">${r.n}</td><td class="r">${won(r.sale)}</td><td class="r">${won(r.buy)}</td><td class="r">${won(r.sale - r.buy)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">이 해에 거래가 없습니다.</p>'}<p class="fine">공급가액 기준이며 부가세는 뺀 금액입니다.</p>`);
  acts = {};
  onChange('.filters select', el => { repState[el.name] = el.name === 'year' ? Number(el.value) : el.value; reports(); });
}

/* ---- 계좌 ---- */
async function accountsView() {
  const [accounts, txs] = await Promise.all([api('accounts'), api('txs')]);
  const list = accountBalances(accounts, txs);
  const form = a => `<div class="grid2">${field('별칭', 'name', a.name, 'required maxlength="60" placeholder="예: 주거래 통장"')}${field('은행', 'bank', a.bank, 'maxlength="40"')}${field('계좌 끝 4자리', 'last4', a.last4, 'maxlength="4" inputmode="numeric"')}${money('등록 시점 잔액', 'opening', a.opening)}</div><p class="fine">계좌번호 전체는 넣지 마세요. 잔액은 거래와 연결한 금액만큼 움직이는 계산값이며 은행 실시간 잔액이 아닙니다.</p>`;
  frame('accounts', '계좌', `<div class="bar-tools"><button class="btn small" data-act="add">계좌 등록</button></div>
${list.length ? `<div class="tablewrap"><table class="data"><thead><tr><th>별칭</th><th>은행</th><th>끝자리</th><th class="r">계산 잔액</th><th></th></tr></thead><tbody>${list.map(a => `<tr><td>${esc(a.name)}</td><td>${esc(a.bank)}</td><td>${esc(a.last4)}</td><td class="r">${won(a.balance)}</td><td><button class="linklike" data-act="edit" data-id="${a.id}">고치기</button> <button class="linklike danger" data-act="del" data-id="${a.id}">삭제</button></td></tr>`).join('')}<tr class="sum"><td colspan="3">합계</td><td class="r">${won(list.reduce((s, a) => s + a.balance, 0))}</td><td></td></tr></tbody></table></div>` : '<p class="empty">등록한 계좌가 없습니다.</p>'}`);
  acts = {
    add: () => dialog('계좌 등록', form({}), async b => { await api('accounts', 'POST', b); accountsView(); }),
    edit: ({ id }) => { const a = list.find(x => x.id === Number(id)); dialog('계좌 고치기', form(a), async b => { await api(`accounts/${id}`, 'PUT', b); accountsView(); }); },
    del: async ({ id }) => { if (confirm('계좌를 지울까요? 거래는 남습니다.')) { await api(`accounts/${id}`, 'DELETE'); accountsView(); } },
  };
}

const claimLink = c => `${location.origin}/claim#${encodeShare({ biz: me.business.name, partner_name: c.partner_name, memo: c.memo, due: c.due, amount: c.amount, bank: me.business.pay_bank, account: me.business.pay_account, holder: me.business.pay_holder })}`;
const slipLink = r => `${location.origin}/slip#${encodeShare({ biz: me.business.name, ym: r.ym, name: r.name, ...JSON.parse(r.detail_json) })}`;

/* ---- 받을 돈·줄 돈 ---- */
async function arView() {
  const [txs, claims] = await Promise.all([api('txs'), api('claims')]);
  const open = txs.filter(t => !t.settled);
  const group = kind => {
    const m = new Map();
    for (const t of open.filter(x => x.kind === kind)) {
      const k = t.partner_name || '(이름 없음)';
      m.set(k, [...(m.get(k) || []), t]);
    }
    return [...m.entries()].map(([name, list]) => ({ name, list, sum: list.reduce((s, t) => s + total(t), 0) })).sort((a, b) => b.sum - a.sum);
  };
  const table = (groups, kind) => (groups.length ? groups.map(g => `<details class="panel fold"><summary><strong>${esc(g.name)}</strong><span>${won(g.sum)}원 · ${g.list.length}건</span></summary><table class="data"><tbody>${g.list.map(t => `<tr><td>${esc(t.date)}</td><td>${esc(t.memo)}</td><td class="r">${won(total(t))}</td><td class="acts">${kind === 'sale' ? `<button class="linklike" data-act="claim" data-id="${t.id}">청구 링크</button> ` : ''}<button class="linklike" data-act="settle" data-id="${t.id}">정산 완료</button></td></tr>`).join('')}</tbody></table></details>`).join('') : '<p class="empty">없습니다.</p>');
  const recv = group('sale'), pay = group('purchase');
  frame('ar', '받을 돈·줄 돈', `<div class="stats"><div><dt>받을 돈</dt><dd>${won(recv.reduce((s, g) => s + g.sum, 0))}원</dd></div><div><dt>줄 돈</dt><dd>${won(pay.reduce((s, g) => s + g.sum, 0))}원</dd></div></div>
<h2>받을 돈</h2>${table(recv, 'sale')}<h2>줄 돈</h2>${table(pay, 'purchase')}
<h2>보낸 청구</h2>${claims.length ? `<div class="tablewrap"><table class="data"><thead><tr><th>받는 곳</th><th>내용</th><th>기한</th><th class="r">금액</th><th></th></tr></thead><tbody>${claims.map(c => `<tr><td>${esc(c.partner_name)}</td><td>${esc(c.memo)}</td><td>${esc(c.due)}</td><td class="r">${won(c.amount)}</td><td class="acts"><button class="linklike" data-act="link" data-id="${c.id}">링크 복사</button> <button class="linklike danger" data-act="delclaim" data-id="${c.id}">삭제</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">보낸 청구가 없습니다.</p>'}`);
  acts = {
    settle: async ({ id }) => { await api(`txs/${id}`, 'PUT', { settled: 1, settled_date: today() }); arView(); },
    link: ({ id }) => copy(claimLink(claims.find(x => x.id === Number(id))), '청구 링크를 복사했습니다. 받을 분에게만 보내세요.'),
    delclaim: async ({ id }) => { await api(`claims/${id}`, 'DELETE'); arView(); },
    claim: ({ id }) => {
      const t = txs.find(x => x.id === Number(id));
      if (!me.business.pay_account) return toast('설정에서 입금 계좌를 먼저 넣어 주세요.', true);
      dialog('청구 링크 만들기', `<div class="grid2">${field('받는 곳', 'partner_name', t.partner_name)}${money('금액', 'amount', total(t))}${field('내용', 'memo', t.memo)}${field('입금 기한', 'due', '', 'type="date"')}</div><p class="fine">금액과 입금 계좌가 링크 안에 들어갑니다. 링크를 가진 사람은 볼 수 있으니 받을 분에게만 보내 주세요.</p>`, async b => {
        const c = await api('claims', 'POST', { ...b, tx_id: t.id });
        await copy(claimLink(c), '청구 링크를 복사했습니다. 받을 분에게만 보내세요.');
        arView();
      }, '링크 만들기');
    },
  };
}

/* ---- 거래처 ---- */
const partnerForm = p => `<div class="grid2">${field('상호', 'name', p.name, 'required maxlength="100"')}${field('사업자등록번호', 'biz_no', p.biz_no, 'inputmode="numeric" maxlength="12"')}${field('대표자', 'ceo', p.ceo, 'maxlength="40"')}${field('이메일', 'email', p.email, 'type="email"')}${field('주소', 'address', p.address, 'maxlength="200"')}${field('업태', 'biz_type', p.biz_type, 'maxlength="60"')}${field('종목', 'biz_item', p.biz_item, 'maxlength="60"')}</div>`;

async function partnersView() {
  const list = await api('partners');
  frame('partners', '거래처', `<div class="bar-tools"><button class="btn small" data-act="add">거래처 추가</button></div>
${list.length ? `<div class="tablewrap"><table class="data"><thead><tr><th>상호</th><th>사업자번호</th><th>대표자</th><th>상태</th><th></th></tr></thead><tbody>${list.map(p => `<tr><td>${esc(p.name)}<small>${esc(p.biz_type)} ${esc(p.biz_item)}</small></td><td>${esc(p.biz_no)}</td><td>${esc(p.ceo)}</td><td>${esc(p.status_text) || '미확인'}<small>${esc((p.status_at || '').slice(0, 10))}</small></td><td class="acts"><button class="linklike" data-act="check" data-id="${p.id}">상태 확인</button> <button class="linklike" data-act="edit" data-id="${p.id}">고치기</button> <button class="linklike danger" data-act="del" data-id="${p.id}">삭제</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">저장한 거래처가 없습니다.</p>'}`);
  const check = b => { if (b.biz_no && !validBizNo(b.biz_no)) throw new Error('사업자등록번호가 올바르지 않습니다.'); };
  acts = {
    add: () => dialog('거래처 추가', partnerForm({}), async b => { check(b); await api('partners', 'POST', b); partnersView(); }),
    edit: ({ id }) => dialog('거래처 고치기', partnerForm(list.find(x => x.id === Number(id))), async b => { check(b); await api(`partners/${id}`, 'PUT', b); partnersView(); }),
    del: async ({ id }) => { if (confirm('거래처를 지울까요? 거래 기록은 남습니다.')) { await api(`partners/${id}`, 'DELETE'); partnersView(); } },
    check: async ({ id }) => {
      const r = await api('partners/check', 'POST', { id: Number(id) });
      if (r.keyMissing) return toast('국세청 조회 연결을 준비하고 있습니다. 홈택스에서 확인해 주세요.', true);
      toast(r.text || '국세청에 등록되지 않은 번호로 나옵니다.', !r.text);
      partnersView();
    },
  };
}

/* ---- 세금계산서 ---- */
function invoiceDoc(inv) {
  const b = me.business;
  const p = JSON.parse(inv.partner_json || '{}');
  const items = JSON.parse(inv.items_json || '[]');
  const fmt = no => (no ? `${no.slice(0, 3)}-${no.slice(3, 5)}-${no.slice(5)}` : '');
  const side = (title, s) => `<table class="inv-side"><caption>${title}</caption><tbody><tr><th>등록번호</th><td colspan="3">${esc(fmt(s.no))}</td></tr><tr><th>상호</th><td>${esc(s.name)}</td><th>대표자</th><td>${esc(s.ceo)}</td></tr><tr><th>주소</th><td colspan="3">${esc(s.address)}</td></tr><tr><th>업태</th><td>${esc(s.type)}</td><th>종목</th><td>${esc(s.item)}</td></tr></tbody></table>`;
  return `<div class="invoice"><h2>세금계산서 <small>(작성 기록)</small></h2><p class="inv-meta">작성일 ${esc(inv.issue_date)}${inv.nts_no ? ` · 승인번호 ${esc(inv.nts_no)}` : ''}</p>
<div class="inv-sides">${side('공급자', { no: b.biz_no, name: b.name, ceo: b.owner_name, address: b.address, type: b.biz_type, item: b.biz_item })}${side('공급받는 자', { no: p.biz_no, name: p.name, ceo: p.ceo, address: p.address, type: p.biz_type, item: p.biz_item })}</div>
<table class="data"><thead><tr><th>월일</th><th>품목</th><th class="r">수량</th><th class="r">단가</th><th class="r">공급가액</th><th class="r">세액</th></tr></thead><tbody>${items.map(i => `<tr><td>${esc(i.date || inv.issue_date.slice(5))}</td><td>${esc(i.name)}</td><td class="r">${won(i.qty)}</td><td class="r">${won(i.price)}</td><td class="r">${won(i.supply)}</td><td class="r">${won(i.vat)}</td></tr>`).join('')}<tr class="sum"><td colspan="4">합계 ${won(inv.supply + inv.vat)}원</td><td class="r">${won(inv.supply)}</td><td class="r">${won(inv.vat)}</td></tr></tbody></table>
${inv.note ? `<p>비고: ${esc(inv.note)}</p>` : ''}<p class="fine">머니핀다 작성 기록이며 국세청에 전송되지 않았습니다. 법적 발급은 홈택스에서 하셔야 합니다.</p></div>`;
}

async function invoicesView() {
  const [list, partners] = await Promise.all([api('invoices'), api('partners')]);
  frame('invoices', '세금계산서', `<p class="note strong">여기서 쓴 세금계산서는 국세청에 전송되지 않습니다. 양식을 보며 홈택스에서 발급한 뒤 승인번호를 적어 두세요.</p>
<div class="bar-tools"><button class="btn small" data-act="add">새로 쓰기</button></div>
${list.length ? `<div class="tablewrap"><table class="data"><thead><tr><th>작성일</th><th>공급받는 자</th><th class="r">공급가액</th><th class="r">세액</th><th>승인번호</th><th></th></tr></thead><tbody>${list.map(i => `<tr><td>${esc(i.issue_date)}</td><td>${esc(i.partner_name)}</td><td class="r">${won(i.supply)}</td><td class="r">${won(i.vat)}</td><td>${esc(i.nts_no) || '<span class="warn">홈택스 미기재</span>'}</td><td class="acts"><button class="linklike" data-act="view" data-id="${i.id}">보기</button> <button class="linklike" data-act="no" data-id="${i.id}">번호 입력</button> <button class="linklike danger" data-act="del" data-id="${i.id}">삭제</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">작성한 세금계산서가 없습니다.</p>'}`);
  acts = {
    view: ({ id }) => {
      const d = dialog('세금계산서', invoiceDoc(list.find(x => x.id === Number(id))));
      const f = d.querySelector('footer');
      const p = document.createElement('button');
      p.type = 'button'; p.className = 'btn'; p.textContent = '인쇄';
      p.addEventListener('click', () => window.print());
      f.append(p);
    },
    no: ({ id }) => dialog('홈택스 승인번호', field('승인번호', 'nts_no', list.find(x => x.id === Number(id)).nts_no, 'maxlength="30"'), async b => { await api(`invoices/${id}`, 'PATCH', b); invoicesView(); }),
    del: async ({ id }) => { if (confirm('지우면 간편회계시스템의 매출도 함께 빠집니다. 지울까요?')) { await api(`invoices/${id}`, 'DELETE'); invoicesView(); } },
    add: () => {
      if (!me.business.biz_no) { toast('설정에서 내 사업자번호를 먼저 넣어 주세요.', true); return; }
      const line = i => `<tr><td><input name="n${i}" aria-label="품목 ${i + 1}" maxlength="100"></td><td><input name="q${i}" aria-label="수량" inputmode="numeric" value="1" class="s"></td><td><input name="p${i}" aria-label="단가" inputmode="numeric" data-money></td><td class="r" data-sup="${i}">0</td><td class="r" data-vat="${i}">0</td></tr>`;
      const warn = me.business.tax_type === 'simple' ? '<p class="note">간이과세자 중 직전 연도 공급대가 4,800만 원 미만이면 세금계산서를 발급할 수 없습니다.</p>' : '';
      const d = dialog('세금계산서 쓰기', `${warn}${select('거래처', 'pick', { '': '직접 입력', ...Object.fromEntries(partners.map(p => [p.id, p.name])) }, '')}${partnerForm({})}${field('작성일', 'issue_date', today(), 'type="date" required')}
<div class="tablewrap"><table class="data formy"><thead><tr><th>품목</th><th>수량</th><th>단가</th><th class="r">공급가액</th><th class="r">세액</th></tr></thead><tbody>${[0, 1, 2, 3].map(line).join('')}</tbody></table></div>${field('비고', 'note', '', 'maxlength="100"')}${field('승인번호 (발급했다면)', 'nts_no', '', 'maxlength="30"')}`, async b => {
        const items = [0, 1, 2, 3].map(i => ({ name: b[`n${i}`], qty: num(b[`q${i}`]) || 1, price: b[`p${i}`] })).filter(i => i.name);
        await api('invoices', 'POST', { issue_date: b.issue_date, note: b.note, nts_no: b.nts_no, items, partner: { name: b.name, biz_no: b.biz_no, ceo: b.ceo, address: b.address, biz_type: b.biz_type, biz_item: b.biz_item, email: b.email } });
        toast('저장했고 받을 돈으로 간편회계시스템에 넣었습니다.');
        invoicesView();
      });
      d.querySelector('[name=pick]').addEventListener('change', e => {
        const p = partners.find(x => x.id === Number(e.target.value));
        if (!p) return;
        for (const k of ['name', 'biz_no', 'ceo', 'email', 'address', 'biz_type', 'biz_item']) d.querySelector(`[name=${k}]`).value = p[k] || '';
        if (p.status_text && !p.status_text.includes('계속')) toast(`이 거래처 상태: ${p.status_text}`, true);
      });
      d.querySelector('tbody').addEventListener('input', () => {
        for (const i of [0, 1, 2, 3]) {
          const sup = (num(d.querySelector(`[name=q${i}]`).value) || 0) * num(d.querySelector(`[name=p${i}]`).value);
          d.querySelector(`[data-sup="${i}"]`).textContent = won(sup);
          d.querySelector(`[data-vat="${i}"]`).textContent = won(Math.floor(sup / 10));
        }
      });
    },
  };
}

/* ---- 부가세 ---- */
const vatState = { year: thisYear(), half: today().slice(5, 7) <= '06' ? 1 : 2 };

async function vatView() {
  const biz = me.business;
  const per = vatPeriod(vatState.year, vatState.half, biz.tax_type);
  const list = await api(`txs?from=${per.from}&to=${per.to}`);
  const yr = biz.tax_type === 'simple' ? list : await api(`txs?from=${vatState.year}-01-01&to=${vatState.year}-12-31`);
  const annual = yr.filter(t => t.kind === 'sale').reduce((s, t) => s + total(t), 0);
  const v = vatSummary(list, { taxType: biz.tax_type, simpleRate: biz.simple_rate, annualSales: biz.tax_type === 'simple' ? annual : null });
  const byEv = (kind, ev) => list.filter(t => t.kind === kind && ev.includes(t.evidence));
  const r = (label, l) => `<tr><td>${label}</td><td class="r">${l.length}</td><td class="r">${won(l.reduce((s, t) => s + Number(t.supply), 0))}</td><td class="r">${won(l.reduce((s, t) => s + Number(t.vat), 0))}</td></tr>`;
  const months = {};
  for (const t of list) {
    const m = t.date.slice(0, 7);
    months[m] = months[m] || { s: 0, p: 0 };
    if (t.kind === 'sale') months[m].s += total(t); else months[m].p += total(t);
  }
  const taxBox = biz.tax_type === 'simple'
    ? `<dl class="calc"><div><dt>매출 합계 (부가세 포함)</dt><dd>${won(v.gross)}원</dd></div><div><dt>납부세액 (× 부가가치율 ${Math.round(biz.simple_rate * 100)}% × 10%)</dt><dd>${won(v.taxBase)}원</dd></div><div><dt>매입 공제 (매입액의 0.5%)</dt><dd>−${won(v.purchCredit)}원</dd></div><div><dt>카드 발행 공제 (1.3%)</dt><dd>−${won(v.cardCredit)}원</dd></div><div><dt>전자신고 공제</dt><dd>−${won(v.eFile)}원</dd></div><div class="sum"><dt>${v.exempt ? `연 매출 ${won(RATES.simpleExemptLimit)}원 미만, 납부 면제` : '납부 예상'}</dt><dd>${won(v.payable)}원</dd></div></dl>`
    : `<dl class="calc"><div><dt>매출세액</dt><dd>${won(v.salesVat)}원</dd></div><div><dt>공제받는 매입세액</dt><dd>−${won(v.deductVat)}원</dd></div>${v.cardCredit ? `<div><dt>카드 발행 공제 (1.3%)</dt><dd>−${won(v.cardCredit)}원</dd></div>` : ''}<div><dt>전자신고 공제</dt><dd>−${won(v.eFile)}원</dd></div><div class="sum"><dt>${v.payable < 0 ? '환급 예상' : '납부 예상'}</dt><dd>${won(Math.abs(v.payable))}원</dd></div></dl>`;
  frame('vat', '부가세', `<div class="filters"><label>연도<select name="year">${yearOptions(vatState.year)}</select></label>${biz.tax_type === 'simple' ? '' : select('과세 기간', 'half', { 1: '1기 (1~6월)', 2: '2기 (7~12월)' }, vatState.half)}</div>
<p class="meta">${TAX_TYPE[biz.tax_type]} 기준 · ${esc(per.label)} · 신고·납부 기한 ${esc(per.due)} · 기한이 휴일이면 다음 영업일. <a href="#settings">과세 유형 바꾸기</a></p>
<section class="panel"><h2>1. 세액 계산</h2>${taxBox}<p class="fine">예정신고나 예정고지로 낸 세액이 있다면 여기서 더 뺍니다. 그 금액은 반영돼 있지 않습니다.</p></section>
<section class="panel"><h2>2. 홈택스에 옮겨 적을 값</h2><div class="tablewrap"><table class="data"><thead><tr><th>구분</th><th class="r">건수</th><th class="r">공급가액</th><th class="r">세액</th></tr></thead><tbody>
${r('매출 · 세금계산서', byEv('sale', ['tax']))}${r('매출 · 카드·현금영수증', byEv('sale', ['card', 'cash']))}${r('매출 · 기타', byEv('sale', ['receipt', 'none']))}${r('매입 · 세금계산서', byEv('purchase', ['tax']))}${r('매입 · 카드·현금영수증', byEv('purchase', ['card', 'cash']))}${r('매입 · 그 외(공제 안 됨)', byEv('purchase', ['receipt', 'none']))}</tbody></table></div></section>
${v.nonDeductItems.length ? `<section class="panel"><h2>공제가 안 되는 매입 ${v.nonDeductItems.length}건</h2><p>접대비이거나 공제 증빙이 없는 거래입니다. 세금계산서나 카드 증빙이 있다면 거래에서 증빙을 바꿔 주세요.</p><div class="tablewrap"><table class="data"><tbody>${v.nonDeductItems.slice(0, 30).map(t => `<tr><td>${esc(t.date)}</td><td>${esc(t.partner_name)} ${esc(t.memo)}</td><td>${esc(t.category)} · ${EVIDENCE[t.evidence]}</td><td class="r">${won(t.vat)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
<section class="panel"><h2>3. 홈택스 조회액과 대조</h2><p>월별 합계를 홈택스 금액과 비교해 빠진 거래를 찾으세요. (부가세 포함)</p><div class="tablewrap"><table class="data"><thead><tr><th>월</th><th class="r">매출</th><th class="r">매입</th></tr></thead><tbody>${Object.keys(months).sort().map(m => `<tr><td>${m}</td><td class="r">${won(months[m].s)}</td><td class="r">${won(months[m].p)}</td></tr>`).join('') || '<tr><td colspan="3">거래가 없습니다.</td></tr>'}</tbody></table></div></section>
<p class="note">이 값은 참고용 추정입니다. 최종 금액은 홈택스에서 직접 확인하고 제출해 주세요. 판단이 어려우면 국세상담센터(국번없이 126)에 물어보세요.</p>`);
  acts = {};
  onChange('.filters select', el => { vatState[el.name] = Number(el.value); vatView(); });
}

/* ---- 소득세·법인세 ---- */
const taxState = { year: thisYear() - 1, deduction: 1500000, credit: 70000, prepaid: 0, bookCredit: false, adjust: 0 };

async function taxView() {
  const y = taxState.year;
  const txs = await api(`txs?from=${y}-01-01&to=${y}-12-31`);
  const st = statements(trialBalance(journal(txs)));
  const corp = me.business.tax_type === 'corp';
  const base = Math.max(0, st.profit + taxState.adjust - (corp ? 0 : taxState.deduction));
  let body;
  if (corp) {
    const t = corpTax(base);
    body = `<dl class="calc"><div><dt>회계상 이익</dt><dd>${won(st.profit)}원</dd></div><div><dt>세무조정 금액</dt><dd>${won(taxState.adjust)}원</dd></div><div><dt>과세표준 추정</dt><dd>${won(base)}원</dd></div><div class="sum"><dt>법인세 추정 (2026년 이후 시작 사업연도 세율)</dt><dd>${won(t)}원</dd></div><div><dt>지방소득세 (별도 신고)</dt><dd>${won(Math.floor(t * .1))}원</dd></div></dl><p class="fine">이월결손금, 세액공제·감면은 반영하지 않았습니다. 2025년 이전 시작 사업연도에는 세율이 다릅니다. 법인세 신고는 세무조정이 필요해 세무사 상담을 권합니다. 재무제표 CSV는 <a href="#books">복식부기 화면</a>에서 받습니다.</p>`;
  } else {
    const t = incomeTax(base);
    const book = taxState.bookCredit ? Math.min(Math.floor(t * .2), 1000000) : 0;
    const final = Math.max(0, t - book - taxState.credit);
    const due = final - taxState.prepaid;
    body = `<dl class="calc"><div><dt>사업소득금액 (회계상 이익)</dt><dd>${won(st.profit)}원</dd></div><div><dt>소득공제</dt><dd>−${won(taxState.deduction)}원</dd></div><div><dt>과세표준</dt><dd>${won(base)}원</dd></div><div><dt>산출세액</dt><dd>${won(t)}원</dd></div>${book ? `<div><dt>기장세액공제</dt><dd>−${won(book)}원</dd></div>` : ''}<div><dt>기타 세액공제</dt><dd>−${won(taxState.credit)}원</dd></div><div><dt>결정세액</dt><dd>${won(final)}원</dd></div><div><dt>이미 낸 세금 (3.3%, 중간예납)</dt><dd>−${won(taxState.prepaid)}원</dd></div><div class="sum"><dt>${due < 0 ? '환급 예상' : '납부 예상'}</dt><dd>${won(Math.abs(due))}원</dd></div><div><dt>지방소득세 (별도 납부)</dt><dd>${won(Math.floor(final * .1))}원</dd></div></dl><p class="fine">회계상 이익은 입력한 거래 그대로이며 다른 소득(근로·금융 등)은 합산하지 않았습니다. 추계 신고를 한다면 경비율 방식으로 결과가 달라집니다. 신고는 다음 해 5월 홈택스에서 합니다.</p>`;
  }
  frame('tax', corp ? '법인세' : '종합소득세', `<form class="filters" id="tf"><label>귀속 연도<select name="year">${yearOptions(y)}</select></label>
${corp ? money('세무조정 금액 (가산이면 +)', 'adjust', taxState.adjust) : `${money('소득공제 (본인 150만 원 포함)', 'deduction', taxState.deduction)}${money('세액공제 (표준 7만 원 등)', 'credit', taxState.credit)}${money('이미 낸 세금', 'prepaid', taxState.prepaid)}<label class="check"><input type="checkbox" name="bookCredit"${taxState.bookCredit ? ' checked' : ''}> <span>기장세액공제 (간편장부대상자가 복식부기로 신고, 산출세액 20%, 100만 원 한도)</span></label>`}</form>
<section class="panel">${body}</section><p class="note">참고용 추정입니다. 실제 세액은 공제 항목과 다른 소득에 따라 달라집니다.</p>`);
  acts = {};
  const f = root.querySelector('#tf');
  f.addEventListener('change', guard(() => {
    const b = formData(f);
    Object.assign(taxState, { year: Number(b.year), deduction: b.deduction ?? taxState.deduction, credit: b.credit ?? taxState.credit, prepaid: b.prepaid ?? taxState.prepaid, adjust: b.adjust ?? taxState.adjust, bookCredit: !!b.bookCredit });
    taxView();
  }));
}

/* ---- 급여 ---- */
const payState = { ym: today().slice(0, 7) };

async function payrollView() {
  const [emps, runs] = await Promise.all([api('employees'), api(`payruns?year=${payState.ym.slice(0, 4)}`)]);
  const active = emps.filter(e => e.active);
  const thisRuns = runs.filter(r => r.ym === payState.ym);
  const empForm = e => `<div class="grid2">${field('이름', 'name', e.name, 'required maxlength="40"')}${select('형태', 'kind', PAY_KIND, e.kind || 'regular')}${money('월급 또는 지급액 (일용직은 일급)', 'pay', e.pay)}${money('월 비과세 (식대 등)', 'nontax', e.nontax)}${field('공제대상 가족 (본인 포함)', 'dependents', e.dependents ?? 1, 'type="number" min="1" max="20"')}${field('8~20세 자녀', 'children', e.children ?? 0, 'type="number" min="0" max="20"')}<label class="check"><input type="checkbox" name="insured"${e.insured === 0 ? '' : ' checked'}> <span>4대보험 가입</span></label><label class="check"><input type="checkbox" name="active"${e.active === 0 ? '' : ' checked'}> <span>재직 중</span></label></div><p class="fine">주민등록번호는 넣지 마세요. 지급명세서 제출에 필요한 번호는 홈택스에서 직접 입력합니다.</p>`;
  const agg = {};
  for (const r of runs) {
    const d = JSON.parse(r.detail_json);
    const k = `${r.ym}|${d.kind}`;
    agg[k] = agg[k] || { ym: r.ym, kind: d.kind, n: 0, gross: 0, tax: 0, local: 0 };
    agg[k].n++; agg[k].gross += d.gross; agg[k].tax += d.incomeTax; agg[k].local += d.localTax;
  }
  const aggRows = Object.values(agg).sort((a, b) => a.ym.localeCompare(b.ym) || a.kind.localeCompare(b.kind));
  frame('payroll', '급여', `<div class="bar-tools"><button class="btn small" data-act="add">구성원 추가</button></div>
<div class="filters">${field('귀속 월', 'ym', payState.ym, 'type="month"')}</div>
${active.length ? `<div class="tablewrap"><table class="data"><thead><tr><th>이름</th><th>형태</th><th class="r">지급액</th><th class="r">실수령</th><th>상태</th><th></th></tr></thead><tbody>${active.map(e => {
    const run = thisRuns.find(r => r.employee_id === e.id);
    const c = run ? { gross: run.gross, net: run.net } : calcPay({ kind: e.kind, pay: e.pay, nontax: e.nontax, dependents: e.dependents, children: e.children, insured: e.insured });
    return `<tr><td>${esc(e.name)}</td><td>${PAY_KIND[e.kind]}</td><td class="r">${won(c.gross)}</td><td class="r">${won(c.net)}</td><td>${run ? '저장됨' : '<span class="warn">미저장</span>'}</td><td class="acts"><button class="linklike" data-act="run" data-id="${e.id}">${run ? '다시 계산' : '정산하기'}</button>${run ? ` <button class="linklike" data-act="slip" data-id="${run.id}">내역서 링크</button> <a class="linklike" href="${esc(slipLink(run))}" target="_blank" rel="noopener">보기</a> <button class="linklike danger" data-act="delrun" data-id="${run.id}">정산 취소</button>` : ''} <button class="linklike" data-act="edit" data-id="${e.id}">정보</button></td></tr>`;
  }).join('')}</tbody></table></div>` : '<p class="empty">구성원을 추가해 주세요.</p>'}
<section class="panel"><h2>${payState.ym.slice(0, 4)}년 원천세 자료</h2><p>원천징수이행상황신고서와 지급명세서에 옮겨 적을 집계입니다. 신고는 홈택스에서, 4대보험 취득·상실 신고는 4대사회보험 정보연계센터에서 합니다.</p>
${aggRows.length ? `<div class="tablewrap"><table class="data"><thead><tr><th>지급 월</th><th>소득 구분</th><th class="r">인원</th><th class="r">총지급액</th><th class="r">소득세</th><th class="r">지방소득세</th></tr></thead><tbody>${aggRows.map(a => `<tr><td>${a.ym}</td><td>${PAY_KIND[a.kind]}</td><td class="r">${a.n}</td><td class="r">${won(a.gross)}</td><td class="r">${won(a.tax)}</td><td class="r">${won(a.local)}</td></tr>`).join('')}</tbody></table></div><button class="btn small ghost" data-act="csv">CSV 받기</button>` : '<p class="empty">저장한 급여가 없습니다.</p>'}</section>`);
  acts = {
    add: () => dialog('구성원 추가', empForm({}), async b => { await api('employees', 'POST', b); payrollView(); }),
    edit: ({ id }) => dialog('구성원 정보', empForm(emps.find(x => x.id === Number(id))), async b => { await api(`employees/${id}`, 'PUT', b); payrollView(); }),
    slip: ({ id }) => copy(slipLink(runs.find(x => x.id === Number(id))), '내역서 링크를 복사했습니다. 이름과 급여가 들어 있으니 본인에게만 보내 주세요.'),
    delrun: async ({ id }) => { if (confirm('정산을 취소하면 간편회계시스템의 급여 지출도 빠집니다. 취소할까요?')) { await api(`payruns/${id}`, 'DELETE'); payrollView(); } },
    csv: () => download(`원천세자료_${payState.ym.slice(0, 4)}.csv`, toCsv([['지급월', '구분', '인원', '총지급액', '소득세', '지방소득세'], ...aggRows.map(a => [a.ym, PAY_KIND[a.kind], a.n, a.gross, a.tax, a.local])])),
    run: ({ id }) => {
      const e = emps.find(x => x.id === Number(id));
      const old = thisRuns.find(r => r.employee_id === e.id);
      const prev = old ? JSON.parse(old.detail_json) : null;
      const d = dialog(`${e.name} ${payState.ym} 정산`, `<div class="grid2">${money(e.kind === 'daily' ? '일급' : '지급액', 'pay', e.kind === 'daily' ? e.pay : (prev?.gross ?? e.pay))}${e.kind === 'regular' ? money('비과세', 'nontax', prev?.nontax ?? e.nontax) : ''}${e.kind === 'daily' ? field('일한 날수', 'days', 1, 'type="number" min="1" max="31"') : ''}${e.kind === 'regular' ? field('소득세 직접 입력 (비우면 추정)', 'tax_override', '', 'inputmode="numeric"') : ''}${field('지급일', 'pay_date', prev?.pay_date || today(), 'type="date"')}</div><div data-preview></div><p class="fine">소득세 추정이 국세청 간이세액표와 다르면 표의 값을 직접 넣어 주세요.</p>`, async b => {
        await api('payruns', 'POST', { ym: payState.ym, employee_id: e.id, pay: b.pay, nontax: b.nontax, days: b.days, tax_override: b.tax_override === '' ? null : b.tax_override, pay_date: b.pay_date });
        toast('저장했고 간편회계시스템에 급여로 넣었습니다.');
        payrollView();
      });
      const draw = () => {
        const b = formData(d.querySelector('form'));
        const r = calcPay({ kind: e.kind, pay: b.pay, nontax: b.nontax, dependents: e.dependents, children: e.children, insured: e.insured, days: b.days, taxOverride: b.tax_override === '' ? null : b.tax_override });
        const li = (t, v) => (v ? `<tr><th>${t}</th><td>${won(v)}원</td></tr>` : '');
        d.querySelector('[data-preview]').innerHTML = `<table class="ledger"><tbody>${li('지급 총액', r.gross)}${li('국민연금', r.pension)}${li('건강보험', r.health)}${li('장기요양보험', r.care)}${li('고용보험', r.employment)}${li('소득세', r.incomeTax)}${li('지방소득세', r.localTax)}<tr class="sum"><th>실수령액</th><td>${won(r.net)}원</td></tr></tbody></table>`;
      };
      d.querySelector('form').addEventListener('input', draw);
      draw();
    },
  };
  onChange('.filters input', el => { if (el.value) { payState.ym = el.value; payrollView(); } });
}

/* ---- 복식부기 ---- */
const bookState = { year: thisYear(), tab: 'pl' };

async function booksView() {
  const y = bookState.year;
  const [txs, accounts] = await Promise.all([api(`txs?to=${y}-12-31`), api('accounts')]);
  const yearTx = txs.filter(t => t.date.startsWith(String(y)));
  const je = journal(yearTx);
  const tb = trialBalance(journal(txs, accounts)); // 재무상태표는 누적
  const bs = statements(tb);
  const pl = statements(trialBalance(je));
  const tbYear = trialBalance(je);
  const TABS = { pl: '손익계산서', bs: '재무상태표', tb: '시산표', je: '분개장' };
  const rowsOf = {
    pl: () => [['과목', '금액'], ['매출', pl.revenue], ...pl.expenses.map(e => [e.acct, e.amount]), ['비용 합계', pl.expense], ['당기순이익', pl.profit]],
    bs: () => [['구분', '과목', '금액'], ...bs.assets.map(a => ['자산', a.acct, a.amount]), ['자산', '합계', bs.totalAssets], ...bs.liabilities.map(a => ['부채', a.acct, a.amount]), ['부채', '합계', bs.totalLiab], ['자본', '자본금', bs.capital], ['자본', '누적 손익', bs.profit], ['자본', '합계', bs.capital + bs.profit]],
    tb: () => [['과목', '차변', '대변'], ...tbYear.map(r => [r.acct, r.dr, r.cr]), ['합계', tbYear.reduce((s, r) => s + r.dr, 0), tbYear.reduce((s, r) => s + r.cr, 0)]],
    je: () => [['날짜', '적요', '과목', '차변', '대변'], ...je.flatMap(e => e.lines.map(l => [e.date, e.memo, l.acct, l.dr, l.cr]))],
  };
  const data = rowsOf[bookState.tab]();
  const isNum = v => typeof v === 'number';
  const view = bookState.tab === 'je' ? data.slice(0, 501) : data;
  frame('books', '복식부기·재무제표', `<div class="filters"><label>연도<select name="year">${yearOptions(y)}</select></label>${select('보기', 'tab', TABS, bookState.tab)}</div>
<div class="bar-tools"><button class="btn small ghost" data-act="csv">이 표 CSV 받기</button></div>
<div class="tablewrap"><table class="data"><thead><tr>${view[0].map((h, i) => `<th${i === view[0].length - 1 || isNum(view[1]?.[i]) ? ' class="r"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${view.slice(1).map(r => `<tr${/합계|순이익/.test(String(r[0]) + String(r[1])) ? ' class="sum"' : ''}>${r.map(v => (isNum(v) ? `<td class="r">${won(v)}</td>` : `<td>${esc(v)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>
${data.length > 501 ? '<p class="meta">화면에는 500줄만 보입니다. 전체는 CSV로 받으세요.</p>' : ''}
<p class="fine">입력한 거래에서 자동으로 만든 간편회계시스템입니다. 감가상각, 재고, 기말 수정분개는 들어 있지 않습니다. 세무 신고용으로 쓰려면 세무사 검토를 받아 주세요.</p>`);
  acts = { csv: () => download(`${TABS[bookState.tab]}_${y}.csv`, toCsv(data)) };
  onChange('.filters select', el => { bookState[el.name] = el.name === 'year' ? Number(el.value) : el.value; booksView(); });
}

/* ---- 설정 ---- */
function settings() {
  const b = me.business;
  frame('settings', '설정', `<form id="biz" class="panel"><h2>사업장</h2><div class="grid2">${field('상호', 'name', b.name, 'maxlength="100"')}${field('사업자등록번호', 'biz_no', b.biz_no, 'inputmode="numeric" maxlength="12"')}${field('대표자', 'owner_name', b.owner_name, 'maxlength="40"')}${field('주소', 'address', b.address, 'maxlength="200"')}${field('업태', 'biz_type', b.biz_type, 'maxlength="60"')}${field('종목', 'biz_item', b.biz_item, 'maxlength="60"')}${select('과세 유형', 'tax_type', TAX_TYPE, b.tax_type)}${select('간이과세 업종', 'simple_rate', Object.fromEntries(SIMPLE_RATES.map(s => [s.rate, `${s.name} (${Math.round(s.rate * 100)}%)`])), b.simple_rate)}</div>
<h3>청구서에 보일 입금 계좌</h3><div class="grid2">${field('은행', 'pay_bank', b.pay_bank, 'maxlength="40"')}${field('계좌번호', 'pay_account', b.pay_account, 'maxlength="40"')}${field('예금주', 'pay_holder', b.pay_holder, 'maxlength="40"')}</div><button class="btn small">저장</button></form>
<section class="panel"><h2>백업과 옮기기</h2><p>간편회계시스템은 이 브라우저에만 있습니다. 브라우저 데이터를 지우거나 기기를 잃어버리면 저희도 복구할 수 없습니다. 파일을 받아 안전한 곳에 보관하세요. 마지막 백업: ${esc(me.lastBackup) || '없음'}</p><div class="bar-tools"><button class="btn small" data-act="export">백업 파일 받기</button><button class="btn small ghost" data-act="import">백업 파일 불러오기</button></div><p class="fine">백업 파일에는 직원 이름과 급여가 암호화 없이 들어 있습니다. 함부로 공유하지 마세요.</p></section>
<section class="panel danger-zone"><h2>이 브라우저의 자료 전체 삭제</h2><p>간편회계시스템, 거래처, 급여 기록을 모두 지웁니다. 저희 서버에는 사본이 없어 되돌릴 수 없습니다.</p><button class="btn small ghost danger" data-act="wipe">전체 삭제</button></section>`);
  root.querySelector('#biz').addEventListener('input', e => { if (e.target.dataset.money !== undefined) e.target.value = won(num(e.target.value)); });
  root.querySelector('#biz').addEventListener('submit', guard(async e => {
    e.preventDefault();
    await api('business', 'PUT', formData(e.target));
    me = await api('me');
    toast('저장했습니다.');
    settings();
  }));
  acts = {
    export: async () => {
      download(`머니핀다_백업_${today()}.json`, JSON.stringify(await store.exportAll(), null, 1), 'application/json');
      me = await api('me');
      toast('백업 파일을 받았습니다.');
      settings();
    },
    import: () => {
      const d = dialog('백업 파일 불러오기', '<p class="bad">지금 이 브라우저에 있는 자료를 파일 내용으로 바꿉니다. 필요하면 먼저 백업하세요.</p><label>파일<input type="file" accept=".json,application/json" name="_file" required></label>', async () => {
        const f = d.querySelector('[name=_file]').files[0];
        if (!f) throw new Error('파일을 골라 주세요.');
        if (f.size > 5e7) throw new Error('파일이 너무 큽니다.');
        let data;
        try { data = JSON.parse(await f.text()); } catch { throw new Error('머니핀다 백업 파일이 아닙니다.'); }
        await store.importAll(data);
        me = await api('me');
        toast('불러왔습니다.');
        settings();
      }, '불러오기');
    },
    wipe: () => dialog('전체 삭제', `<p class="bad">이 브라우저의 모든 자료가 지워지고 되돌릴 수 없습니다. 먼저 백업 파일을 받아 주세요.</p>${field('확인을 위해 "삭제"를 입력해 주세요', 'confirm_text', '', 'required autocomplete="off"')}`, async b => {
      if (b.confirm_text.trim() !== '삭제') throw new Error('"삭제"를 정확히 입력해 주세요.');
      await store.wipe();
      location.href = '/';
    }, '영구 삭제'),
  };
}

const VIEWS = { dashboard, txs: txsView, reports, accounts: accountsView, ar: arView, partners: partnersView, invoices: invoicesView, vat: vatView, tax: taxView, payroll: payrollView, books: booksView, settings };

const route = guard(async () => {
  me = await api('me');
  acts = {};
  await (VIEWS[location.hash.slice(1)] || dashboard)();
  window.scrollTo(0, 0);
});

window.addEventListener('hashchange', route);
// 브라우저가 저장 공간을 임의로 비우지 않도록 요청한다. 거절돼도 동작한다.
navigator.storage?.persist?.().catch(() => {});
route();
