import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQueue, isQuiet, gapOk, pickNext, GAP_MIN } from './threads-post.mjs';

test('queue alternates both sites and every item has hook, reply, https url', () => {
  const q = buildQueue();
  assert.ok(q.length >= 40);
  assert.match(q[0].url, /^https:\/\/bizhelp\.kr\//);
  assert.match(q[1].url, /^https:\/\/on\.bizhelp\.kr\//);
  for (const x of q) assert.ok(x.hook && x.reply && x.url.startsWith('https://'));
});

test('quiet hours are 01:00-06:59 KST', () => {
  const kst = (h, m = 0) => new Date(Date.UTC(2026, 9, 28, (h + 15) % 24, m));
  assert.equal(isQuiet(kst(0, 59)), false);
  assert.equal(isQuiet(kst(1, 0)), true);
  assert.equal(isQuiet(kst(6, 59)), true);
  assert.equal(isQuiet(kst(7, 0)), false);
});

test('72-minute gap', () => {
  const now = new Date('2026-10-28T12:00:00Z');
  assert.equal(gapOk(null, now), true);
  assert.equal(gapOk(new Date(now - (GAP_MIN - 1) * 60_000), now), false);
  assert.equal(gapOk(new Date(now - GAP_MIN * 60_000), now), true);
});

test('pickNext skips hooks already posted, ignoring whitespace', () => {
  const q = [{ hook: 'a b\nc' }, { hook: 'd' }];
  assert.equal(pickNext(q, ['ab c']).hook, 'd');
  assert.equal(pickNext(q, ['abc', 'd']), null);
});
