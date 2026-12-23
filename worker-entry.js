// Workers 진입점: /api/* 는 조회 API로, 나머지는 기존 worker.js(정적 사이트)로 넘긴다.
// 기존 worker.js 는 수정하지 않는다.
import site from './worker.js';
import { handleApi } from './src/api/index.mjs';
import { moneyApi, MONEY_API_PATHS } from './src/money/api.mjs';
import { getSise, siseBlock } from './src/api/sise.mjs';
import { handleLogin } from './src/admin/auth.mjs';
import { researchPage, handleResearchApi, serveMagImage, researchCron, researchTrendCron } from './src/admin/research.mjs';
import { trafficRoute } from './src/admin/traffic.mjs';
import { magRoute, magHome, magSitemapEntries } from './src/mag/render.mjs';
import { handleAskApi } from './src/mag/ask.mjs';
import { grantsRoute, grantsBlock, grantsSitemapEntries } from './src/grants/render.mjs';
import { grantsCron } from './src/grants/core.mjs';
import { handleContactApi, contactAdminPage } from './src/api/contact.mjs';

// 정부지원금 글 → 끼워 넣을 공고 분야
const GRANT_FIELD = (slug) => (/rnd|tech/.test(slug) ? '기술' : /youth|startup|changup/.test(slug) ? '창업' : /fund|loan|credit/.test(slug) ? '금융' : /closure|insurance|restart/.test(slug) ? '경영' : /employ|hire|job/.test(slug) ? '인력' : '');

const MONEY = new Set(MONEY_API_PATHS.map((p) => `/api/${p}`));

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    // 구 /web/ 주소는 홈으로 보낸다(404 해소)
    if (pathname === '/web' || pathname === '/web/') return Response.redirect(new URL('/', request.url).toString(), 301);
    // ---- 비공개 관리(/research, /traffic) · 매거진(/mag) ----
    if (pathname === '/admin/login' && request.method === 'POST') return handleLogin(request, env);
    if (pathname === '/research' || pathname === '/research/') return researchPage(request, env);
    if (pathname.startsWith('/api/research/')) return handleResearchApi(request, env, ctx);
    if (pathname.startsWith('/mag-img/')) return serveMagImage(request, env);
    if (pathname === '/api/mag/ask' || pathname === '/api/mag/ask/') return handleAskApi(request, env);
    if (pathname === '/api/contact' || pathname === '/api/contact/') return handleContactApi(request, env);
    if (pathname === '/admin/contact' || pathname === '/admin/contact/') return contactAdminPage(request, env);
    const tr = await trafficRoute(request, env);
    if (tr) return tr;
    if (pathname.startsWith('/support/grants')) {
      const gr = await grantsRoute(request, env);
      if (gr) return gr;
    }
    // 정부지원금 허브·글: 지금 신청할 수 있는 공고를 끼워 넣는다(D1 실패·빈 결과면 원본 그대로)
    if (pathname === '/support/' || /^\/support\/[a-z0-9-]+\/$/.test(pathname)) {
      const res = await site.fetch(request, env, ctx);
      if (!res.ok || !(res.headers.get('content-type') || '').includes('text/html')) return res;
      const hub = pathname === '/support/';
      const block = await grantsBlock(env, hub ? { limit: 8, title: '마감 임박 정부 지원사업 공고' } : { field: GRANT_FIELD(pathname.split('/')[2]), limit: 5, title: '이 글과 함께 볼 진행 중인 지원사업' });
      if (!block) return res;
      const out = new HTMLRewriter().on(hub ? '.category-banner' : '.article-body > .disclaimer', { element(e) { if (hub) e.after(block, { html: true }); else e.before(block, { html: true }); } }).transform(res);
      const r2 = new Response(out.body, out);
      r2.headers.set('cache-control', 'public, max-age=600');
      return r2;
    }
    const mg = await magRoute(request, env, ctx);
    if (mg) return mg;
    if (pathname === '/') return magHome(await site.fetch(request, env, ctx), env, request);
    if (pathname === '/sitemap.xml') {
      const res = await site.fetch(request, env, ctx);
      if (!res.ok) return res;
      let extra = [];
      try { extra = await magSitemapEntries(env); } catch { /* D1 실패면 정적 사이트맵만 */ }
      try { extra = extra.concat(await grantsSitemapEntries(env)); } catch { /* 공고 표가 없으면 건너뜀 */ }
      if (!extra.length) return res;
      const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const add = extra.map((e) => `<url><loc>${esc(e.loc)}</loc>${e.lastmod ? `<lastmod>${esc(e.lastmod)}</lastmod>` : ''}</url>`).join('');
      const xml = (await res.text()).replace('</urlset>', `${add}</urlset>`);
      return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=1800' } });
    }
    // 구 money.pinda.kr API(가게 찾기·상권 분석·간편회계 사업자 확인). POST + JSON 만 받는다.
    if (MONEY.has(pathname)) return moneyApi(request, env);
    if (pathname.startsWith('/api/')) return handleApi(request, env, ctx);
    // /biz/{사업자번호 10자리} 는 같은 화면(/biz/)을 열고, 번호는 화면 스크립트가 주소에서 읽는다
    if (/^\/biz\/\d{10}\/?$/.test(pathname)) {
      const u = new URL(request.url);
      u.pathname = '/biz/';
      return site.fetch(new Request(u, request), env, ctx);
    }
    // 기사 읽기 화면을 공유하면 카톡·페이스북 미리보기에 기사 제목이 나오도록 제목 메타를 바꿔 준다
    if (pathname === '/read/') {
      const t = (new URL(request.url).searchParams.get('t') || '').slice(0, 120).trim();
      const res = await site.fetch(request, env, ctx);
      if (!t || !res.ok) return res;
      const full = `${t} | 비즈헬프`;
      return new HTMLRewriter()
        .on('title', { element(e) { e.setInnerContent(full); } })
        .on('meta[property="og:title"], meta[name="twitter:title"]', { element(e) { e.setAttribute('content', full); } })
        .transform(res);
    }
    // 농축산물 시세(/sise/): 정적 화면의 [data-sise-ssr] 자리에 오늘 시세 표를 서버에서 채운다. 실패하면 '잠시 후 다시' 안내가 그대로 남는다
    if (pathname === '/sise/') {
      const res = await site.fetch(request, env, ctx);
      if (!res.ok) return res;
      const data = await getSise(env);
      if (!data) return res;
      const out = new HTMLRewriter().on('[data-sise-ssr]', { element(e) { e.setInnerContent(siseBlock(data), { html: true }); } }).transform(res);
      const r2 = new Response(out.body, out);
      r2.headers.set('cache-control', 'public, max-age=600');
      return r2;
    }
    return site.fetch(request, env, ctx);
  },
  // 매시 정각: 이슈 수집(장부 갱신, AI 호출 없음) / 매일 09:10 KST(00:10 UTC): 네이버 트렌드
  // 매시 20분: 정부 지원사업 공고 수집(기업마당·K-Startup, KST 03시대에 보조금24 전체)
  async scheduled(event, env, ctx) {
    if (event.cron === '20 * * * *') ctx.waitUntil(grantsCron(env));
    else if (event.cron === '10 0 * * *') ctx.waitUntil(researchTrendCron(env));
    else ctx.waitUntil(researchCron(env));
  },
};
