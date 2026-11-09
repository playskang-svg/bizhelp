import { POPULATION, POP_MONTH } from './population.js';
// (구 money.pinda.kr) 간편회계·상권·가게 찾기용 공공 조회 중계 API. bizhelp.kr worker-entry.js 에서 호출한다.
// DB·계정·쿠키·접속 기록이 없다. 장부는 브라우저에만 있다(public/js/store.js). 요청 내용을 저장하거나 console에 찍지 않는다.
import { validBizNo } from '../../assets/money/js/calc.js';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new HttpError(status, message); };

// Cloudflare 속도 제한 기능의 단기 카운터만 쓴다. 우리 저장소에는 IP를 남기지 않는다.
async function rateLimit(req, env) {
  if (!env.LIMIT) return;
  const { success } = await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || 'local' });
  if (!success) fail(429, '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.');
}

async function ntsStatus(env, bizNo) {
  if (!env.DATA_GO_KEY) return { keyMissing: true };
  const r = await fetch(`https://api.odcloud.kr/api/nts-businessman/v1/status?serviceKey=${encodeURIComponent(env.DATA_GO_KEY)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ b_no: [bizNo] }),
  });
  if (!r.ok) fail(502, '국세청 조회가 지금 응답하지 않습니다. 잠시 후 다시 시도해 주세요.');
  const d = (await r.json()).data?.[0];
  return d ? { status: d.b_stt || '', taxType: d.tax_type || '', closedAt: d.end_dt || '' } : { status: '' };
}

// 이용자 IP가 지도 서비스로 가지 않도록 서버가 검색어만 전달한다.
async function geocode(q) {
  const text = String(q || '').trim().slice(0, 80);
  if (!text) fail(400, '주소를 입력해 주세요.');
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=kr&q=${encodeURIComponent(text)}`, {
    headers: { 'user-agent': 'bizhelp.kr address lookup', 'accept-language': 'ko' },
  });
  if (!r.ok) fail(502, '주소 검색이 지금 응답하지 않습니다. 잠시 후 다시 시도해 주세요.');
  const d = (await r.json())[0];
  return d ? { lat: Number(d.lat), lng: Number(d.lon) } : { lat: null };
}

async function storesNearby(env, body) {
  if (!env.DATA_GO_KEY) return { keyMissing: true };
  const lat = Number(body.lat), lng = Number(body.lng);
  const radius = Math.min(2000, Math.max(100, Number(body.radius) || 500));
  if (!(lat > 33 && lat < 39 && lng > 124 && lng < 132)) fail(400, '대한민국 안의 좌표만 조회할 수 있습니다.');
  const stores = [];
  // shortcut: 최대 2,000곳만 집계. 번화가 넓은 반경은 잘릴 수 있어 화면에 건수를 함께 표시한다.
  let total = 0;
  for (let page = 1; page <= 2; page++) {
    const q = new URLSearchParams({ radius, cx: lng, cy: lat, numOfRows: 1000, pageNo: page, type: 'json' });
    const r = await fetch(`https://apis.data.go.kr/B553077/api/open/sdsc2/storeListInRadius?serviceKey=${encodeURIComponent(env.DATA_GO_KEY)}&${q}`);
    if (!r.ok) fail(502, '상권 정보가 지금 응답하지 않습니다. 잠시 후 다시 시도해 주세요.');
    const d = await r.json().catch(() => null);
    const items = d?.body?.items;
    if (!items?.length) break;
    total = Number(d.body.totalCount) || 0;
    stores.push(...items);
    if (stores.length >= total) break;
  }
  const by = new Map();
  for (const s of stores) {
    const k = s.indsLclsNm || '기타';
    const e = by.get(k) || { name: k, count: 0, subs: {} };
    e.count++;
    const sub = s.indsMclsNm || '기타';
    e.subs[sub] = (e.subs[sub] || 0) + 1;
    by.set(k, e);
  }
  return { total, counted: stores.length, radius, groups: [...by.values()].sort((a, b) => b.count - a.count) };
}

const SDSC = 'https://apis.data.go.kr/B553077/api/open/sdsc2/';

// 공공 상가 API 응답을 키 없는 주소로 캐시한다. 지역·업종 코드뿐이라 개인정보가 없고, 일일 호출 한도를 아낀다.
async function sdsc(env, op, params, useCache = true) {
  const q = new URLSearchParams({ type: 'json', ...params });
  const cacheKey = new Request(`https://bizhelp.kr/__money/sdsc/${op}?${q}`);
  const hit = useCache && await caches.default.match(cacheKey);
  if (hit) return hit.json();
  // 포털의 초당 호출 제한(429)에 걸리면 잠시 뒤 다시 시도한다.
  let r;
  for (let i = 0; i < 5; i++) {
    r = await fetch(`${SDSC}${op}?serviceKey=${encodeURIComponent(env.DATA_GO_KEY)}&${q}`);
    if (r.status !== 429) break;
    await new Promise(ok => setTimeout(ok, 1500 * (i + 1)));
  }
  if (!r.ok) fail(502, '상권 정보가 지금 응답하지 않습니다. 잠시 후 다시 시도해 주세요.');
  const d = await r.json().catch(() => null);
  if (!d?.header || d.header.resultCode !== '00' && d.header.resultCode !== '03') fail(502, '상권 정보가 지금 응답하지 않습니다. 잠시 후 다시 시도해 주세요.');
  const body = { items: d.body?.items || [], total: Number(d.body?.totalCount) || 0 };
  if (useCache) await caches.default.put(cacheKey, new Response(JSON.stringify(body), { headers: { 'cache-control': 'max-age=604800' } }));
  return body;
}

async function areas(env, body) {
  if (!env.DATA_GO_KEY) return { keyMissing: true };
  const sido = String(body.sido || '');
  if (!sido) return { items: (await sdsc(env, 'baroApi', { resId: 'dong', catId: 'mega' })).items.map(x => ({ code: x.ctprvnCd, name: x.ctprvnNm })) };
  if (!/^\d{2}$/.test(sido)) fail(400, '지역 코드가 올바르지 않습니다.');
  return { items: (await sdsc(env, 'baroApi', { resId: 'dong', catId: 'cty', ctprvnCd: sido })).items.map(x => ({ code: x.signguCd, name: x.signguNm })) };
}

async function upjong(env) {
  if (!env.DATA_GO_KEY) return { keyMissing: true };
  const large = (await sdsc(env, 'largeUpjongList', {})).items;
  const lists = [];
  for (const l of large) lists.push(await sdsc(env, 'smallUpjongList', { indsLclsCd: l.indsLclsCd }));
  return { items: lists.flatMap(l => l.items).map(x => ({ code: x.indsSclsCd, name: x.indsSclsNm, group: x.indsLclsNm })) };
}

async function report(env, body) {
  if (!env.DATA_GO_KEY) return { keyMissing: true };
  const sgg = String(body.sgg || ''), code = String(body.upjong || '');
  if (!/^\d{5}$/.test(sgg) || !/^[A-Z]\d{5}$/.test(code)) fail(400, '지역과 업종을 골라 주세요.');
  // 캐시 조회도 요청 수(무료 50회)에 들어가므로 리포트 전체를 한 번만 캐시한다.
  const cacheKey = new Request(`https://bizhelp.kr/__money/report/v2/${sgg}/${code}`);
  const hit = await caches.default.match(cacheKey);
  if (hit) return hit.json();
  const count = async (key, extra = {}) => (await sdsc(env, 'storeListInDong', { divId: 'signguCd', key, numOfRows: 1, pageNo: 1, ...extra }, false)).total;
  const all = await count(sgg);
  const target = await count(sgg, { indsSclsCd: code });
  const siblings = await sdsc(env, 'baroApi', { resId: 'dong', catId: 'cty', ctprvnCd: sgg.slice(0, 2) }, false);
  const compare = [];
  // shortcut: Worker 무료 요청 한도(50회) 때문에 비교는 30곳까지. 경기처럼 많은 시도는 일부만 비교하고 화면에 표시한다.
  const peers = [siblings.items.find(s => s.signguCd === sgg), ...siblings.items.filter(s => s.signguCd !== sgg)].filter(Boolean).slice(0, 30);
  for (const s of peers) {
    compare.push({ name: s.signguNm, code: s.signguCd, count: await count(s.signguCd, { indsSclsCd: code }) });
    await new Promise(ok => setTimeout(ok, 350));
  }
  compare.sort((a, b) => b.count - a.count);
  const per10k = (n, pop) => (pop ? Math.round(n / pop * 100000) / 10 : null);
  for (const c of compare) { c.pop = POPULATION[c.code] || 0; c.per10k = per10k(c.count, c.pop); }
  const known = compare.filter(c => c.pop);
  const ranked = [...known].sort((a, b) => b.per10k - a.per10k);
  const dongs = new Map();
  let counted = 0, sample = '';
  // shortcut: 행정동 분포는 최대 5,000곳으로 집계. 넘으면 화면에 집계 건수를 함께 표시한다.
  for (let pageNo = 1; pageNo <= 5 && counted < target; pageNo++) {
    const { items } = await sdsc(env, 'storeListInDong', { divId: 'signguCd', key: sgg, indsSclsCd: code, numOfRows: 1000, pageNo }, false);
    if (!items.length) break;
    for (const s of items) { const k = s.adongNm || '기타'; dongs.set(k, (dongs.get(k) || 0) + 1); sample = s.indsSclsNm || sample; }
    counted += items.length;
  }
  const result = {
    all, target, counted, peersTotal: siblings.items.length, name: sample, area: siblings.items.find(s => s.signguCd === sgg)?.signguNm || '',
    rank: compare.findIndex(c => c.code === sgg) + 1, compare,
    pop: POPULATION[sgg] || 0, popMonth: POP_MONTH, per10k: per10k(target, POPULATION[sgg]),
    peerPer10k: per10k(known.reduce((s, c) => s + c.count, 0), known.reduce((s, c) => s + c.pop, 0)),
    perRank: ranked.findIndex(c => c.code === sgg) + 1, perOf: ranked.length,
    dongs: [...dongs].map(([name, n]) => ({ name, count: n })).sort((a, b) => b.count - a.count),
  };
  await caches.default.put(cacheKey, new Response(JSON.stringify(result), { headers: { 'cache-control': 'max-age=604800' } }));
  return result;
}

const bizItem = s => ({ name: s.bizesNm, branch: s.brchNm || '', cat: s.indsSclsNm || s.indsMclsNm || '', lcode: s.indsLclsCd || '', scode: s.indsSclsCd || '', addr: s.rdnmAdr || s.lnoAdr || '' });
const BIZ_ROWS = [['끼니와 모임 장소를 찾을 때', 'I2'], ['공간을 고치거나 관리할 때', 'N1'], ['집이나 가게 자리를 구할 때', 'L1'], ['세무·설계 등 전문가가 필요할 때', 'M1'], ['수리와 미용이 필요할 때', 'S2'], ['건강을 챙길 때', 'Q1'], ['배우고 싶을 때', 'P1']];

function bizArea(v) {
  const key = String(v || '');
  if (!/^\d{2}(\d{3})?$/.test(key)) fail(400, '지역을 골라 주세요.');
  return { divId: key.length === 2 ? 'ctprvnCd' : 'signguCd', key };
}

async function bizList(env, body) {
  if (!env.DATA_GO_KEY) return { keyMissing: true };
  const lcode = String(body.lcode || ''), scode = String(body.scode || '');
  if (lcode && !/^[A-Z]\d$/.test(lcode) || scode && !/^[A-Z]\d{5}$/.test(scode)) fail(400, '업종을 다시 골라 주세요.');
  const pageNo = Math.min(50, Math.max(1, Number(body.page) || 1));
  const d = await sdsc(env, 'storeListInDong', { ...bizArea(body.area), ...(scode ? { indsSclsCd: scode } : lcode ? { indsLclsCd: lcode } : {}), numOfRows: 24, pageNo });
  return { total: d.total, items: d.items.map(bizItem) };
}

async function bizRows(env, body) {
  if (!env.DATA_GO_KEY) return { keyMissing: true };
  const area = bizArea(body.area);
  const cacheKey = new Request(`https://bizhelp.kr/__money/bizrows/v2/${area.key}`);
  const hit = await caches.default.match(cacheKey);
  if (hit) return hit.json();
  const rows = [];
  for (const [title, lcode] of BIZ_ROWS) {
    const d = await sdsc(env, 'storeListInDong', { ...area, indsLclsCd: lcode, numOfRows: 12, pageNo: 1 }, false);
    rows.push({ title, lcode, total: d.total, items: d.items.map(bizItem) });
    await new Promise(ok => setTimeout(ok, 350));
  }
  const result = { rows };
  await caches.default.put(cacheKey, new Response(JSON.stringify(result), { headers: { 'cache-control': 'max-age=604800' } }));
  return result;
}

async function api(req, env, url) {
  if (req.method !== 'POST') fail(405, 'POST만 받습니다.');
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) fail(403, '허용되지 않은 요청입니다.');
  if (!(req.headers.get('content-type') || '').includes('application/json')) fail(415, 'JSON만 받습니다.');
  const body = await req.json().catch(() => fail(400, '요청 형식이 올바르지 않습니다.'));
  const path = url.pathname.slice('/api/'.length);
  if (!['lookup', 'geocode', 'stores', 'areas', 'upjong', 'report', 'biz', 'bizrows'].includes(path)) fail(404, '없는 경로입니다.');
  await rateLimit(req, env);
  if (path === 'lookup') {
    const no = String(body.biz_no || '').slice(0, 20).replace(/\D/g, '');
    if (!validBizNo(no)) return json({ valid: false });
    return json({ valid: true, bizNo: no, ...await ntsStatus(env, no) });
  }
  if (path === 'geocode') return json(await geocode(body.q));
  if (path === 'areas') return json(await areas(env, body));
  if (path === 'upjong') return json(await upjong(env));
  if (path === 'report') return json(await report(env, body));
  if (path === 'biz') return json(await bizList(env, body));
  if (path === 'bizrows') return json(await bizRows(env, body));
  return json(await storesNearby(env, body));
}

export const MONEY_API_PATHS = ['lookup', 'geocode', 'stores', 'areas', 'upjong', 'report', 'biz', 'bizrows'];

export async function moneyApi(req, env) {
  const url = new URL(req.url);
  try {
    return await api(req, env, url);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    return json({ error: '일시적인 오류입니다. 잠시 후 다시 시도해 주세요.' }, 500);
  }
}
