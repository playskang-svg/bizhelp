// GET /api/read?u=원문&s=서명 — 기사 읽기(/read/) 화면이 원문을 액자(iframe)로 열 수 있는지 알려 준다.
// 정책브리핑(korea.kr)이나 우리 뉴스 목록이 서명한 주소만 받는다(아무 주소나 우리 도메인 액자에 띄우지 않기 위해).
// 언론사가 X-Frame-Options·CSP frame-ancestors 로 액자 보기를 막았으면 frame:false → 화면은 '원문 열기' 버튼을 보여 준다.
import { json, error, cached, signLink } from './util.mjs';

export const isKoreaKr = (u) => /(^|\.)korea\.kr$/.test(u.hostname);

// 헤더로는 액자를 허용하지만 다른 사이트 액자 안에서는 화면이 하얗게 비는 언론사(2026-12-02 노컷뉴스 확인).
// 헤더 검사로는 못 잡으니 이름으로 막고 미리보기+원문 버튼으로 보낸다. 같은 증상 언론사가 또 나오면 여기에 더한다.
const NO_FRAME = /(^|\.)nocutnews\.co\.kr$/;
export const noFrameHost = (host) => NO_FRAME.test(host);

export async function read({ request, env }) {
  const sp = new URL(request.url).searchParams;
  let u;
  try { u = new URL(sp.get('u') || ''); } catch { return error('잘못된 주소입니다'); }
  if (!/^https?:$/.test(u.protocol)) return error('잘못된 주소입니다');
  if (!isKoreaKr(u) && sp.get('s') !== await signLink(env, u.href)) return error('비즈헬프 뉴스 목록에서 연 기사만 볼 수 있습니다', 403);
  return cached(request, 60 * 60 * 24, async () => {
    let frame = true, og = null; // 액자가 막힌 기사는 언론사가 공유용으로 공개한 제목·요약·대표사진(og:*)만 미리보기로
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch(u.href, { signal: ctrl.signal, redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; bizhelp-read)' } });
      // http 원문은 https 페이지 안에 못 띄운다
      const fin = new URL(res.url || u.href);
      frame = frameAllowed(res.headers) && fin.protocol === 'https:' && !noFrameHost(fin.hostname);
      if (frame) res.body?.cancel().catch(() => {});
      else og = pickOg(await readHead(res), res.url || u.href);
    } catch {
      frame = u.protocol === 'https:'; // 확인 못 하면 일단 띄워 보고, 화면의 '원문 새 창'으로 대신한다
    } finally {
      clearTimeout(t);
    }
    return json({ ok: true, frame, og, host: u.hostname.replace(/^(www|m)\./, '') }, { maxAge: 3600 });
  });
}

/** HTML 앞부분(</head> 까지, 최대 80KB)만 읽는다 */
async function readHead(res) {
  if (!res.body || !/html/i.test(res.headers.get('content-type') || '')) { res.body?.cancel().catch(() => {}); return ''; }
  const reader = res.body.getReader(), dec = new TextDecoder();
  let html = '';
  while (html.length < 80000) {
    const { done, value } = await reader.read();
    if (done) break;
    html += dec.decode(value, { stream: true });
    if (/<\/head>/i.test(html)) break;
  }
  reader.cancel().catch(() => {});
  return html;
}

const unent = (s) => s.replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

/** og:title·og:description·og:image(https 만). 언론사가 링크 공유용으로 공개한 값만 쓴다 */
export function pickOg(html, base) {
  const meta = (k) => {
    const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*>`, 'i'));
    const c = m && m[0].match(/content=["']([^"']*)["']/i);
    return c ? unent(c[1]) : '';
  };
  let image = '';
  try { image = meta('og:image') ? new URL(meta('og:image'), base).href : ''; } catch { /* 주소 오류 */ }
  return { title: meta('og:title'), desc: (meta('og:description') || meta('description')).slice(0, 300), image: image.startsWith('https:') ? image : '' };
}

/** 응답 헤더가 다른 사이트(bizhelp.kr) 액자 안 표시를 허용하는지 */
export function frameAllowed(h) {
  const xfo = (h.get('x-frame-options') || '').toLowerCase();
  if (/deny|sameorigin/.test(xfo)) return false;
  const fa = (h.get('content-security-policy') || '').split(';').map((d) => d.trim().toLowerCase()).find((d) => d.startsWith('frame-ancestors'));
  if (!fa) return true;
  return /\s\*(\s|$)|bizhelp\.kr/.test(` ${fa.slice(15)} `);
}
