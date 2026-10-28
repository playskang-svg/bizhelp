// @bizhelp.kr 스레드 + 인스타 동시 발행 봇 (클라우드 세션·cron용, 공식 API).
//   THREADS_ACCESS_TOKEN, THREADS_USER_ID            → 스레드 (본글 + 같은 타래 답글에 링크)
//   INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_USER_ID        → 인스타 (이미지 + 캡션, 링크는 프로필)
// 한 번 실행에 각각 최대 1건. 마지막 스레드 글에서 72분이 안 지났거나 새벽(01:00~06:59 KST)이면 쉰다.
// 이미 계정에 올라간 문구는 건너뛴다. 스레드·인스타는 서로 독립이라 한쪽이 실패해도 다른 쪽은 진행한다.
//
//   node scripts/sns-post.mjs [--dry-run] [--force] [--only threads|instagram]
import { sns } from '../data/sns.mjs';
import { articles } from '../data/articles.mjs';
import { og } from './og-map.mjs';
import { onbizhelp } from '../data/threads-onbizhelp.mjs';
import { aiInfo } from '../data/ai-info.mjs';

export const GAP_MIN = 72;
const TH = 'https://graph.threads.net/v1.0';
const IG = 'https://graph.instagram.com/v21.0';

// 세 갈래를 번갈아: bizhelp.kr(세무·지원금) / on.bizhelp.kr(업무자동화) / on.bizhelp.kr(AI 정보)
export function buildQueue() {
  const cat = Object.fromEntries(articles.map((x) => [x.slug, x.category]));
  const a = sns.filter((s) => cat[s.slug]).map((s) => ({
    hook: s.hook, reply: s.reply, url: `https://bizhelp.kr/${cat[s.slug]}/${s.slug}/`,
    igImage: og[s.slug] ? `https://bizhelp.kr${og[s.slug]}` : null, igCaption: `${s.hook}\n\n${s.reply.replace(/ ?👇$/, '')}\n프로필 링크에서 확인하세요.\n\n#소상공인 #사업자 #사장님`,
  }));
  const b = onbizhelp.map((s) => ({ hook: s.hook, reply: s.reply, url: s.url, igImage: null, igCaption: null }));
  const c = aiInfo.map((s) => ({ hook: s.hook, reply: s.reply, url: s.url, igImage: s.igImage, igImages: [...(s.igPhotos || []), s.igImage], igCaption: s.igCaption }));
  const q = [];
  for (let i = 0; i < Math.max(a.length, b.length, c.length); i++) for (const l of [a, b, c]) if (l[i]) q.push(l[i]);
  return q;
}

export const kstHour = (d) => (d.getUTCHours() + 9) % 24;
export const isQuiet = (d) => { const h = kstHour(d); return h >= 1 && h <= 6; };
export const gapOk = (last, now) => !last || now - last >= GAP_MIN * 60_000;
const norm = (t) => (t || '').replace(/\s+/g, '');
// 이미 올라간 글에 hook이 들어 있으면(캡션은 hook으로 시작) 건너뛴다
export const pickNext = (queue, postedTexts, needImage = false) => {
  const seen = postedTexts.map(norm);
  return queue.find((q) => (!needImage || q.igImage) && !seen.some((t) => t.includes(norm(q.hook)))) || null;
};

async function api(base, token, path, params, method = 'GET') {
  const qs = new URLSearchParams({ ...params, access_token: token });
  const res = await fetch(`${base}/${path}?${qs}`, { method });
  const body = await res.json();
  if (!res.ok || body.error) throw new Error(`${path}: ${body.error?.message || res.status}`);
  return body;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const linkOk = async (url) => { const r = await fetch(url, { redirect: 'manual' }); if (r.status !== 200) throw new Error(`링크 ${r.status}: ${url}`); };

async function runThreads({ dry, force, now }) {
  const token = process.env.THREADS_ACCESS_TOKEN, user = process.env.THREADS_USER_ID || 'me';
  if (!token && !dry) throw new Error('THREADS_ACCESS_TOKEN 없음');
  const recent = token ? (await api(TH, token, `${user}/threads`, { fields: 'text,timestamp', limit: 100 })).data || [] : [];
  const last = recent[0] ? new Date(recent[0].timestamp) : null;
  if (!force && isQuiet(now)) return console.log(`THREADS SKIP 새벽(KST ${kstHour(now)}시)`);
  if (!force && !gapOk(last, now)) return console.log(`THREADS SKIP 마지막 글 ${Math.round((now - last) / 60000)}분 전 (<${GAP_MIN}분)`);
  const next = pickNext(buildQueue(), recent.map((r) => r.text));
  if (!next) return console.log('THREADS SKIP 큐 소진 — 문구 추가 필요');
  if (dry) return console.log('THREADS DRY', JSON.stringify({ hook: next.hook, url: next.url }));
  await linkOk(next.url);
  const pub = async (params) => {
    const { id } = await api(TH, token, `${user}/threads`, { media_type: 'TEXT', ...params }, 'POST');
    await sleep(3000);
    return (await api(TH, token, `${user}/threads_publish`, { creation_id: id }, 'POST')).id;
  };
  const postId = await pub({ text: next.hook });
  const replyId = await pub({ text: `${next.reply}\n${next.url}`, reply_to_id: postId });
  console.log('THREADS POSTED', JSON.stringify({ postId, replyId, url: next.url }));
}

async function runInstagram({ dry, force, now }) {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN, user = process.env.INSTAGRAM_USER_ID || 'me';
  if (!token && !dry) throw new Error('INSTAGRAM_ACCESS_TOKEN 없음');
  const recent = token ? (await api(IG, token, `${user}/media`, { fields: 'caption,timestamp', limit: 50 })).data || [] : [];
  const last = recent[0] ? new Date(recent[0].timestamp) : null;
  if (!force && isQuiet(now)) return console.log(`INSTAGRAM SKIP 새벽(KST ${kstHour(now)}시)`);
  // 인스타는 하루 몇 건이면 충분 — 스레드보다 느리게 4시간 간격
  if (!force && last && now - last < 4 * 3600_000) return console.log(`INSTAGRAM SKIP 마지막 글 ${Math.round((now - last) / 60000)}분 전 (<240분)`);
  // 이미지가 열리지 않는 글(배포 전 OG 등)은 건너뛰고 다음 후보로 넘어간다
  const open = async (u) => { try { return (await fetch(u, { method: 'HEAD' })).ok; } catch { return false; } };
  let next = null; const skip = [];
  for (const q of buildQueue()) {
    const hit = pickNext([q], recent.map((r) => r.caption), true);
    if (!hit) continue;
    const urls = (hit.igImages?.length ? hit.igImages : [hit.igImage]).slice(0, 3);
    if ((await Promise.all(urls.map(open))).every(Boolean)) { next = hit; break; }
    skip.push(hit.igImage);
  }
  if (skip.length) console.log('INSTAGRAM 이미지 404로 건너뜀', skip.length);
  if (!next) return console.log('INSTAGRAM SKIP 열리는 이미지가 있는 문구 없음');
  if (dry) return console.log('INSTAGRAM DRY', JSON.stringify({ hook: next.hook, images: next.igImages?.length ? next.igImages : [next.igImage] }));
  const imgs = (next.igImages?.length ? next.igImages : [next.igImage]).slice(0, 3); // 사진 1~2장 + 정보 카드, 최대 3장
  for (const u of imgs) { const r = await fetch(u); if (!r.ok) throw new Error(`이미지 ${r.status}: ${u}`); }
  const wait = async (cid) => {
    for (let i = 0; i < 10; i++) { // 컨테이너 처리 완료까지 대기
      const st = await api(IG, token, cid, { fields: 'status_code' });
      if (st.status_code === 'FINISHED') return;
      if (st.status_code === 'ERROR') throw new Error('인스타 컨테이너 오류');
      await sleep(3000);
    }
  };
  let id;
  if (imgs.length === 1) {
    id = (await api(IG, token, `${user}/media`, { image_url: imgs[0], caption: next.igCaption }, 'POST')).id;
  } else {
    const kids = [];
    for (const u of imgs) { const k = (await api(IG, token, `${user}/media`, { image_url: u, is_carousel_item: 'true' }, 'POST')).id; await wait(k); kids.push(k); }
    id = (await api(IG, token, `${user}/media`, { media_type: 'CAROUSEL', children: kids.join(','), caption: next.igCaption }, 'POST')).id;
  }
  await wait(id);
  const pub = await api(IG, token, `${user}/media_publish`, { creation_id: id }, 'POST');
  console.log('INSTAGRAM POSTED', JSON.stringify({ mediaId: pub.id, images: imgs }));
}

async function main() {
  const argv = process.argv.slice(2);
  const opt = { dry: argv.includes('--dry-run'), force: argv.includes('--force'), now: new Date() };
  const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
  let failed = false;
  for (const [name, fn] of [['threads', runThreads], ['instagram', runInstagram]]) {
    if (only && only !== name) continue;
    try { await fn(opt); } catch (e) { failed = true; console.error(`${name.toUpperCase()} ERROR`, e.message); }
  }
  if (failed) process.exit(1);
}

if (process.argv[1]?.endsWith('sns-post.mjs')) main();
