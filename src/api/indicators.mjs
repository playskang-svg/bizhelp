// GET /api/indicators — 환율(USD·JPY100·EUR·CNY), 기준금리(한국은행 ECOS), 휘발유·경유 전국평균(오피넷)
import { json, fetchJson, cached, ymd } from './util.mjs';

const FX = [
  { code: '0000001', key: 'USD', label: '미국 달러', unit: '원/달러' },
  { code: '0000002', key: 'JPY', label: '일본 엔 100', unit: '원/100엔' },
  { code: '0000003', key: 'EUR', label: '유로', unit: '원/유로' },
  { code: '0000053', key: 'CNY', label: '중국 위안', unit: '원/위안' },
];

export async function indicators({ request, env }) {
  return cached(request, 60 * 30, async () => {
    const warn = []; // 실패 원인(키 값은 지움). 화면은 쓰지 않고 점검용으로만 응답에 싣는다
    const note = (k) => (e) => { warn.push(`${k}: ${String(e?.message || e).split(env.ECOS_API_KEY || '\0').join('***').slice(0, 160)}`); return null; };
    const [fx, rate, oil] = await Promise.all([
      env.ECOS_API_KEY ? getFx(env.ECOS_API_KEY, note) : null,
      env.ECOS_API_KEY ? getBaseRate(env.ECOS_API_KEY).catch(note('BASE')) : null,
      env.OPINET_API_KEY ? getOil(env.OPINET_API_KEY).catch(note('OIL')) : null,
    ]);
    // 실제 값만 보여 준다. 하나도 없으면 '준비 중'(화면에서 카드 숨김). ?demo=1 이면 샘플.
    const items = [...(fx || []), ...(oil || []), ...(rate ? [rate] : [])].filter((x) => Number.isFinite(x.value));
    const wantDemo = new URL(request.url).searchParams.has('demo');
    if (!items.length && !wantDemo) return json({ ok: false, error: '지표 연결을 준비하고 있습니다.', warn }, { status: 503 });
    const demo = !items.length;
    if (demo) items.push(...DEMO.fx, ...DEMO.oil, DEMO.rate);
    return json({
      ok: true,
      demo,
      items,
      sources: '환율·금리: 한국은행 ECOS · 유가: 한국석유공사 오피넷',
      updatedAt: new Date().toISOString(),
      warn,
    }, { maxAge: 1800 });
  });
}

// 통화별로 하나씩 부른다: ECOS 가 같은 키의 동시 호출을 거절할 때가 있고, 한 통화 실패로 나머지까지 버리지 않기 위해서
async function getFx(key, note) {
  const end = ymd();
  const start = ymd(new Date(Date.now() - 14 * 86400000));
  const out = [];
  for (const f of FX) {
    try {
      const r = await fetchJson(`https://ecos.bok.or.kr/api/StatisticSearch/${key}/json/kr/1/20/731Y001/D/${start}/${end}/${f.code}`);
      const rows = r?.StatisticSearch?.row || [];
      if (!rows.length) throw new Error(r?.RESULT?.MESSAGE || '자료 없음');
      const last = rows.at(-1), prev = rows.at(-2);
      const v = Number(last.DATA_VALUE), p = Number(prev?.DATA_VALUE);
      out.push({ key: f.key, label: f.label, unit: f.unit, value: v, diff: prev ? round(v - p) : 0, date: last.TIME });
    } catch (e) {
      note(f.key)(e);
    }
  }
  return out;
}

async function getBaseRate(key) {
  const end = ymd().slice(0, 6);
  const d = new Date(); d.setMonth(d.getMonth() - 6);
  const start = ymd(d).slice(0, 6);
  const r = await fetchJson(`https://ecos.bok.or.kr/api/StatisticSearch/${key}/json/kr/1/12/722Y001/M/${start}/${end}/0101000`);
  const rows = r?.StatisticSearch?.row || [];
  const last = rows.at(-1), prev = rows.at(-2);
  return { key: 'BASE', label: '기준금리', unit: '연%', value: Number(last?.DATA_VALUE), diff: prev ? round(Number(last.DATA_VALUE) - Number(prev.DATA_VALUE)) : 0, date: last?.TIME };
}

async function getOil(key) {
  const r = await fetchJson(`https://www.opinet.co.kr/api/avgAllPrice.do?out=json&certkey=${key}`);
  const list = r?.RESULT?.OIL || [];
  // 승인 전 키 등은 빈 목록이 온다 — 조용히 버리지 말고 원인을 남긴다
  if (!list.length) throw new Error(`빈 응답: ${JSON.stringify(r).slice(0, 120)}`);
  const pick = (cd, label) => {
    const o = list.find((x) => x.PRODCD === cd);
    return { key: cd, label, unit: '원/L', value: Number(o?.PRICE), diff: Number(o?.DIFF) || 0, date: o?.TRADE_DT };
  };
  return [pick('B027', '휘발유'), pick('D047', '경유')];
}

const round = (n) => Math.round(n * 100) / 100;

const DEMO = {
  fx: [
    { key: 'USD', label: '미국 달러', unit: '원/달러', value: 1342.0, diff: 1.3 },
    { key: 'JPY', label: '일본 엔 100', unit: '원/100엔', value: 852.31, diff: 5.96 },
    { key: 'EUR', label: '유로', unit: '원/유로', value: 1505.86, diff: -0.28 },
    { key: 'CNY', label: '중국 위안', unit: '원/위안', value: 201.34, diff: 0.82 },
  ],
  oil: [
    { key: 'B027', label: '휘발유', unit: '원/L', value: 1855, diff: 0.01 },
    { key: 'D047', label: '경유', unit: '원/L', value: 1841, diff: -0.24 },
  ],
  rate: { key: 'BASE', label: '기준금리', unit: '연%', value: 3.0, diff: 0 },
};
