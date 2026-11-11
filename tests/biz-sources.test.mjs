// 사업자 정보 자료원: 근로복지공단 CSV 정리, 금융위 기업기본정보 응답 고르기
import test from 'node:test';
import assert from 'node:assert/strict';
import { siteFromCols, mergeSites, isCorpBno } from '../scripts/build-ins-db.mjs';
import { nameVariants, pickCorp } from '../src/api/biz-corp.mjs';
import { parseCsvLine } from '../scripts/build-biz-db.mjs';

const line = (o) => parseCsvLine(['1', '0', o.name, '7238', o.addr, '74100', '업종A', o.d1, o.d2, o.w1, o.w2, o.s1, o.s2, o.bno, '10013842950', '74100', '업종B'].map((v) => (String(v).includes(',') ? `"${v}"` : v)).join(','));

test('근로복지공단: 행 → 사업장, 같은 사업자번호는 합친다', () => {
  const a = siteFromCols(line({ name: '명인명품수선,세탁', addr: '서울 종로구 창신길 54', d1: '2021-07-01', d2: '2020-01-01', w1: 2, w2: 3, s1: '계속', s2: '계속', bno: '2808601671' }));
  assert.equal(a.name, '명인명품수선,세탁');
  assert.equal(a.est, '20200101');
  assert.equal(a.workers, 3);
  assert.equal(a.ind, '업종B');
  const b = siteFromCols(line({ name: '지점', addr: '부산', d1: '2019-05-01', d2: '', w1: 10, w2: 0, s1: '계속', s2: '', bno: '280-86-01671' }));
  const c = siteFromCols(line({ name: '없어진곳', addr: '대구', d1: '2010-01-01', d2: '', w1: 50, w2: 0, s1: '소멸', s2: '', bno: '2808601671' }));
  const m = [a, b, c].reduce((p, s) => mergeSites(p, s), null);
  assert.equal(m.name, '지점'); // 계속 중이고 근로자가 가장 많은 사업장
  assert.equal(m.total, 13); // 소멸 사업장은 합계에서 뺀다
  assert.equal(m.sites, 3);
  assert.equal(m.est, '20100101');
  assert.equal(siteFromCols(line({ name: 'x', addr: '', d1: '', d2: '', w1: 0, w2: 0, s1: '', s2: '', bno: '12345' })), null);
});

test('법인 사업자번호: 가운데 두 자리 81~88', () => {
  assert.equal(isCorpBno('2808601671'), true);
  assert.equal(isCorpBno('1071384295'), false);
  assert.equal(isCorpBno('1078900000'), false);
});

test('금융위 기업기본정보: 상호 표기 후보와 사업자번호 일치 항목', () => {
  assert.deepEqual(nameVariants(['주식회사 에어온', '', null]), ['주식회사 에어온', '에어온', '에어온 주식회사', '(주)에어온']);
  assert.deepEqual(nameVariants(['에어온', '에어온']), ['에어온']);
  const items = [
    { bzno: '1112233333', corpNm: '에어온', basDt: '20261101' },
    { bzno: '2808601671', corpNm: '주식회사 에어온', enpRprFnm: '구자균', basDt: '20250101', enpEmpeCnt: '0' },
    { bzno: '2808601671', corpNm: '주식회사 에어온', enpRprFnm: '구자균', basDt: '20261101', enpEmpeCnt: '12', enpHmpgUrl: 'www.example.com', smenpYn: 'Y', crno: '1311110000000', enpEstbDt: '20200601' },
  ];
  const c = pickCorp(items, '2808601671');
  assert.equal(c.asOf, '20261101');
  assert.equal(c.employees, 12);
  assert.equal(c.homepage, 'http://www.example.com');
  assert.equal(c.sme, true);
  assert.equal(pickCorp(items[0], '2808601671'), null);
});
