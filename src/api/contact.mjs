// 문의폼 접수 API: POST /api/contact → D1 contact_messages (migrations/0005_contact_messages.sql)
// bizhelp.kr·tipspedia.kr 두 사이트 공용. tipspedia 는 정적 서빙만이라 이쪽으로 교차 출처 전송한다.
// 스팸 방지: honeypot + IP 속도 제한 + 같은 날 IP 해시 기준 5건 상한 (src/mag/ask.mjs 와 같은 방식).
// 원 IP 는 저장하지 않고 날짜 솔트를 섞은 SHA-256 앞부분만 남긴다.
import { guard, html } from '../admin/auth.mjs';

const ALLOWED_ORIGINS = new Set([
  'https://bizhelp.kr',
  'https://www.bizhelp.kr',
  'https://tipspedia.kr',
  'https://www.tipspedia.kr',
]);
const SITES = new Set(['bizhelp', 'tipspedia']);
const CATEGORIES = new Set(['correction', 'topic', 'partnership', 'etc']);

const cors = (origin) =>
  origin && ALLOWED_ORIGINS.has(origin)
    ? { 'access-control-allow-origin': origin, vary: 'Origin' }
    : {};
const json = (d, status = 200, origin = '') =>
  new Response(JSON.stringify(d), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...cors(origin) },
  });
const kstNow = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const clip = (s, n) => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const SCHEMA = `CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  site TEXT NOT NULL,
  category TEXT NOT NULL,
  name TEXT,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  page_url TEXT,
  status TEXT DEFAULT 'new',
  ip_hash TEXT
)`;

async function ipHash(request) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const salt = `bizhelp-contact-${kstNow().slice(0, 10)}`;
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** /api/contact 진입점 */
export async function handleContactApi(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin') || '';
  if (request.method === 'OPTIONS') {
    if (!ALLOWED_ORIGINS.has(origin)) return json({ ok: false, error: '허용되지 않은 출처입니다' }, 403, origin);
    return new Response(null, {
      status: 204,
      headers: { ...cors(origin), 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' },
    });
  }
  if (request.method !== 'POST') return json({ ok: false, error: 'POST 만 받습니다' }, 405, origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ ok: false, error: '다른 사이트에서 보낸 요청입니다' }, 403, origin);
  if (env.LIMIT) {
    try {
      const { success } = await env.LIMIT.limit({ key: `contact:${request.headers.get('cf-connecting-ip') || 'local'}` });
      if (!success) return json({ ok: false, error: '잠시 후 다시 보내 주세요' }, 429, origin);
    } catch { /* 제한 실패는 통과 */ }
  }
  if (!env.BIZDB) return json({ ok: false, error: '저장소가 준비되지 않았습니다. 메일로 보내 주세요' }, 503, origin);
  let b = {};
  try { b = await request.json(); } catch { return json({ ok: false, error: '내용을 읽지 못했습니다' }, 400, origin); }
  if (b.website) return json({ ok: true }, 200, origin); // honeypot: 로봇이면 받은 척만
  const site = String(b.site || 'bizhelp');
  const category = String(b.category || 'etc');
  const name = clip(b.name, 50);
  const email = clip(b.email, 120);
  const message = clip(b.message, 2000);
  const pageUrl = clip(b.page_url, 300);
  if (!SITES.has(site) || !CATEGORIES.has(category)) return json({ ok: false, error: '문의 종류를 골라 주세요' }, 400, origin);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: '답변받을 이메일 주소를 확인해 주세요' }, 400, origin);
  if (message.length < 10) return json({ ok: false, error: '문의 내용을 10자 이상 적어 주세요' }, 400, origin);
  if (!(b.agree === true || b.agree === 'on')) return json({ ok: false, error: '개인정보 수집·이용 동의에 체크해 주세요' }, 400, origin);
  // 마이그레이션 적용 전에도 폼이 동작하게 표가 없으면 만든다 (0005 와 같은 스키마)
  await env.BIZDB.prepare(SCHEMA).run();
  const ih = await ipHash(request);
  const today = kstNow().slice(0, 10);
  const cnt = await env.BIZDB.prepare('SELECT COUNT(*) AS n FROM contact_messages WHERE ip_hash = ?1 AND at >= ?2').bind(ih, today).first().catch(() => null);
  if (cnt && cnt.n >= 5) return json({ ok: false, error: '오늘은 더 보낼 수 없습니다. 메일로 보내 주세요' }, 429, origin);
  const dup = await env.BIZDB.prepare('SELECT id FROM contact_messages WHERE ip_hash = ?1 AND message = ?2').bind(ih, message).first().catch(() => null);
  if (dup) return json({ ok: true, dup: true }, 200, origin);
  await env.BIZDB.prepare(
    "INSERT INTO contact_messages (at, site, category, name, email, message, page_url, status, ip_hash) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'new', ?8)"
  ).bind(kstNow(), site, category, name, email, message, pageUrl, ih).run();
  return json({ ok: true }, 200, origin);
}

/** GET /admin/contact — 관리자 로그인 뒤 최근 문의 100건 */
export async function contactAdminPage(request, env) {
  const blocked = await guard(request, env);
  if (blocked) return blocked;
  let rows = [];
  let err = '';
  try {
    await env.BIZDB.prepare(SCHEMA).run();
    const r = await env.BIZDB.prepare('SELECT id, at, site, category, name, email, message, page_url, status FROM contact_messages ORDER BY id DESC LIMIT 100').all();
    rows = r.results || [];
  } catch (e) {
    err = '문의를 불러오지 못했습니다.';
  }
  const cat = { correction: '오류 제보', topic: '주제 제안', partnership: '제휴·광고', etc: '그 밖의 문의' };
  const items = rows.map((m) => `<article style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px;margin:0 0 12px">
    <p style="margin:0 0 6px;color:#6b7280;font-size:13px">${esc(m.at)} · ${esc(m.site)} · ${esc(cat[m.category] || m.category)} · ${esc(m.status)}</p>
    <p style="margin:0 0 6px"><b>${esc(m.name || '이름 없음')}</b> · <a href="mailto:${esc(m.email)}">${esc(m.email)}</a></p>
    <p style="margin:0;white-space:pre-wrap">${esc(m.message)}</p>
    ${m.page_url ? `<p style="margin:8px 0 0;font-size:13px">관련 주소: ${esc(m.page_url)}</p>` : ''}
  </article>`).join('');
  return html(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>문의 목록</title></head>
<body style="font-family:Pretendard,system-ui,sans-serif;background:#f4f5f7;margin:0;padding:24px"><main style="max-width:760px;margin:0 auto">
<h1 style="font-size:20px">문의 목록 (최근 ${rows.length}건)</h1>
${err ? `<p>${esc(err)}</p>` : items || '<p>아직 접수된 문의가 없습니다.</p>'}
</main></body></html>`);
}
