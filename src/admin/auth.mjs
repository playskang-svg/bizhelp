// 비공개 관리 페이지(/traffic, /research) 공용 로그인.
// 비밀번호는 워커 시크릿 ADMIN_KEY. 맞으면 서명 쿠키(bh_admin)를 30일 준다. 메뉴·사이트맵에 없고 검색엔진 차단(noindex).
const COOKIE = 'bh_admin';
const enc = new TextEncoder();

async function sign(env, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(`admin:${env.ADMIN_KEY}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function isAdmin(request, env) {
  if (!env.ADMIN_KEY) return false;
  const m = (request.headers.get('cookie') || '').match(new RegExp(`${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split('.');
  if (!exp || !sig || Date.now() > Number(exp)) return false;
  return sig === (await sign(env, exp));
}

export const NOINDEX = { 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-store' };

export function html(body, init = {}) {
  return new Response(body, { status: init.status || 200, headers: { 'content-type': 'text/html; charset=utf-8', ...NOINDEX, ...(init.headers || {}) } });
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...NOINDEX } });
}

const loginPage = (next, err) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>관리자 로그인</title>
<style>body{font-family:Pretendard,system-ui,sans-serif;background:#f4f5f7;display:grid;place-items:center;min-height:100vh;margin:0}form{background:#fff;padding:32px;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.08);width:300px}h1{font-size:18px;margin:0 0 16px}input{width:100%;box-sizing:border-box;padding:12px;border:1px solid #ddd;border-radius:10px;font-size:15px}button{width:100%;margin-top:12px;padding:12px;border:0;border-radius:10px;background:#0f1f3d;color:#fff;font-weight:700;font-size:15px;cursor:pointer}p{color:#c2410c;font-size:13px;margin:10px 0 0}</style></head>
<body><form method="post" action="/admin/login"><h1>비즈헬프 관리</h1><input type="hidden" name="next" value="${next.replace(/[^/a-z0-9?=&_-]/gi, '')}"><input type="password" name="key" placeholder="관리 비밀번호" autofocus autocomplete="current-password">${err ? '<p>비밀번호가 맞지 않습니다.</p>' : ''}<button>들어가기</button></form></body></html>`;

export function loginResponse(next = '/research/', err = false) {
  return html(loginPage(next, err), { status: err ? 401 : 200 });
}

// POST /admin/login (form: key, next)
export async function handleLogin(request, env) {
  const f = await request.formData();
  const next = String(f.get('next') || '/research/');
  if (!env.ADMIN_KEY || String(f.get('key') || '') !== env.ADMIN_KEY) return loginResponse(next, true);
  const exp = String(Date.now() + 30 * 864e5);
  const v = encodeURIComponent(`${exp}.${await sign(env, exp)}`);
  return new Response(null, { status: 303, headers: { location: next.startsWith('/') ? next : '/research/', 'set-cookie': `${COOKIE}=${v}; Path=/; Max-Age=${30 * 86400}; HttpOnly; Secure; SameSite=Lax`, ...NOINDEX } });
}

// 관리 경로 공통 문지기: 로그인 안 됐으면 페이지는 로그인 화면, API 는 401
export async function guard(request, env) {
  if (await isAdmin(request, env)) return null;
  const { pathname, search } = new URL(request.url);
  if (pathname.startsWith('/api/')) return json({ ok: false, error: 'login' }, 401);
  return loginResponse(pathname + search);
}
