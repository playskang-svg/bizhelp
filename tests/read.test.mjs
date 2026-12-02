import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAllowed } from '../src/api/read.mjs';

const h = (o) => new Headers(o);
test('액자 허용 판단: XFO·CSP frame-ancestors', () => {
  assert.equal(frameAllowed(h({})), true);
  assert.equal(frameAllowed(h({ 'x-frame-options': 'SAMEORIGIN' })), false);
  assert.equal(frameAllowed(h({ 'x-frame-options': 'DENY' })), false);
  assert.equal(frameAllowed(h({ 'content-security-policy': "default-src 'self'; frame-ancestors 'self'" })), false);
  assert.equal(frameAllowed(h({ 'content-security-policy': 'frame-ancestors *' })), true);
  assert.equal(frameAllowed(h({ 'content-security-policy': 'frame-ancestors https://bizhelp.kr' })), true);
  assert.equal(frameAllowed(h({ 'content-security-policy': "script-src 'self'" })), true);
});

import { pickOg } from '../src/api/read.mjs';
test('og 미리보기: 제목·요약·https 이미지만', () => {
  const html = `<head><meta property="og:title" content="세금 &amp; 지원금" /><meta name="description" content="요약문"><meta property="og:image" content="/img/a.jpg"></head>`;
  assert.deepEqual(pickOg(html, 'https://news.example.kr/a/1'), { title: '세금 & 지원금', desc: '요약문', image: 'https://news.example.kr/img/a.jpg' });
  assert.equal(pickOg('<meta property="og:image" content="http://x.kr/a.jpg">', 'http://x.kr/').image, '');
});

import { noFrameHost } from '../src/api/read.mjs';
test('헤더는 허용해도 액자 안에서 비는 언론사는 미리보기로', () => {
  assert.equal(noFrameHost('www.nocutnews.co.kr'), true);
  assert.equal(noFrameHost('m.nocutnews.co.kr'), true);
  assert.equal(noFrameHost('notnocutnews.co.kr'), false);
  assert.equal(noFrameHost('www.news1.kr'), false);
});
