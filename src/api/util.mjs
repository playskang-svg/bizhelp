// 공통 유틸: JSON 응답, 엣지 캐시, 외부 API 호출 타임아웃

export function json(data, { status = 200, maxAge = 0 } = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
    },
  });
}

export function error(message, status = 400) {
  return json({ ok: false, error: message }, { status });
}

/** Cloudflare 엣지 캐시. 로컬(Node)에서는 캐시 없이 그대로 실행 */
export async function cached(request, ttlSeconds, produce) {
  const cache = globalThis.caches?.default;
  const key = new Request(request.url, { method: 'GET' });
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  const res = await produce();
  if (cache && res.ok) {
    const copy = new Response(res.clone().body, res);
    copy.headers.set('cache-control', `public, max-age=${ttlSeconds}`);
    await cache.put(key, copy);
  }
  return res;
}

export async function fetchJson(url, init = {}, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    const text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`JSON 아님: ${text.slice(0, 200)}`);
    }
  } finally {
    clearTimeout(t);
  }
}

/** 사업자등록번호 체크섬 검증 (국세청 규칙) */
export function isValidBizNo(raw) {
  const n = String(raw).replace(/\D/g, '');
  if (n.length !== 10) return false;
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(n[i]) * w[i];
  sum += Math.floor((Number(n[8]) * 5) / 10);
  return (10 - (sum % 10)) % 10 === Number(n[9]);
}

export const onlyDigits = (s) => String(s ?? '').replace(/\D/g, '');

export function ymd(d = new Date()) {
  // KST 기준 YYYYMMDD
  const k = new Date(d.getTime() + 9 * 3600 * 1000);
  return k.toISOString().slice(0, 10).replace(/-/g, '');
}

/** 기사 읽기(/read/) 주소 서명: 우리 뉴스 목록에서 나온 원문만 액자로 열도록 링크마다 짧은 HMAC 을 붙인다 */
export async function signLink(env, link) {
  const secret = env.READ_KEY || env.DATA_GO_KEY || env.ECOS_API_KEY || 'bizhelp-read';
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(link)));
  return btoa(String.fromCharCode(...mac.slice(0, 9))).replace(/\+/g, '-').replace(/\//g, '_');
}
