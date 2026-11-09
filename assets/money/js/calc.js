// 머니핀다 계산 모듈: 브라우저·Worker·테스트가 같이 쓴다. 요율이 바뀌면 RATES만 고친다.
export const RATES = {
  year: 2026,
  // 2026.7~2027.6 기준소득월액 상하한. 근로자 부담분만 적는다.
  pension: 0.0475, pensionMin: 410000, pensionMax: 6590000,
  health: 0.03595, care: 0.1314, employment: 0.009,
  simpleExemptLimit: 48000000, simpleLimit: 104000000,
  cardCredit: 0.013, cardCreditMax: 10000000, eFilingCredit: 10000,
};

export const SIMPLE_RATES = [
  { id: 'retail', name: '소매·음식점', rate: 0.15 },
  { id: 'mfg', name: '제조·농임어업·소화물 운송', rate: 0.2 },
  { id: 'lodging', name: '숙박', rate: 0.25 },
  { id: 'it', name: '건설·운수창고·정보통신·기타 서비스', rate: 0.3 },
  { id: 'pro', name: '금융보험·전문과학·사업지원·부동산', rate: 0.4 },
];

export const CATEGORIES = ['상품매입', '외주비', '임차료', '급여', '복리후생비', '여비교통비', '차량유지비', '통신비', '수도광열비', '소모품비', '접대비', '광고선전비', '지급수수료', '세금과공과', '보험료', '기타비용'];

const CATEGORY_WORDS = [
  ['임차료', /임대료|월세|임차|관리비/], ['통신비', /kt|skt|lg ?u|통신|인터넷|휴대폰|핸드폰/i],
  ['수도광열비', /전기|한전|수도|가스|도시가스/], ['차량유지비', /주유|gs칼텍스|sk에너지|s-oil|에쓰오일|현대오일|주차|하이패스|세차|정비/i],
  ['여비교통비', /택시|카카오t|ktx|srt|철도|항공|버스|톨게이트|숙박/i], ['광고선전비', /광고|네이버 ?ad|구글 ?ads?|메타|페이스북|인스타|배너|홍보/i],
  ['지급수수료', /수수료|세무|법무|pg|이니시스|토스페이|카드사|호스팅|aws|구독|cloudflare/i], ['보험료', /보험|공제회/],
  ['세금과공과', /세금|국세|지방세|과태료|4대보험|건강보험|국민연금|고용보험/], ['복리후생비', /식대|식당|커피|스타벅스|배달의민족|배민|요기요|회식|편의점/],
  ['접대비', /접대|경조|화환|선물/], ['소모품비', /다이소|문구|쿠팡|오피스|토너|소모품/], ['외주비', /외주|용역|프리랜서|3\.3/], ['급여', /급여|월급|상여/],
];

// 적요·거래처 낱말로 계정과목을 고른다. 사용자가 바꿀 수 있으므로 틀려도 데이터는 안 망가진다.
export function categorize(text, kind = 'purchase') {
  if (kind === 'sale') return '매출';
  const t = String(text || '');
  for (const [name, re] of CATEGORY_WORDS) if (re.test(t)) return name;
  return '기타비용';
}

export const won = n => Math.round(Number(n) || 0).toLocaleString('ko-KR');
const floor10 = n => Math.floor(Math.round(n * 1000) / 10000) * 10; // 부동소수 오차(25199.99…) 보정

export function validBizNo(input) {
  const d = String(input || '').replace(/\D/g, '');
  if (d.length !== 10) return false;
  const k = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let s = 0;
  for (let i = 0; i < 9; i++) s += Number(d[i]) * k[i];
  s += Math.floor(Number(d[8]) * 5 / 10);
  return (10 - (s % 10)) % 10 === Number(d[9]);
}

const INCOME_BRACKETS = [[14e6, .06, 0], [50e6, .15, 1.26e6], [88e6, .24, 5.76e6], [150e6, .35, 15.44e6], [300e6, .38, 19.94e6], [500e6, .4, 25.94e6], [1e9, .42, 35.94e6], [Infinity, .45, 65.94e6]];

export function incomeTax(base) {
  if (!(base > 0)) return 0;
  const [, r, d] = INCOME_BRACKETS.find(b => base <= b[0]);
  return Math.floor(base * r - d);
}

// 2026.1.1 이후 시작하는 사업연도 세율.
export function corpTax(base) {
  if (!(base > 0)) return 0;
  const B = [[2e8, .1, 0], [2e10, .2, 2e7], [3e11, .22, 4.2e8], [Infinity, .25, 9.42e9]];
  const [, r, d] = B.find(b => base <= b[0]);
  return Math.floor(base * r - d);
}

function wageDeduction(x) {
  const d = x <= 5e6 ? x * .7 : x <= 15e6 ? 3.5e6 + (x - 5e6) * .4 : x <= 45e6 ? 7.5e6 + (x - 15e6) * .15 : x <= 1e8 ? 12e6 + (x - 45e6) * .05 : 14.75e6 + (x - 1e8) * .02;
  return Math.min(d, 2e7);
}

function specialDeduction(x, n) {
  if (n === 1) {
    if (x <= 3e7) return 3.1e6 + x * .04;
    if (x <= 4.5e7) return 3.1e6 + x * .04 - (x - 3e7) * .05;
    if (x <= 7e7) return 3.1e6 + x * .015;
    return 3.1e6 + x * .005;
  }
  if (n === 2) {
    if (x <= 3e7) return 3.6e6 + x * .04;
    if (x <= 4.5e7) return 3.6e6 + x * .04 - (x - 3e7) * .05;
    if (x <= 7e7) return 3.6e6 + x * .02;
    return 3.6e6 + x * .01;
  }
  const extra = x > 4e7 ? (x - 4e7) * .04 : 0;
  if (x <= 3e7) return 5e6 + x * .07 + extra;
  if (x <= 4.5e7) return 5e6 + x * .07 - (x - 3e7) * .05 + extra;
  if (x <= 7e7) return 5e6 + x * .05 + extra;
  return 5e6 + x * .03 + extra;
}

function wageCreditLimit(x) {
  if (x <= 33e6) return 740000;
  if (x <= 7e7) return Math.max(740000 - (x - 33e6) * .008, 660000);
  if (x <= 12e7) return Math.max(660000 - (x - 7e7) * .5, 500000);
  return Math.max(500000 - (x - 12e7) * .5, 200000);
}

// shortcut: 간이세액표 산식 근사라 표와 몇 % 차이 날 수 있음. 표 원본을 넣으면 교체. 화면에서 직접 고칠 수 있다.
export function estimateWageTax(monthlyTaxable, dependents = 1, children = 0) {
  const x = monthlyTaxable * 12;
  if (monthlyTaxable < 1060000) return 0; // 표의 시작 구간 아래는 세액 없음
  const n = Math.max(1, Math.floor(dependents) || 1);
  const pensionBase = Math.min(Math.max(monthlyTaxable, RATES.pensionMin), RATES.pensionMax);
  const earned = x - wageDeduction(x);
  const base = earned - 1.5e6 * n - pensionBase * .045 * 12 - specialDeduction(x, n);
  const tax = incomeTax(base);
  const credit = Math.min(tax <= 1.3e6 ? tax * .55 : 715000 + (tax - 1.3e6) * .3, wageCreditLimit(x));
  const monthly = Math.max(0, tax - credit) / 12;
  const c = Math.max(0, Math.floor(children) || 0);
  const childOff = c === 0 ? 0 : c === 1 ? 12500 : c === 2 ? 29160 : 29160 + (c - 2) * 25000;
  return floor10(Math.max(0, monthly - childOff));
}

// kind: regular(정규직) daily(일용직, pay는 일급) biz(3.3%) other(8.8%, 필요경비 60% 기준)
export function calcPay({ kind = 'regular', pay = 0, nontax = 0, dependents = 1, children = 0, days = 1, insured = 1, taxOverride = null }) {
  pay = Math.max(0, Number(pay) || 0);
  const r = { kind, gross: pay, pension: 0, health: 0, care: 0, employment: 0, incomeTax: 0, localTax: 0 };
  if (kind === 'daily') {
    days = Math.max(1, Number(days) || 1);
    r.gross = pay * days;
    const dayTax = Math.max(0, pay - 150000) * .06 * .45;
    r.incomeTax = dayTax < 1000 ? 0 : floor10(dayTax) * days;
    r.employment = insured ? floor10(r.gross * RATES.employment) : 0;
  } else if (kind === 'biz') {
    r.incomeTax = floor10(pay * .03);
  } else if (kind === 'other') {
    r.incomeTax = floor10(pay * .4 * .2);
  } else {
    const taxable = Math.max(0, pay - (Number(nontax) || 0));
    if (insured) {
      const base = Math.min(Math.max(taxable, RATES.pensionMin), RATES.pensionMax);
      r.pension = floor10(base * RATES.pension);
      r.health = floor10(taxable * RATES.health);
      r.care = floor10(r.health * RATES.care);
      r.employment = floor10(taxable * RATES.employment);
    }
    r.incomeTax = estimateWageTax(taxable, dependents, children);
  }
  if (taxOverride !== null && taxOverride !== '' && Number(taxOverride) >= 0) r.incomeTax = Number(taxOverride);
  r.localTax = floor10(r.incomeTax * .1);
  r.deduct = r.pension + r.health + r.care + r.employment + r.incomeTax + r.localTax;
  r.net = r.gross - r.deduct;
  return r;
}

const DEDUCTIBLE = new Set(['tax', 'card', 'cash']);

export function isDeductible(t) {
  return t.kind === 'purchase' && DEDUCTIBLE.has(t.evidence) && t.category !== '접대비';
}

// 일반·간이·법인 부가세 추정치. 과세기간은 호출하는 쪽에서 잘라 넘긴다.
export function vatSummary(txs, { taxType = 'general', simpleRate = 0.3, annualSales = null, finalReturn = true, extraCardCredit = true } = {}) {
  const s = { salesSupply: 0, salesVat: 0, cardSales: 0, purchSupply: 0, purchVat: 0, deductVat: 0, nonDeductVat: 0, purchGrossEvid: 0, nonDeductItems: [] };
  for (const t of txs) {
    const sup = Number(t.supply) || 0, v = Number(t.vat) || 0;
    if (t.kind === 'sale') {
      s.salesSupply += sup; s.salesVat += v;
      if (t.evidence === 'card' || t.evidence === 'cash') s.cardSales += sup + v;
    } else {
      s.purchSupply += sup; s.purchVat += v;
      if (isDeductible(t)) { s.deductVat += v; s.purchGrossEvid += sup + v; }
      else if (v) { s.nonDeductVat += v; s.nonDeductItems.push(t); }
    }
  }
  const cardCredit = (taxType === 'corp' || !extraCardCredit) ? 0 : Math.min(Math.floor(s.cardSales * RATES.cardCredit), RATES.cardCreditMax);
  const eFile = finalReturn ? RATES.eFilingCredit : 0;
  if (taxType === 'simple') {
    const gross = s.salesSupply + s.salesVat;
    const yearly = annualSales === null ? gross : annualSales;
    const taxBase = Math.floor(gross * simpleRate * .1);
    const purchCredit = Math.floor(s.purchGrossEvid * .005);
    const payable = Math.max(0, taxBase - purchCredit - cardCredit - eFile);
    const exempt = yearly < RATES.simpleExemptLimit;
    return { ...s, taxType, gross, taxBase, purchCredit, cardCredit, eFile, exempt, payable: exempt ? 0 : payable };
  }
  const payable = s.salesVat - s.deductVat - cardCredit - eFile;
  // 신용카드 발행공제와 전자신고공제는 환급을 만들지 않는다.
  const floor = Math.min(s.salesVat - s.deductVat, 0);
  return { ...s, taxType, cardCredit, eFile, payable: Math.max(payable, floor) };
}

export function vatPeriod(year, half, taxType = 'general') {
  if (taxType === 'simple') return { from: `${year}-01-01`, to: `${year}-12-31`, due: `${year + 1}-01-25`, label: `${year}년 연간 (간이)` };
  return half === 1
    ? { from: `${year}-01-01`, to: `${year}-06-30`, due: `${year}-07-25`, label: `${year}년 1기 확정` }
    : { from: `${year}-07-01`, to: `${year}-12-31`, due: `${year + 1}-01-25`, label: `${year}년 2기 확정` };
}

// 거래에서 복식부기 분개를 만든다. 차변·대변 합이 항상 같아야 한다(테스트로 확인).
// shortcut: 외상 정산일을 따로 분개하지 않고 거래일 기준으로 처리. 기말 잔액은 맞지만 기중 흐름은 단순화됨, 현금흐름표가 필요하면 정산 분개 추가.
export function journal(txs, accounts = []) {
  const entries = [];
  const put = (date, memo, lines) => entries.push({ date, memo, lines });
  for (const a of accounts) {
    if (Number(a.opening)) put(String(a.created_at || '').slice(0, 10) || '1970-01-01', `기초잔액 ${a.name}`, [{ acct: '보통예금', dr: Number(a.opening), cr: 0 }, { acct: '자본금', dr: 0, cr: Number(a.opening) }]);
  }
  for (const t of txs) {
    const sup = Number(t.supply) || 0, v = Number(t.vat) || 0, total = sup + v;
    const memo = [t.partner_name, t.memo].filter(Boolean).join(' · ');
    if (t.kind === 'sale') {
      const debit = t.settled ? '보통예금' : '외상매출금';
      const lines = [{ acct: debit, dr: total, cr: 0 }, { acct: '매출', dr: 0, cr: sup }];
      if (v) lines.push({ acct: '부가세예수금', dr: 0, cr: v });
      put(t.date, memo, lines);
    } else {
      const credit = t.settled ? '보통예금' : '미지급금';
      const lines = [{ acct: t.category || '기타비용', dr: sup, cr: 0 }];
      if (v) lines.push(isDeductible(t) ? { acct: '부가세대급금', dr: v, cr: 0 } : { acct: t.category || '기타비용', dr: v, cr: 0 });
      lines.push({ acct: credit, dr: 0, cr: total });
      put(t.date, memo, lines);
    }
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

export function trialBalance(entries) {
  const m = new Map();
  for (const e of entries) for (const l of e.lines) {
    const r = m.get(l.acct) || { acct: l.acct, dr: 0, cr: 0 };
    r.dr += l.dr; r.cr += l.cr; m.set(l.acct, r);
  }
  return [...m.values()];
}

const ASSETS = new Set(['보통예금', '외상매출금', '부가세대급금']);
const LIABS = new Set(['미지급금', '부가세예수금']);

export function statements(tb) {
  const bal = n => { const r = tb.find(x => x.acct === n); return r ? r : { dr: 0, cr: 0 }; };
  const revenue = bal('매출').cr - bal('매출').dr;
  const expenses = tb.filter(r => r.acct !== '매출' && r.acct !== '자본금' && !ASSETS.has(r.acct) && !LIABS.has(r.acct)).map(r => ({ acct: r.acct, amount: r.dr - r.cr }));
  const expense = expenses.reduce((s, r) => s + r.amount, 0);
  const assets = tb.filter(r => ASSETS.has(r.acct)).map(r => ({ acct: r.acct, amount: r.dr - r.cr }));
  const liabilities = tb.filter(r => LIABS.has(r.acct)).map(r => ({ acct: r.acct, amount: r.cr - r.dr }));
  const capital = bal('자본금').cr - bal('자본금').dr;
  const profit = revenue - expense;
  return { revenue, expense, expenses, profit, assets, liabilities, capital, totalAssets: assets.reduce((s, r) => s + r.amount, 0), totalLiab: liabilities.reduce((s, r) => s + r.amount, 0) };
}

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  const s = String(text).replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(v => v.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some(v => v.trim() !== '')) rows.push(row);
  return rows;
}

const num = v => Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0;
const isoDate = v => {
  const m = String(v || '').match(/(\d{4})[-./년\s]*(\d{1,2})[-./월\s]*(\d{1,2})/) || String(v || '').match(/^(\d{4})(\d{2})(\d{2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
};
const FIELD = {
  date: /작성일자|거래일시|거래일자|승인일자|일자|날짜/, partner: /공급받는자.*상호|공급자.*상호|상호|거래처|가맹점|기재내용|받는분|보낸분/,
  supply: /공급가액/, vat: /세액|부가세/, total: /합계금액|승인금액|이용금액|결제금액|금액/, memo: /품목|적요|내용|메모|비고/,
  deposit: /입금/, withdraw: /출금/,
};

// 홈택스·카드사·은행 CSV 머리글을 찾아 거래로 바꾼다. 은행처럼 입금·출금 칸이 있으면 그 칸이 종류를 정한다.
export function rowsToTxs(rows, { kind = 'purchase', evidence = 'none' } = {}) {
  const head = rows.findIndex(r => r.some(c => FIELD.date.test(c)));
  if (head < 0) throw new Error('날짜 칸을 찾지 못했습니다. 첫 줄에 일자·상호·금액 머리글이 있는 CSV를 올려 주세요.');
  const h = rows[head].map(c => c.trim());
  const at = re => h.findIndex(c => re.test(c));
  const col = Object.fromEntries(Object.entries(FIELD).map(([k, re]) => [k, at(re)]));
  const out = [], skipped = [];
  for (const r of rows.slice(head + 1)) {
    const date = isoDate(r[col.date]);
    const inAmt = col.deposit >= 0 ? num(r[col.deposit]) : 0;
    const outAmt = col.withdraw >= 0 ? num(r[col.withdraw]) : 0;
    let supply = col.supply >= 0 ? num(r[col.supply]) : 0;
    let vat = col.vat >= 0 ? num(r[col.vat]) : 0;
    let k = kind;
    if (inAmt || outAmt) { k = inAmt ? 'sale' : 'purchase'; supply = inAmt || outAmt; vat = 0; }
    else if (!supply) {
      const total = col.total >= 0 ? num(r[col.total]) : 0;
      if (evidence === 'card' || evidence === 'cash' || evidence === 'tax') { supply = Math.round(total / 1.1); vat = total - supply; }
      else supply = total;
    }
    if (!date || (!supply && !vat)) { skipped.push(r); continue; }
    const partner_name = col.partner >= 0 ? String(r[col.partner] || '').trim() : '';
    const memo = col.memo >= 0 && col.memo !== col.partner ? String(r[col.memo] || '').trim() : '';
    out.push({ date, kind: k, partner_name, memo, supply, vat, evidence: (inAmt || outAmt) ? 'none' : evidence, category: categorize(`${partner_name} ${memo}`, k), settled: 1 });
  }
  return { txs: out, skipped: skipped.length };
}

export function toCsv(rows) {
  const cell = v => {
    let s = String(v ?? '');
    // 엑셀 수식 주입 방지
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d[\d,.]*$/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
}
