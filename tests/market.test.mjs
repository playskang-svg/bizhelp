// 장바구니 물가 요약: 품목당 한 줄(상품 등급 우선), 평년 대비 등락률, 대표 품목 고르기
import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeBasket } from '../src/api/market.mjs';

const k = (item_name, kind_name, rank, dpr1, dpr7, dpr6 = '-') => ({ item_name, kind_name, rank, unit: '1kg', dpr1, dpr3: '-', dpr5: '-', dpr6, dpr7 });

test('분류별 평균 등락과 대표 품목', () => {
  const s = summarizeBasket({
    100: [k('쌀', '20kg(20kg)', '상품', '60,000', '50,000', '66,000'), k('쌀', '20kg(햅쌀)(20kg)', '상품', '-', '-')],
    200: [k('배추', '가을(1포기)', '중품', '2,000', '2,000'), k('배추', '가을(1포기)', '상품', '3,000', '2,000'), k('무', '가을(1개)', '상품', '1,800', '2,000')],
  });
  assert.deepEqual(s.cats.map((c) => [c.name, c.count, c.vsAvg]), [['쌀·곡물', 1, 20], ['채소', 2, 20]]);
  const cabbage = s.basket.find((x) => x.name === '배추');
  assert.equal(cabbage.price, 3000); // 상품 등급
  assert.equal(cabbage.vsAvg, 50);
  assert.equal(s.basket.find((x) => x.name === '쌀').vsYear, -9.1);
  assert.equal(s.risers[0].name, '배추');
  assert.equal(s.fallers[0].name, '무');
  assert.equal(s.cats[1].up, 1);
  assert.equal(s.cats[1].down, 1);
});
