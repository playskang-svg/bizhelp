// 고민 올리기 API: POST /api/mag/ask → D1 mag_questions (migrations/0003_kind_questions.sql)
// 이름·연락처는 받지 않는다. IP 는 저장하지 않고 날짜 솔트를 섞은 SHA-256 앞부분만 남긴다(같은 날 중복·도배 확인용).
import { INDUSTRIES, MAG_TOP } from './cards.mjs';

const IND = new Set([...INDUSTRIES.map((x) => x.slug), 'etc']);
const GEN = new Set(MAG_TOP.map((c) => c.slug));
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
const kstNow = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const clip = (s, n) => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
// 전화번호·이메일·사업자번호처럼 보이는 것은 가린다(개인정보를 적지 말라고 안내하지만 혹시 몰라)
export const scrub = (s) => s
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[이메일 가림]')
  .replace(/\b01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}\b/g, '[전화번호 가림]')
  .replace(/\b0\d{1,2}[-\s.]\d{3,4}[-\s.]\d{4}\b/g, '[전화번호 가림]')
  .replace(/\b\d{3}-\d{2}-\d{5}\b/g, '[사업자번호 가림]');

async function ipHash(request) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const salt = `bizhelp-ask-${kstNow().slice(0, 10)}`;
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** /api/mag/ask 진입점. 아니면 null */
export async function handleAskApi(request, env) {
  const url = new URL(request.url);
  if (url.pathname.replace(/\/$/, '') !== '/api/mag/ask') return null;
  if (request.method !== 'POST') return json({ ok: false, error: 'POST 만 받습니다' }, 405);
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== url.host) return json({ ok: false, error: '다른 사이트에서 보낸 요청입니다' }, 403);
  if (env.LIMIT) {
    try { const { success } = await env.LIMIT.limit({ key: `ask:${request.headers.get('cf-connecting-ip') || 'local'}` }); if (!success) return json({ ok: false, error: '잠시 후 다시 보내 주세요' }, 429); } catch { /* 제한 실패는 통과 */ }
  }
  if (!env.BIZDB) return json({ ok: false, error: '저장소가 준비되지 않았습니다' }, 503);
  let b = {};
  try { b = await request.json(); } catch { return json({ ok: false, error: '내용을 읽지 못했습니다' }, 400); }
  if (b.website) return json({ ok: true }); // honeypot: 로봇이면 받은 척만
  const industry = String(b.industry || ''); const genre = String(b.genre || '');
  const problem = scrub(clip(b.problem, 1000)); const tried = scrub(clip(b.tried, 500));
  if (!IND.has(industry) || !GEN.has(genre)) return json({ ok: false, error: '업종과 분야를 골라 주세요' }, 400);
  if (problem.length < 20) return json({ ok: false, error: '문제를 20자 이상 적어 주세요' }, 400);
  if (!(b.agree === true || b.agree === 'on')) return json({ ok: false, error: '공개 동의에 체크해 주세요' }, 400);
  const ih = await ipHash(request);
  const today = kstNow().slice(0, 10);
  const cnt = await env.BIZDB.prepare('SELECT COUNT(*) AS n FROM mag_questions WHERE ip_hash = ?1 AND at >= ?2').bind(ih, today).first().catch(() => null);
  if (cnt && cnt.n >= 5) return json({ ok: false, error: '오늘은 더 보낼 수 없습니다. 내일 다시 올려 주세요' }, 429);
  const dup = await env.BIZDB.prepare('SELECT id FROM mag_questions WHERE ip_hash = ?1 AND problem = ?2').bind(ih, problem).first().catch(() => null);
  if (dup) return json({ ok: true, dup: true });
  await env.BIZDB.prepare("INSERT INTO mag_questions (at, industry, genre, problem, tried, status, ip_hash) VALUES (?1, ?2, ?3, ?4, ?5, 'new', ?6)")
    .bind(kstNow(), industry, genre, problem, tried, ih).run();
  return json({ ok: true });
}
