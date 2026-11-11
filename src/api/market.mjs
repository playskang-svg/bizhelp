// GET /api/basket — 장바구니 물가 (KAMIS 소매가, 전국 평균). 분류별 평년 대비 등락과 대표 품목
// GET /api/commodities — 국제 원자재 월평균 (한국은행 ECOS 902Y003 국제상품가격: 금·구리·알루미늄·니켈·원유)
//   + KRX 금 시세 일별 (공공데이터포털 금융위원회_일반상품시세정보, DATA_GO_KEY. 활용신청이 안 됐으면 빠진다)
// KAMIS 키(KAMIS_KEY·KAMIS_ID 시크릿)가 없으면 KAMIS 공개 시험 키 'test' 로 부른다(sise.pinda.kr 과 같음).
import { json, fetchJson, cached, ymd } from './util.mjs';

export const BASKET_CATS = [
  { code: 100, id: 'grain', name: '쌀·곡물' },
  { code: 200, id: 'veg', name: '채소' },
  { code: 300, id: 'special', name: '버섯·견과' },
  { code: 400, id: 'fruit', name: '과일' },
  { code: 500, id: 'meat', name: '고기·계란' },
  { code: 600, id: 'sea', name: '수산물' },
];
// 장바구니 대표 품목: [품목명, 품종 앞글자(없으면 아무거나)]
const BASKET = [['쌀', '20kg'], ['배추'], ['무'], ['양파'], ['대파'], ['마늘'], ['사과'], ['감귤'], ['돼지', '삼겹'], ['닭'], ['계란'], ['고등어'], ['오징어']];

const num = (v) => { const n = Number(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
const pct = (a, b) => (a && b ? Math.round((a / b - 1) * 1000) / 10 : null);
const mean = (xs) => { const v = xs.filter((x) => x != null); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null; };

const row = (r) => ({
  name: r.item_name, kind: String(r.kind_name || '').replace(/\(.*$/, ''), rank: r.rank, unit: r.unit,
  price: num(r.dpr1), w1: num(r.dpr3), m1: num(r.dpr5), y1: num(r.dpr6), avg: num(r.dpr7),
});

// rowsByCat: { 100: [KAMIS item…], 200: […] } → 화면용 요약 (테스트에서 직접 부른다)
export function summarizeBasket(rowsByCat) {
  const all = [];
  const cats = BASKET_CATS.map((c) => {
    const seen = new Set();
    const rows = (rowsByCat[c.code] || []).map(row).filter((r) => r.price && !seen.has(r.name + r.kind + r.rank) && seen.add(r.name + r.kind + r.rank));
    // 품목(item_name)마다 한 줄: 상품 등급이 있으면 그 줄
    const byItem = new Map();
    for (const r of rows) if (!byItem.has(r.name) || (r.rank === '상품' && byItem.get(r.name).rank !== '상품')) byItem.set(r.name, r);
    const items = [...byItem.values()].map((r) => ({ ...r, vsAvg: pct(r.price, r.avg), vsYear: pct(r.price, r.y1), vsMonth: pct(r.price, r.m1), cat: c.name }));
    all.push(...items);
    return {
      id: c.id, name: c.name, count: items.length,
      vsAvg: mean(items.map((x) => x.vsAvg)), vsYear: mean(items.map((x) => x.vsYear)), vsMonth: mean(items.map((x) => x.vsMonth)),
      up: items.filter((x) => x.vsAvg > 3).length, down: items.filter((x) => x.vsAvg < -3).length,
    };
  }).filter((c) => c.count);
  const withAvg = all.filter((x) => x.vsAvg != null);
  const pickFields = (x) => ({ name: x.name, kind: x.kind, unit: x.unit, price: x.price, vsAvg: x.vsAvg, vsYear: x.vsYear, cat: x.cat });
  const basket = BASKET.map(([name, kind]) => all.find((x) => x.name === name && (!kind || x.kind.startsWith(kind))) || all.find((x) => x.name === name)).filter(Boolean).map(pickFields);
  return {
    cats,
    basket,
    risers: [...withAvg].sort((a, b) => b.vsAvg - a.vsAvg).slice(0, 5).map(pickFields),
    fallers: [...withAvg].sort((a, b) => a.vsAvg - b.vsAvg).slice(0, 5).map(pickFields),
    total: all.length,
  };
}

async function kamisDay(env, code, day) {
  const qs = new URLSearchParams({
    action: 'dailyPriceByCategoryList', p_product_cls_code: '01', p_regday: day, p_convert_kg_yn: 'N',
    p_item_category_code: String(code), p_cert_key: env.KAMIS_KEY || 'test', p_cert_id: env.KAMIS_ID || 'test', p_returntype: 'json',
  });
  const j = await fetchJson(`https://www.kamis.or.kr/service/price/xml.do?${qs}`, { headers: { 'user-agent': 'Mozilla/5.0 (bizhelp.kr)' } }, 10000);
  return Array.isArray(j?.data?.item) ? j.data.item : [];
}

export async function basket({ request, env }) {
  return cached(request, 60 * 60 * 3, async () => {
    // 오늘 값은 오후에 올라온다. 값이 있는 가장 최근 날을 최대 7일 거슬러 찾는다
    for (let back = 0; back < 7; back++) {
      const day = new Date(Date.now() + 9 * 3600e3 - back * 864e5).toISOString().slice(0, 10);
      const first = await kamisDay(env, 200, day).catch(() => []);
      if (!first.some((r) => num(r.dpr1))) continue;
      const rowsByCat = { 200: first };
      for (const c of BASKET_CATS) if (!rowsByCat[c.code]) rowsByCat[c.code] = await kamisDay(env, c.code, day).catch(() => []);
      return json({ ok: true, day, ...summarizeBasket(rowsByCat), source: 'KAMIS 농산물유통정보(한국농수산식품유통공사) 소매가격, 전국 평균', more: 'https://sise.pinda.kr/' }, { maxAge: 3600 });
    }
    return json({ ok: false, error: '장바구니 시세를 불러오지 못했습니다.' }, { status: 503 });
  });
}

// ---------- 원자재 ----------
const COMMOD = [
  { code: '040101', key: 'GOLD', label: '금' },
  { code: '040202', key: 'COPPER', label: '구리' },
  { code: '040203', key: 'ALU', label: '알루미늄' },
  { code: '040204', key: 'NICKEL', label: '니켈' },
  { code: '010102', key: 'DUBAI', label: '두바이유' },
];

export async function commodities({ request, env }) {
  return cached(request, 60 * 60 * 12, async () => {
    const warn = [];
    const hide = (s) => String(s?.message || s).split(env.ECOS_API_KEY || '\0').join('***').split(env.DATA_GO_KEY || '\0').join('***').slice(0, 160);
    const items = [];
    if (env.ECOS_API_KEY) {
      const d = new Date(); d.setMonth(d.getMonth() - 14);
      const start = ymd(d).slice(0, 6), end = ymd().slice(0, 6);
      for (const c of COMMOD) {
        try {
          const r = await fetchJson(`https://ecos.bok.or.kr/api/StatisticSearch/${env.ECOS_API_KEY}/json/kr/1/20/902Y003/M/${start}/${end}/${c.code}`);
          const rows = r?.StatisticSearch?.row || [];
          if (!rows.length) throw new Error(r?.RESULT?.MESSAGE || '자료 없음');
          const series = rows.map((x) => ({ t: x.TIME, v: Number(x.DATA_VALUE) })).filter((x) => Number.isFinite(x.v));
          const last = series.at(-1), prev = series.at(-2);
          items.push({ key: c.key, label: c.label, unit: rows.at(-1).UNIT_NAME || '', value: last.v, diffPct: prev ? pct(last.v, prev.v) : null, date: last.t, series: series.slice(-12) });
        } catch (e) { warn.push(`${c.key}: ${hide(e)}`); }
      }
    }
    let krxGold = null;
    if (env.DATA_GO_KEY) {
      try {
        const qs = new URLSearchParams({ serviceKey: env.DATA_GO_KEY, resultType: 'json', numOfRows: '40', pageNo: '1' });
        const r = await fetchJson(`https://apis.data.go.kr/1160100/service/GetGeneralProductInfoService/getGoldPriceInfo?${qs}`);
        const list = [].concat(r?.response?.body?.items?.item || []);
        // 금 99.99_1kg (1g 가격)
        const g = list.filter((x) => /1kg/.test(x.itmsNm || '') || /1Kg/i.test(x.itmsNm || '')).sort((a, b) => String(b.basDt).localeCompare(String(a.basDt)));
        if (g.length) krxGold = { label: 'KRX 금 99.99 (1g)', unit: '원/g', value: Number(g[0].clpr), diffPct: Number(g[0].fltRt) || 0, date: g[0].basDt, series: g.slice(0, 20).reverse().map((x) => ({ t: x.basDt, v: Number(x.clpr) })) };
        else throw new Error(`빈 응답: ${JSON.stringify(r).slice(0, 120)}`);
      } catch (e) { warn.push(`KRX_GOLD: ${hide(e)}`); }
    }
    if (!items.length && !krxGold) return json({ ok: false, error: '원자재 시세 연결을 준비하고 있습니다.', warn }, { status: 503 });
    return json({ ok: true, items, krxGold, sources: '국제 원자재: 한국은행 ECOS 국제상품가격(월평균) · 금 현물: 한국거래소 KRX 금시장(공공데이터포털)', warn }, { maxAge: 3600 });
  });
}
