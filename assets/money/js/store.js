// 장부 저장소. 모든 자료는 이 브라우저의 IndexedDB에만 있고 서버로 보내지 않는다.
import { calcPay, validBizNo } from './calc.js';

const fail = message => { throw new Error(message); };
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const int = (v, min = -1e13, max = 1e13) => {
  const n = Math.round(Number(String(v ?? '').replace(/,/g, '')));
  if (!Number.isFinite(n)) fail('숫자 값이 올바르지 않습니다.');
  return Math.min(max, Math.max(min, n));
};
const day = v => { const s = str(v, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) fail('날짜 형식이 올바르지 않습니다.'); return s; };
const oneOf = (v, list, dflt) => (list.includes(v) ? v : dflt);
const SOURCES = ['manual', 'import', 'invoice', 'payroll'];

const FIELDS = {
  accounts: { name: v => str(v, 60) || fail('계좌 별칭을 입력해 주세요.'), bank: v => str(v, 40), last4: v => str(v, 4).replace(/\D/g, ''), opening: v => int(v) },
  partners: {
    name: v => str(v, 100) || fail('상호를 입력해 주세요.'), biz_no: v => str(v, 12).replace(/\D/g, ''), ceo: v => str(v, 40), address: v => str(v, 200),
    biz_type: v => str(v, 60), biz_item: v => str(v, 60), email: v => str(v, 120),
  },
  txs: {
    date: day, kind: v => oneOf(v, ['sale', 'purchase'], 'purchase'), partner_name: v => str(v, 100), memo: v => str(v, 200), category: v => str(v, 30),
    supply: v => int(v), vat: v => int(v), evidence: v => oneOf(v, ['tax', 'card', 'cash', 'receipt', 'none'], 'none'),
    account_id: v => (v ? int(v, 0) : null), settled: v => (v ? 1 : 0), settled_date: v => str(v, 10),
  },
  employees: {
    name: v => str(v, 40) || fail('이름을 입력해 주세요.'), kind: v => oneOf(v, ['regular', 'daily', 'biz', 'other'], 'regular'), pay: v => int(v, 0), nontax: v => int(v, 0),
    dependents: v => int(v, 1, 20), children: v => int(v, 0, 20), insured: v => (v ? 1 : 0), active: v => (v ? 1 : 0),
  },
};

const TX_DEFAULTS = { partner_name: '', memo: '', category: '', supply: 0, vat: 0, evidence: 'none', account_id: null, settled: 1, settled_date: '' };
const REQUIRED = { accounts: ['name'], partners: ['name'], employees: ['name'], txs: ['date'] };

function clean(table, body, partial = false) {
  const out = {};
  for (const [k, check] of Object.entries(FIELDS[table])) {
    if (k in body) out[k] = check(body[k]);
    else if (!partial && REQUIRED[table].includes(k)) check(undefined);
  }
  return out;
}

const SORT = {
  accounts: (a, b) => a.id - b.id,
  partners: (a, b) => a.name.localeCompare(b.name, 'ko'),
  txs: (a, b) => b.date.localeCompare(a.date) || b.id - a.id,
  employees: (a, b) => b.active - a.active || a.name.localeCompare(b.name, 'ko'),
  invoices: (a, b) => b.issue_date.localeCompare(a.issue_date) || b.id - a.id,
  payruns: (a, b) => b.ym.localeCompare(a.ym) || a.name.localeCompare(b.name, 'ko'),
  claims: (a, b) => b.id - a.id,
};

const today = () => new Date().toISOString().slice(0, 10);

export const emptyState = () => ({
  version: 1, seq: 1, lastBackup: '',
  business: { name: '', biz_no: '', owner_name: '', address: '', biz_type: '', biz_item: '', tax_type: 'general', simple_rate: 0.3, pay_bank: '', pay_account: '', pay_holder: '' },
  accounts: [], partners: [], txs: [], invoices: [], employees: [], payruns: [], claims: [],
});

function cleanBusiness(b) {
  const biz_no = str(b.biz_no, 12).replace(/\D/g, '');
  if (biz_no && !validBizNo(biz_no)) fail('사업자등록번호가 올바르지 않습니다.');
  return {
    name: str(b.name, 100), biz_no, owner_name: str(b.owner_name, 40), address: str(b.address, 200), biz_type: str(b.biz_type, 60), biz_item: str(b.biz_item, 60),
    tax_type: oneOf(b.tax_type, ['general', 'simple', 'corp'], 'general'),
    simple_rate: [0.15, 0.2, 0.25, 0.3, 0.4].includes(Number(b.simple_rate)) ? Number(b.simple_rate) : 0.3,
    pay_bank: str(b.pay_bank, 40), pay_account: str(b.pay_account, 40), pay_holder: str(b.pay_holder, 40),
  };
}

// 백업 파일은 사람이 고칠 수 있으므로 들어온 값을 모두 다시 검증한다. 한 줄이라도 틀리면 전체를 거부해 기존 자료를 지키지 않고 덮는 일이 없게 한다.
export function validateBackup(data) {
  if (!data || typeof data !== 'object' || !data.business) fail('머니핀다 백업 파일이 아닙니다.');
  const s = emptyState();
  s.business = cleanBusiness(data.business);
  s.lastBackup = str(data.lastBackup, 10);
  let maxId = 0;
  const id = r => { const n = int(r.id, 1); maxId = Math.max(maxId, n); return n; };
  const rows = name => (Array.isArray(data[name]) ? data[name] : []);
  for (const t of ['accounts', 'partners', 'employees', 'txs']) {
    s[t] = rows(t).map(r => {
      const base = { id: id(r), ...(t === 'txs' ? TX_DEFAULTS : {}), ...clean(t, r), created_at: str(r.created_at, 30) };
      if (t === 'txs') { base.source = oneOf(r.source, SOURCES, 'manual'); base.ref_id = r.ref_id ? int(r.ref_id, 1) : null; }
      if (t === 'partners') { base.status_text = str(r.status_text, 60); base.status_at = str(r.status_at, 30); }
      return base;
    });
  }
  const json = v => { const t = String(v ?? ''); JSON.parse(t); return t; };
  s.invoices = rows('invoices').map(r => ({ id: id(r), issue_date: day(r.issue_date), partner_name: str(r.partner_name, 100), partner_json: json(r.partner_json), items_json: json(r.items_json), supply: int(r.supply), vat: int(r.vat), nts_no: str(r.nts_no, 30), note: str(r.note, 100) }));
  s.payruns = rows('payruns').map(r => {
    const ym = str(r.ym, 7);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) fail('백업의 급여 월 형식이 올바르지 않습니다.');
    return { id: id(r), ym, employee_id: int(r.employee_id, 1), name: str(r.name, 40), detail_json: json(r.detail_json), gross: int(r.gross), deduct: int(r.deduct), net: int(r.net) };
  });
  s.claims = rows('claims').map(r => ({ id: id(r), tx_id: r.tx_id ? int(r.tx_id, 1) : null, partner_name: str(r.partner_name, 100), amount: int(r.amount, 1), memo: str(r.memo, 200), due: str(r.due, 10) }));
  s.seq = maxId + 1;
  return s;
}

// adapter: { load(): state|null, save(state) }, lookup: 사업자 상태 조회 함수
export function createStore(adapter, lookup) {
  async function read() { return (await adapter.load()) || emptyState(); }
  const nextId = s => s.seq++;

  function addTx(s, row) {
    const tx = { id: nextId(s), ...TX_DEFAULTS, source: 'manual', ref_id: null, created_at: today(), ...row };
    s.txs.push(tx);
    return tx;
  }

  function saveInvoice(s, body) {
    const b = body.partner || {};
    const partner = { name: str(b.name, 100), biz_no: str(b.biz_no, 12).replace(/\D/g, ''), ceo: str(b.ceo, 40), address: str(b.address, 200), biz_type: str(b.biz_type, 60), biz_item: str(b.biz_item, 60), email: str(b.email, 120) };
    if (!partner.name) fail('공급받는 자 상호를 입력해 주세요.');
    if (!validBizNo(partner.biz_no)) fail('공급받는 자 사업자등록번호가 올바르지 않습니다.');
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 4).map(i => {
      const qty = int(i.qty || 1, 0, 1e7), price = int(i.price, -1e12, 1e12);
      const supply = i.supply !== undefined && i.supply !== '' ? int(i.supply) : qty * price;
      return { name: str(i.name, 100), qty, price, supply, vat: i.vat !== undefined && i.vat !== '' ? int(i.vat) : Math.floor(supply / 10), date: str(i.date, 10) };
    }).filter(i => i.name && i.supply);
    if (!items.length) fail('품목을 한 줄 이상 입력해 주세요.');
    const inv = {
      id: nextId(s), issue_date: day(body.issue_date), partner_name: partner.name, partner_json: JSON.stringify(partner), items_json: JSON.stringify(items),
      supply: items.reduce((t, i) => t + i.supply, 0), vat: items.reduce((t, i) => t + i.vat, 0), nts_no: str(body.nts_no, 30), note: str(body.note, 100),
    };
    s.invoices.push(inv);
    addTx(s, { date: inv.issue_date, kind: 'sale', partner_name: inv.partner_name, memo: inv.note || '세금계산서', category: '매출', supply: inv.supply, vat: inv.vat, evidence: 'tax', settled: 0, source: 'invoice', ref_id: inv.id });
    return inv;
  }

  function savePayrun(s, body) {
    const ym = str(body.ym, 7);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) fail('귀속 월 형식이 올바르지 않습니다.');
    const emp = s.employees.find(e => e.id === int(body.employee_id, 0)) || fail('구성원을 찾지 못했습니다.');
    const r = calcPay({ kind: emp.kind, pay: body.pay ?? emp.pay, nontax: body.nontax ?? emp.nontax, dependents: emp.dependents, children: emp.children, insured: emp.insured, days: body.days, taxOverride: body.tax_override ?? null });
    r.nontax = emp.kind === 'regular' ? int(body.nontax ?? emp.nontax, 0) : 0;
    r.pay_date = str(body.pay_date, 10);
    let run = s.payruns.find(p => p.ym === ym && p.employee_id === emp.id);
    if (!run) { run = { id: nextId(s), ym, employee_id: emp.id }; s.payruns.push(run); }
    Object.assign(run, { name: emp.name, detail_json: JSON.stringify(r), gross: r.gross, deduct: r.deduct, net: r.net });
    // 급여 거래는 다시 저장해도 한 건만 남긴다.
    s.txs = s.txs.filter(t => !(t.source === 'payroll' && t.ref_id === run.id));
    const lastDay = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0)).toISOString().slice(0, 10);
    addTx(s, { date: lastDay, kind: 'purchase', partner_name: emp.name, memo: `${ym} 급여`, category: emp.kind === 'regular' || emp.kind === 'daily' ? '급여' : '외주비', supply: r.gross, vat: 0, evidence: 'none', settled: 1, source: 'payroll', ref_id: run.id });
    return run;
  }

  async function api(fullPath, method = 'GET', body = {}) {
    const [path, qs] = fullPath.split('?');
    const q = new URLSearchParams(qs || '');
    const s = await read();
    const done = async v => { await adapter.save(s); return v; };

    if (path === 'me' && method === 'GET') return { business: s.business, lastBackup: s.lastBackup, hasData: s.txs.length > 0 };
    if (path === 'business' && method === 'PUT') { s.business = cleanBusiness(body); return done({ ok: true }); }

    if (path === 'partners/check' && method === 'POST') {
      const p = s.partners.find(x => x.id === Number(body.id)) || fail('거래처를 찾지 못했습니다.');
      if (!validBizNo(p.biz_no)) fail('이 거래처의 사업자등록번호가 올바르지 않습니다.');
      const r = await lookup(p.biz_no);
      if (r.keyMissing) return r;
      const text = [r.status, r.taxType].filter(Boolean).join(' · ');
      p.status_text = text;
      p.status_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      return done({ ...r, text });
    }
    if (path === 'txs/bulk' && method === 'POST') {
      const rows = Array.isArray(body.rows) ? body.rows : [];
      if (!rows.length || rows.length > 2000) fail('한 번에 1건에서 2,000건까지 올릴 수 있습니다.');
      for (const r of rows) addTx(s, { ...clean('txs', { settled: 1, ...r }), source: 'import' });
      return done({ inserted: rows.length });
    }
    if (path === 'txs/bulk-delete' && method === 'POST') {
      const ids = new Set(Array.isArray(body.ids) ? body.ids.map(Number) : []);
      if (!ids.size) fail('지울 거래를 고르세요.');
      s.txs = s.txs.filter(t => !ids.has(t.id));
      return done({ deleted: ids.size });
    }

    if (path === 'invoices' && method === 'GET') return [...s.invoices].sort(SORT.invoices);
    if (path === 'invoices' && method === 'POST') { const v = saveInvoice(s, body); return done(v); }
    let m = path.match(/^invoices\/(\d+)$/);
    if (m && method === 'PATCH') {
      const inv = s.invoices.find(x => x.id === Number(m[1])) || fail('찾지 못했습니다.');
      inv.nts_no = str(body.nts_no, 30);
      return done({ ok: true });
    }
    if (m && method === 'DELETE') {
      s.invoices = s.invoices.filter(x => x.id !== Number(m[1]));
      s.txs = s.txs.filter(t => !(t.source === 'invoice' && t.ref_id === Number(m[1])));
      return done({ ok: true });
    }

    if (path === 'payruns' && method === 'GET') return s.payruns.filter(r => r.ym.startsWith(q.get('year') || '')).sort(SORT.payruns);
    if (path === 'payruns' && method === 'POST') { const v = savePayrun(s, body); return done(v); }
    m = path.match(/^payruns\/(\d+)$/);
    if (m && method === 'DELETE') {
      s.payruns = s.payruns.filter(x => x.id !== Number(m[1]));
      s.txs = s.txs.filter(t => !(t.source === 'payroll' && t.ref_id === Number(m[1])));
      return done({ ok: true });
    }

    if (path === 'claims' && method === 'GET') return [...s.claims].sort(SORT.claims);
    if (path === 'claims' && method === 'POST') {
      const c = { id: nextId(s), tx_id: body.tx_id ? int(body.tx_id, 0) : null, partner_name: str(body.partner_name, 100), amount: int(body.amount, 1), memo: str(body.memo, 200), due: str(body.due, 10) };
      s.claims.push(c);
      return done(c);
    }
    m = path.match(/^claims\/(\d+)$/);
    if (m && method === 'DELETE') { s.claims = s.claims.filter(x => x.id !== Number(m[1])); return done({ ok: true }); }

    m = path.match(/^(accounts|partners|txs|employees)(?:\/(\d+))?$/);
    if (m) {
      const [, table, rowId] = m;
      if (method === 'GET' && !rowId) {
        let list = s[table];
        if (table === 'txs') {
          const from = q.get('from'), to = q.get('to');
          if (from) list = list.filter(t => t.date >= day(from));
          if (to) list = list.filter(t => t.date <= day(to));
        }
        return [...list].sort(SORT[table]);
      }
      if (method === 'POST' && !rowId) {
        if (table === 'txs') { const t = addTx(s, clean('txs', body)); return done(t); }
        const row = { id: nextId(s), created_at: today(), ...(table === 'partners' ? { status_text: '', status_at: '' } : {}), ...clean(table, body) };
        s[table].push(row);
        return done(row);
      }
      if (method === 'PUT' && rowId) {
        const row = s[table].find(x => x.id === Number(rowId)) || fail('찾지 못했습니다.');
        Object.assign(row, clean(table, body, true));
        return done(row);
      }
      if (method === 'DELETE' && rowId) { s[table] = s[table].filter(x => x.id !== Number(rowId)); return done({ ok: true }); }
    }
    return fail('없는 기능입니다.');
  }

  return {
    api,
    async exportAll() {
      const s = await read();
      s.lastBackup = today();
      await adapter.save(s);
      return s;
    },
    async importAll(data) { const s = validateBackup(data); await adapter.save(s); return s; },
    async wipe() { await adapter.clear(); },
  };
}

// shortcut: 상태 전체를 레코드 하나로 저장. 탭 두 개에서 동시에 쓰면 나중 저장이 이김, 수만 건이 넘으면 표별 저장으로 나눈다.
export function idbAdapter() {
  const open = () => new Promise((resolve, reject) => {
    const r = indexedDB.open('money-pinda', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(new Error('이 브라우저에서는 저장 공간을 쓸 수 없습니다. 시크릿 창이 아닌 일반 창에서 열어 주세요.'));
  });
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('kv', mode);
      const req = fn(tx.objectStore('kv'));
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(new Error('브라우저에 저장하지 못했습니다. 저장 공간을 확인해 주세요.')); };
    });
  };
  return {
    load: () => run('readonly', os => os.get('state')),
    save: state => run('readwrite', os => os.put(state, 'state')),
    clear: () => run('readwrite', os => os.delete('state')),
  };
}
