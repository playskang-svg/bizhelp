import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, emptyState, validateBackup } from '../../assets/money/js/store.js';
import { encodeShare, decodeShare } from '../../assets/money/js/share.js';

function mem(lookup = async () => ({ status: '계속사업자', taxType: '일반' })) {
  let data = null;
  const adapter = {
    load: async () => (data ? structuredClone(data) : null),
    save: async s => { data = structuredClone(s); },
    clear: async () => { data = null; },
  };
  return { ...createStore(adapter, lookup), raw: () => data };
}

test('처음에는 빈 장부, 읽기만 해서는 저장하지 않음', async () => {
  const s = mem();
  assert.deepEqual(await s.api('txs'), []);
  assert.equal((await s.api('me')).hasData, false);
  assert.equal(s.raw(), null);
});

test('거래 입력·기간 조회·수정·삭제와 검증', async () => {
  const s = mem();
  const t = await s.api('txs', 'POST', { date: '2026-03-02', kind: 'sale', supply: 100, vat: 10, evidence: 'tax', settled: 0 });
  await s.api('txs', 'POST', { date: '2026-04-02', kind: 'purchase', supply: 50 });
  assert.equal((await s.api('txs?from=2026-04-01&to=2026-04-30')).length, 1);
  await assert.rejects(s.api('txs', 'POST', { date: 'nope' }));
  await assert.rejects(s.api('txs', 'POST', { kind: 'sale' }));
  const u = await s.api(`txs/${t.id}`, 'PUT', { memo: 'x', biz_id: 9, source: 'hack' });
  assert.equal(u.memo, 'x');
  assert.equal(u.source, 'manual');
  assert.equal(u.biz_id, undefined);
  assert.deepEqual((await s.api('txs')).map(x => x.date), ['2026-04-02', '2026-03-02']);
  await s.api(`txs/${t.id}`, 'DELETE');
  assert.equal((await s.api('txs')).length, 1);
});

test('대량 등록·삭제 범위', async () => {
  const s = mem();
  await s.api('txs/bulk', 'POST', { rows: [{ date: '2026-01-01', kind: 'sale', supply: 1 }, { date: '2026-01-02', kind: 'sale', supply: 2 }] });
  const list = await s.api('txs');
  assert.equal(list.length, 2);
  assert.ok(list.every(t => t.source === 'import' && t.settled === 1));
  await assert.rejects(s.api('txs/bulk', 'POST', { rows: [] }));
  await s.api('txs/bulk-delete', 'POST', { ids: [list[0].id] });
  assert.equal((await s.api('txs')).length, 1);
});

test('세금계산서: 번호 검증, 받을 돈 반영, 삭제 시 함께 제거', async () => {
  const s = mem();
  await assert.rejects(s.api('invoices', 'POST', { issue_date: '2026-03-05', partner: { name: 'B', biz_no: '1111111111' }, items: [{ name: 'a', qty: 1, price: 1 }] }));
  const inv = await s.api('invoices', 'POST', { issue_date: '2026-03-05', partner: { name: 'B', biz_no: '2208162517' }, items: [{ name: '품목', qty: 2, price: 50000 }] });
  assert.deepEqual([inv.supply, inv.vat], [100000, 10000]);
  const tx = (await s.api('txs')).find(t => t.source === 'invoice');
  assert.equal(tx.settled, 0);
  await s.api(`invoices/${inv.id}`, 'PATCH', { nts_no: '123' });
  assert.equal((await s.api('invoices'))[0].nts_no, '123');
  await s.api(`invoices/${inv.id}`, 'DELETE');
  assert.equal((await s.api('txs')).length, 0);
});

test('급여: 다시 저장해도 거래 1건, 취소 시 제거', async () => {
  const s = mem();
  const e = await s.api('employees', 'POST', { name: '김직원', kind: 'regular', pay: 3000000, nontax: 200000, dependents: 1, children: 0, insured: 1, active: 1 });
  await assert.rejects(s.api('payruns', 'POST', { ym: '2026-3', employee_id: e.id }));
  await assert.rejects(s.api('payruns', 'POST', { ym: '2026-03', employee_id: 9999 }));
  const r1 = await s.api('payruns', 'POST', { ym: '2026-03', employee_id: e.id, pay_date: '2026-03-25' });
  const r2 = await s.api('payruns', 'POST', { ym: '2026-03', employee_id: e.id, tax_override: 1000 });
  assert.equal(r1.id, r2.id);
  assert.equal(JSON.parse(r2.detail_json).incomeTax, 1000);
  const pay = (await s.api('txs')).filter(t => t.source === 'payroll');
  assert.equal(pay.length, 1);
  assert.equal(pay[0].date, '2026-03-31');
  assert.equal((await s.api('payruns?year=2026')).length, 1);
  assert.equal((await s.api('payruns?year=2025')).length, 0);
  await s.api(`payruns/${r1.id}`, 'DELETE');
  assert.equal((await s.api('txs')).length, 0);
});

test('거래처 상태 확인은 번호만 보내고 결과를 저장', async () => {
  const seen = [];
  const s = mem(async no => { seen.push(no); return { status: '계속사업자', taxType: '일반과세자' }; });
  const p = await s.api('partners', 'POST', { name: '가나다', biz_no: '220-81-62517', ceo: '대표', address: '서울' });
  const r = await s.api('partners/check', 'POST', { id: p.id });
  assert.deepEqual(seen, ['2208162517']);
  assert.equal(r.text, '계속사업자 · 일반과세자');
  assert.equal((await s.api('partners'))[0].status_text, '계속사업자 · 일반과세자');
});

test('사업장 설정 검증', async () => {
  const s = mem();
  await assert.rejects(s.api('business', 'PUT', { biz_no: '1234567890' }));
  await s.api('business', 'PUT', { name: 'A', biz_no: '2208162517', tax_type: 'simple', simple_rate: 0.15 });
  const b = (await s.api('me')).business;
  assert.deepEqual([b.name, b.tax_type, b.simple_rate], ['A', 'simple', 0.15]);
});

test('백업 왕복, 번호 이어 쓰기, 잘못된 파일이면 기존 자료 유지', async () => {
  const s = mem();
  await s.api('business', 'PUT', { name: 'A' });
  const e = await s.api('employees', 'POST', { name: '김', kind: 'regular', pay: 1000, nontax: 0, dependents: 1, children: 0, insured: 0, active: 1 });
  await s.api('payruns', 'POST', { ym: '2026-01', employee_id: e.id });
  await s.api('claims', 'POST', { amount: 100, partner_name: 'X' });
  const dump = await s.exportAll();
  assert.ok(dump.lastBackup);

  const other = mem();
  await other.importAll(JSON.parse(JSON.stringify(dump)));
  assert.equal((await other.api('employees')).length, 1);
  assert.equal((await other.api('payruns?year=2026')).length, 1);
  assert.equal((await other.api('claims')).length, 1);
  const before = (await other.api('txs')).map(t => t.id);
  const next = await other.api('txs', 'POST', { date: '2026-02-01', kind: 'sale', supply: 1 });
  assert.ok(!before.includes(next.id), '번호 충돌 없음');

  await assert.rejects(other.importAll({ nope: 1 }));
  await assert.rejects(other.importAll({ business: {}, txs: [{ id: 1, date: 'bad' }] }));
  await assert.rejects(other.importAll({ business: {}, invoices: [{ id: 1, issue_date: '2026-01-01', partner_json: '{bad' }] }));
  assert.equal((await other.api('employees')).length, 1);
});

test('백업 파일의 낯선 칸은 버린다', () => {
  const s = validateBackup({ ...emptyState(), evil: 1, txs: [{ id: 3, date: '2026-01-01', kind: 'sale', supply: 1, source: 'hack', extra: 'x' }] });
  assert.equal(s.evil, undefined);
  assert.equal(s.txs[0].source, 'manual');
  assert.equal(s.txs[0].extra, undefined);
  assert.equal(s.seq, 4);
});

test('전체 삭제', async () => {
  const s = mem();
  await s.api('txs', 'POST', { date: '2026-01-01', kind: 'sale', supply: 1 });
  await s.wipe();
  assert.equal(s.raw(), null);
  assert.equal((await s.api('txs')).length, 0);
});

test('공유 링크: 한글 왕복, URL 안전 문자', () => {
  const o = { biz: '가나다 상사', name: '김<b>직원', net: 2680700, memo: '한글 ✓ & "따옴표"' };
  const e = encodeShare(o);
  assert.match(e, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeShare(e), o);
  assert.throws(() => decodeShare('@@@'));
});
