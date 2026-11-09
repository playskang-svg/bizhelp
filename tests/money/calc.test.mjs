import test from 'node:test';
import assert from 'node:assert/strict';
import { validBizNo, incomeTax, corpTax, estimateWageTax, calcPay, vatSummary, journal, trialBalance, statements, parseCsv, rowsToTxs, categorize, toCsv } from '../../assets/money/js/calc.js';

test('사업자번호 검증', () => {
  assert.equal(validBizNo('220-81-62517'), true);
  assert.equal(validBizNo('2208162518'), false);
  assert.equal(validBizNo('123'), false);
});

test('종합소득세 세율 구간 경계', () => {
  assert.equal(incomeTax(0), 0);
  assert.equal(incomeTax(14e6), 840000);
  assert.equal(incomeTax(50e6), 6240000);
  assert.equal(incomeTax(88e6), 15360000);
  assert.equal(incomeTax(1e9), 384060000);
});

test('법인세 2026 세율', () => {
  assert.equal(corpTax(2e8), 2e7);
  assert.equal(corpTax(3e8), 4e7);
});

test('간이세액 추정이 공개된 표 값과 가깝다', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) / b < 0.03, `${a} vs ${b}`);
  near(estimateWageTax(2e6, 1), 19520);
  near(estimateWageTax(3e6, 2), 42700);
  assert.equal(estimateWageTax(1e6, 1), 0);
});

test('급여 계산 합계와 유형별 세액', () => {
  const p = calcPay({ pay: 3000000, nontax: 200000, dependents: 1 });
  assert.equal(p.net, p.gross - p.deduct);
  assert.equal(p.pension, 133000);
  assert.equal(p.health, 100660);
  assert.equal(p.employment, 25200);
  assert.equal(calcPay({ kind: 'biz', pay: 1000000 }).incomeTax + calcPay({ kind: 'biz', pay: 1000000 }).localTax, 33000);
  assert.equal(calcPay({ kind: 'other', pay: 1000000 }).incomeTax, 80000);
  // 일급 15만 원 이하는 소득세 없음, 초과분은 6%×45%
  assert.equal(calcPay({ kind: 'daily', pay: 150000, insured: 0 }).incomeTax, 0);
  assert.equal(calcPay({ kind: 'daily', pay: 200000, days: 2, insured: 0 }).incomeTax, 2700);
  assert.equal(calcPay({ pay: 3000000, taxOverride: 12345 }).incomeTax, 12345);
  assert.equal(calcPay({ pay: 3000000, taxOverride: 0 }).incomeTax, 0);
});

const sale = { kind: 'sale', supply: 1000000, vat: 100000, evidence: 'tax', settled: 1, date: '2026-01-02' };
const buy = { kind: 'purchase', supply: 200000, vat: 20000, evidence: 'tax', category: '소모품비', settled: 0, date: '2026-01-03' };
const gift = { kind: 'purchase', supply: 100000, vat: 10000, evidence: 'card', category: '접대비', settled: 1, date: '2026-01-04' };

test('일반과세 부가세: 접대비 불공제', () => {
  const v = vatSummary([sale, buy, gift], { finalReturn: false });
  assert.equal(v.deductVat, 20000);
  assert.equal(v.nonDeductVat, 10000);
  assert.equal(v.payable, 80000);
});

test('공제가 환급을 만들지 않고 매입초과 환급은 남는다', () => {
  const card = { ...sale, evidence: 'card', supply: 100000, vat: 10000 };
  const v = vatSummary([card, buy], { finalReturn: true });
  assert.equal(v.payable, -10000);
  const w = vatSummary([{ ...sale, supply: 100, vat: 10 }], { finalReturn: true });
  assert.equal(w.payable, 0);
});

test('간이과세: 4,800만 미만 면제, 이상이면 납부', () => {
  const low = vatSummary([{ ...sale, supply: 10e6, vat: 1e6 }], { taxType: 'simple', simpleRate: .15, finalReturn: false });
  assert.equal(low.exempt, true);
  assert.equal(low.payable, 0);
  const hi = vatSummary([{ ...sale, supply: 50e6, vat: 5e6 }], { taxType: 'simple', simpleRate: .15, finalReturn: false });
  assert.equal(hi.payable, 825000);
});

test('분개 차대 일치, 재무제표 맞물림', () => {
  const entries = journal([sale, buy, gift], [{ name: 'A', opening: 500000, created_at: '2026-01-01' }]);
  for (const e of entries) {
    assert.equal(e.lines.reduce((s, l) => s + l.dr, 0), e.lines.reduce((s, l) => s + l.cr, 0));
  }
  const st = statements(trialBalance(entries));
  assert.equal(st.revenue, 1000000);
  assert.equal(st.expense, 310000);
  assert.equal(st.totalAssets, st.totalLiab + st.capital + st.profit);
});

test('CSV: 따옴표·쉼표, 홈택스형, 은행형', () => {
  assert.deepEqual(parseCsv('a,"b,""c"""\r\n1,2\n'), [['a', 'b,"c"'], ['1', '2']]);
  const hometax = rowsToTxs(parseCsv('작성일자,상호,공급가액,세액,품목명\n2026-03-01,"(주)가나, 다",100000,10000,토너\n,,,,\n'), { kind: 'purchase', evidence: 'tax' });
  assert.equal(hometax.txs.length, 1);
  assert.equal(hometax.txs[0].partner_name, '(주)가나, 다');
  assert.equal(hometax.txs[0].category, '소모품비');
  const bank = rowsToTxs(parseCsv('거래일시,입금,출금,적요\n2026.03.02,50000,0,이체\n2026.03.03,0,"1,200",수수료\n'));
  assert.equal(bank.txs[0].kind, 'sale');
  assert.equal(bank.txs[1].kind, 'purchase');
  assert.equal(bank.txs[1].supply, 1200);
  const card = rowsToTxs(parseCsv('승인일자,가맹점명,승인금액\n20260304,스타벅스,11000\n'), { evidence: 'card' });
  assert.deepEqual([card.txs[0].date, card.txs[0].supply, card.txs[0].vat, card.txs[0].category], ['2026-03-04', 10000, 1000, '복리후생비']);
  assert.throws(() => rowsToTxs([['x']]));
});

test('분류·CSV 내보내기 수식 차단', () => {
  assert.equal(categorize('KT 인터넷'), '통신비');
  assert.equal(categorize('뭔가', 'sale'), '매출');
  assert.ok(toCsv([['=1+1', '-500', 'a,b']]).includes(`'=1+1,-500,"a,b"`));
});
