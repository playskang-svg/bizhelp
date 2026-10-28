// @bizhelp.kr 스레드 1건 발행 (클라우드 세션·cron용, Threads API).
// 본글(hook) → 같은 타래 답글(reply + url). 마지막 글에서 72분이 지나지 않았거나
// 새벽(01:00~06:59 KST)이면 아무것도 하지 않고 끝난다. 이미 올라간 hook은 건너뛴다.
//
//   THREADS_ACCESS_TOKEN=... THREADS_USER_ID=... node scripts/threads-post.mjs [--dry-run] [--force]
//
// --dry-run  발행하지 않고 다음에 올릴 글과 판단만 출력 (토큰 없으면 중복 확인 생략)
// --force    72분 간격·새벽 규칙을 무시하고 바로 발행
import { sns } from '../data/sns.mjs';
import { articles } from '../data/articles.mjs';
import { onbizhelp } from '../data/threads-onbizhelp.mjs';

const API = 'https://graph.threads.net/v1.0';
export const GAP_MIN = 72;

// bizhelp.kr(세무·지원금)와 on.bizhelp.kr(업무자동화)를 번갈아 섞은 큐
export function buildQueue() {
  const cat = Object.fromEntries(articles.map((a) => [a.slug, a.category]));
  const a = sns.filter((s) => cat[s.slug]).map((s) => ({ hook: s.hook, reply: s.reply, url: `https://bizhelp.kr/${cat[s.slug]}/${s.slug}/` }));
  const b = onbizhelp.map((s) => ({ hook: s.hook, reply: s.reply, url: s.url }));
  const q = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) q.push(a[i]);
    if (b[i]) q.push(b[i]);
  }
  return q;
}

export const kstHour = (d) => (d.getUTCHours() + 9) % 24;
export const isQuiet = (d) => { const h = kstHour(d); return h >= 1 && h <= 6; };
export const gapOk = (last, now) => !last || now - last >= GAP_MIN * 60_000;
const norm = (t) => (t || '').replace(/\s+/g, '');
export const pickNext = (queue, postedTexts) => {
  const seen = new Set(postedTexts.map(norm));
  return queue.find((q) => !seen.has(norm(q.hook))) || null;
};

async function call(path, params, method = 'GET') {
  const qs = new URLSearchParams({ ...params, access_token: process.env.THREADS_ACCESS_TOKEN });
  const res = await fetch(`${API}/${path}?${qs}`, { method });
  const body = await res.json();
  if (!res.ok || body.error) throw new Error(`${path}: ${body.error?.message || res.status}`);
  return body;
}

async function publish(user, params) {
  const { id } = await call(`${user}/threads`, { media_type: 'TEXT', ...params }, 'POST');
  await new Promise((r) => setTimeout(r, 3000)); // 컨테이너 준비 대기
  return (await call(`${user}/threads_publish`, { creation_id: id }, 'POST')).id;
}

async function main() {
  const dry = process.argv.includes('--dry-run');
  const force = process.argv.includes('--force');
  const token = process.env.THREADS_ACCESS_TOKEN;
  const user = process.env.THREADS_USER_ID || 'me';
  const now = new Date();
  if (!token && !dry) throw new Error('THREADS_ACCESS_TOKEN 없음 (클라우드 환경 변수에 등록)');

  let recent = [];
  if (token) recent = (await call(`${user}/threads`, { fields: 'text,timestamp', limit: 100 })).data || [];
  const last = recent[0] ? new Date(recent[0].timestamp) : null;

  if (!force && isQuiet(now)) return console.log(`SKIP 새벽(KST ${kstHour(now)}시)`);
  if (!force && !gapOk(last, now)) return console.log(`SKIP 마지막 글 ${Math.round((now - last) / 60000)}분 전 (<${GAP_MIN}분)`);

  const next = pickNext(buildQueue(), recent.map((r) => r.text));
  if (!next) return console.log('SKIP 큐 소진 — data/sns.mjs 또는 data/threads-onbizhelp.mjs에 문구 추가 필요');
  if (dry) return console.log('DRY', JSON.stringify(next));

  const res = await fetch(next.url, { redirect: 'manual' });
  if (res.status !== 200) throw new Error(`링크 ${res.status}: ${next.url}`);
  const postId = await publish(user, { text: next.hook });
  const replyId = await publish(user, { text: `${next.reply}\n${next.url}`, reply_to_id: postId });
  console.log('POSTED', JSON.stringify({ postId, replyId, url: next.url, hook: next.hook }));
}

if (process.argv[1]?.endsWith('threads-post.mjs')) {
  main().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
}
