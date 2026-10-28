// 스레드 글별 성과(조회·좋아요·답글·리포스트)를 모아 data/performance.json에 쓴다.
//   THREADS_ACCESS_TOKEN=... THREADS_USER_ID=... node scripts/sns-insights.mjs [--limit 50]
// 토큰이 없으면 아무것도 하지 않고 끝난다. 에이전트는 이 결과로 data/direction.md의 "잘 되는 패턴"을 갱신한다(표본 10건 이상일 때만).
import { writeFileSync } from 'node:fs';

const token = process.env.THREADS_ACCESS_TOKEN, user = process.env.THREADS_USER_ID || 'me';
const limit = Number(process.argv[process.argv.indexOf('--limit') + 1]) || 50;
if (!token) { console.log('SKIP THREADS_ACCESS_TOKEN 없음'); process.exit(0); }

const get = async (path, params) => {
  const res = await fetch(`https://graph.threads.net/v1.0/${path}?${new URLSearchParams({ ...params, access_token: token })}`);
  const body = await res.json();
  if (!res.ok || body.error) throw new Error(`${path}: ${body.error?.message || res.status}`);
  return body;
};

const list = (await get(`${user}/threads`, { fields: 'id,text,timestamp', limit })).data || [];
const rows = [];
for (const p of list) {
  if (!p.text || /^https?:\/\//.test(p.text.split('\n').pop())) continue; // 링크 답글은 건너뛰고 본글만
  try {
    const m = Object.fromEntries(((await get(`${p.id}/insights`, { metric: 'views,likes,replies,reposts,quotes' })).data || []).map((x) => [x.name, x.values?.[0]?.value ?? 0]));
    rows.push({ id: p.id, at: p.timestamp, hook: p.text.split('\n')[0].slice(0, 60), ...m });
  } catch (e) { console.error('insight 실패', p.id, e.message); }
}
rows.sort((a, b) => (b.views || 0) - (a.views || 0));
writeFileSync(new URL('../data/performance.json', import.meta.url), JSON.stringify({ updated: new Date().toISOString(), n: rows.length, rows }, null, 2));
console.log(`OK ${rows.length}건 → data/performance.json`);
rows.slice(0, 3).forEach((r) => console.log('TOP', r.views, r.hook));
