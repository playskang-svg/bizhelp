// Workers 진입점: /api/* 는 조회 API로, 나머지는 기존 worker.js(정적 사이트)로 넘긴다.
// 기존 worker.js 는 수정하지 않는다.
import site from './worker.js';
import { handleApi } from './src/api/index.mjs';
import { moneyApi, MONEY_API_PATHS } from './src/money/api.mjs';
import { getSise, siseBlock } from './src/api/sise.mjs';

const MONEY = new Set(MONEY_API_PATHS.map((p) => `/api/${p}`));

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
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
};
