import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRss } from '../src/api/news.mjs';

const item = (title, src, date, link = 'https://news.google.com/rss/articles/x?oc=5') =>
  `<item><title>${title} - ${src}</title><link>${link}</link><pubDate>${date}</pubDate><source url="https://a.kr">${src}</source></item>`;

test('제목 꼬리 언론사 제거, 최신순, 같은 제목 1건, https 링크만', () => {
  const xml = `<rss><channel><title>무시</title>${[
    item('소상공인 &amp; 지원', '연합뉴스', 'Mon, 09 Nov 2026 07:00:00 GMT'),
    item('세금 신고 안내', '대경일보', 'Tue, 10 Nov 2026 07:00:00 GMT'),
    item('소상공인 &amp; 지원', '다른신문', 'Wed, 11 Nov 2026 07:00:00 GMT'),
    item('나쁜 링크', '어디', 'Wed, 11 Nov 2026 07:00:00 GMT', 'javascript:alert(1)'),
  ].join('')}</channel></rss>`;
  const r = parseRss(xml);
  assert.deepEqual(r.map((x) => [x.title, x.source]), [['소상공인 & 지원', '다른신문'], ['세금 신고 안내', '대경일보']]);
  assert.equal(r[0].link, 'https://news.google.com/rss/articles/x?oc=5');
});
