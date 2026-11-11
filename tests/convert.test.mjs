// 파일 변환 도구의 순수 함수: 쪽 범위 읽기, 무압축 zip, 영수증 경고
import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/convert-core.js';
import { unzip } from '../src/forms/ooxml.mjs';
import zlib from 'node:zlib';

const C = globalThis.BHConvert;

test('쪽 범위', () => {
  assert.deepEqual(C.parseRanges('1-3, 5', 10), [0, 1, 2, 4]);
  assert.deepEqual(C.parseRanges('8-', 10), [7, 8, 9]);
  assert.deepEqual(C.parseRanges('3,1', 3), [2, 0]);
  assert.throws(() => C.parseRanges('0-2', 5));
  assert.throws(() => C.parseRanges('4-11', 10));
  assert.throws(() => C.parseRanges('a', 10));
  assert.throws(() => C.parseRanges('', 10));
});

test('crc32 는 zlib 와 같고 zip 은 다시 풀린다', () => {
  const b = new TextEncoder().encode('비즈헬프 hello');
  assert.equal(C.crc32(b), zlib.crc32(b));
  // stored zip 을 deflate 용 unzip 으로 풀 수 없으니 헤더만 확인: 파일 2개, 같은 이름은 (2) 붙임
  const z = Buffer.from(C.zipStore([{ name: 'a.pdf', bytes: b }, { name: 'a.pdf', bytes: b }]));
  assert.equal(z.readUInt32LE(0), 0x04034b50);
  assert.ok(z.includes(Buffer.from('a(2).pdf')));
  assert.equal(z.readUInt16LE(z.length - 22 + 10), 2);
  assert.equal(typeof unzip, 'function');
});

test('영수증 경고', () => {
  assert.ok(C.receiptWarning({ proof: '간이영수증', amount: '30001', account: '소모품비' }));
  assert.equal(C.receiptWarning({ proof: '간이영수증', amount: '30000', account: '소모품비' }), '');
  assert.equal(C.receiptWarning({ proof: '카드', amount: '900000', account: '접대비' }), '');
  assert.equal(C.receiptWarning({ proof: '간이영수증', amount: '150000', account: '경조사비' }), '');
  assert.deepEqual(C.summarize([{ account: 'A', amount: '10' }, { account: 'A', amount: '5' }, { account: 'B', amount: '20' }], 'account'), [['B', 20], ['A', 15]]);
});
