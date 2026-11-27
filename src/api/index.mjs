// bizhelp.kr /api/* 라우터 — worker-entry.js 에서 호출
// 비밀키(Cloudflare Workers 시크릿): DATA_GO_KEY, ECOS_API_KEY, OPINET_API_KEY, NAVER_CLIENT_ID, NAVER_CLIENT_SECRET (뉴스 키가 없으면 구글 뉴스 RSS), KAMIS_KEY·KAMIS_ID(농축산물 시세, 없으면 KAMIS test 키)
// 키가 없으면 각 API가 샘플 데이터(demo: true)를 돌려준다. 요청 내용은 저장·로그하지 않는다.
import { error } from './util.mjs';
import { bizStatus } from './biz-status.mjs';
import { bizNps } from './biz-nps.mjs';
import { bizInfo, bizSearch } from './biz-info.mjs';
import { bizDart } from './biz-dart.mjs';
import { bizCorp } from './biz-corp.mjs';
import { indicators } from './indicators.mjs';
import { news } from './news.mjs';
import { policy } from './policy.mjs';
import { basket, commodities } from './market.mjs';
import { read } from './read.mjs';
import { sise } from './sise.mjs';

const ROUTES = {
  'GET /api/biz/status': bizStatus,
  'POST /api/biz/status': bizStatus,
  'GET /api/biz/nps': bizNps,
  'GET /api/biz/info': bizInfo,
  'GET /api/biz/dart': bizDart,
  'GET /api/biz/corp': bizCorp,
  'GET /api/biz/search': bizSearch,
  'GET /api/indicators': indicators,
  'GET /api/basket': basket,
  'GET /api/commodities': commodities,
  'GET /api/news': news,
  'GET /api/policy': policy,
  'GET /api/read': read,
  'GET /api/sise': sise,
};

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  // 다른 사이트에서 이 API를 대신 호출하지 못하게 같은 출처만 허용
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return error('허용되지 않은 요청입니다', 403);
  const handler = ROUTES[`${request.method} ${url.pathname.replace(/\/$/, '')}`];
  if (!handler) return error('없는 경로입니다', 404);
  try {
    return await handler({ request, env, ctx });
  } catch {
    return error('일시적인 오류입니다. 잠시 후 다시 시도해 주세요.', 500);
  }
}
