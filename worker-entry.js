// Workers 진입점: /api/* 는 조회 API로, 나머지는 기존 worker.js(정적 사이트)로 넘긴다.
// 기존 worker.js 는 수정하지 않는다.
import site from './worker.js';
import { handleApi } from './src/api/index.mjs';
import { moneyApi, MONEY_API_PATHS } from './src/money/api.mjs';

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
    return site.fetch(request, env, ctx);
  },
};
