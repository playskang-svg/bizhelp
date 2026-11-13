// 농축산물 시세 — sise.pinda.kr(시세핀다)와 같은 원천: 한국농수산식품유통공사 KAMIS 일별 부류별 소매가격(dailyPriceByCategoryList).
// 키: Workers 시크릿 KAMIS_KEY·KAMIS_ID(없으면 시세핀다와 같이 KAMIS 공개 test 키). 출처 표시 필수.
// GET /api/sise → JSON. /sise/ 화면은 worker-entry.js 가 siseBlock() 결과를 정적 페이지에 끼워 넣는다(검색엔진도 값을 읽게).
// 받기 실패하면 ok:false 를 돌려주고 화면은 '잠시 후 다시' 안내를 그대로 둔다.
import { json, fetchJson } from './util.mjs';
import { SISE_ITEMS } from '../../data/sise-items.mjs';

export const SISE_ORIGIN = 'https://sise.pinda.kr';
export const SISE_SOURCE = '한국농수산식품유통공사(aT) KAMIS 소매가격(전국 평균)';
// [시세핀다 분류 id, KAMIS 부류코드, 탭 이름]
export const SISE_GROUPS = [
  ['veg', 200, '채소'],
  ['fruit', 400, '과일'],
  ['meat', 500, '축산·계란'],
  ['sea', 600, '수산'],
  ['grain', 100, '쌀·곡물'],
  ['special', 300, '버섯·견과'],
];
const TTL = 6 * 3600; // 하루 1회(평일 17시 이후) 갱신되는 자료라 6시간 캐시
const CACHE_KEY = 'https://bizhelp.kr/__cache/sise-v2'; // v2: 정식 KAMIS 키 등록(2026-11-14) 뒤 새로 받기

const num = (s) => { const n = Number(String(s ?? '').replace(/,/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
const pct = (now, base) => (now && base ? Math.round(((now - base) / base) * 1000) / 10 : null);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const won = (n) => (n == null ? '-' : n.toLocaleString('ko-KR'));

async function kamis(env, code, day) {
  const qs = new URLSearchParams({
    action: 'dailyPriceByCategoryList', p_product_cls_code: '01', p_regday: day, p_convert_kg_yn: 'N',
    p_item_category_code: String(code), p_cert_key: env.KAMIS_KEY || 'test', p_cert_id: env.KAMIS_ID || 'test', p_returntype: 'json',
  });
  const r = await fetchJson(`https://www.kamis.or.kr/service/price/xml.do?${qs}`, { headers: { 'user-agent': 'Mozilla/5.0' } }, 12000);
  const items = r?.data?.item;
  return Array.isArray(items) ? items : [];
}

// 품목코드마다 한 줄: 값이 있는 '상품' 등급 첫 품종, 없으면 값이 있는 첫 줄
function summarize(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!num(r.dpr1)) continue;
    const cur = by.get(r.item_code);
    if (!cur || (cur.rank !== '상품' && r.rank === '상품')) by.set(r.item_code, r);
  }
  return [...by.values()].map((r) => {
    const price = num(r.dpr1), prev = num(r.dpr2), w1 = num(r.dpr3), y1 = num(r.dpr6);
    const link = SISE_ITEMS[r.item_code];
    return {
      code: r.item_code, name: r.item_name, kind: String(r.kind_name || '').replace(/\([^()]*\)$/, ''), rank: r.rank, unit: r.unit,
      price, prev, w1, y1, chgD: pct(price, prev), chgW: pct(price, w1), chgY: pct(price, y1),
      href: link ? `${SISE_ORIGIN}/item/${link[0]}` : null,
    };
  });
}

async function load(env) {
  for (let back = 0; back < 8; back++) {
    const day = new Date(Date.now() + 9 * 3600e3 - back * 864e5).toISOString().slice(0, 10);
    const veg = await kamis(env, 200, day);
    if (!veg.some((r) => num(r.dpr1))) continue;
    const groups = [];
    for (const [id, code, name] of SISE_GROUPS) {
      let rows = veg;
      if (code !== 200) { try { rows = await kamis(env, code, day); } catch { rows = []; } }
      groups.push({ id, code, name, href: `${SISE_ORIGIN}/c/${id}`, items: summarize(rows) });
    }
    const all = groups.flatMap((g) => g.items.map((x) => ({ ...x, group: g.name }))).filter((x) => x.chgW !== null);
    const up = all.filter((x) => x.chgW > 0).sort((a, b) => b.chgW - a.chgW).slice(0, 3);
    const down = all.filter((x) => x.chgW < 0).sort((a, b) => a.chgW - b.chgW).slice(0, 3);
    return { ok: true, day, source: SISE_SOURCE, key: env.KAMIS_KEY && env.KAMIS_ID ? 'official' : 'test', groups, movers: { up, down }, updatedAt: new Date().toISOString() };
  }
  throw new Error('KAMIS: 최근 8일 값 없음');
}

/** 엣지 캐시를 거친 시세 자료. 실패하면 null */
export async function getSise(env) {
  const cache = globalThis.caches?.default;
  const key = new Request(CACHE_KEY);
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit.json();
  }
  try {
    const data = await load(env);
    if (cache && data.groups.some((g) => g.items.length)) {
      await cache.put(key, new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${TTL}` } }));
    }
    return data;
  } catch {
    return null;
  }
}

export async function sise({ env }) {
  const data = await getSise(env);
  if (!data) return json({ ok: false, error: '시세를 잠시 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.' }, { status: 503 });
  return json(data, { maxAge: 1800 });
}

const dayText = (d) => { const [y, m, dd] = d.split('-'); return `${y}년 ${Number(m)}월 ${Number(dd)}일`; };
const chg = (v) => (v == null ? '<span class="sz-flat">-</span>' : `<span class="${v > 0 ? 'sz-up' : v < 0 ? 'sz-down' : 'sz-flat'}">${v > 0 ? '▲' : v < 0 ? '▼' : '–'} ${Math.abs(v)}%</span>`);
const mover = (x) => `${esc(x.name)}(${esc(x.group)}) ${x.chgW > 0 ? '+' : ''}${x.chgW}%`;

/** /sise/ 화면에 끼워 넣을 HTML(요약 답 + 분류 탭 + 표) */
export function siseBlock(data) {
  const { up, down } = data.movers;
  const lead = `<p class="sz-lead"><strong>${dayText(data.day)} 기준, 일주일 전보다 가장 많이 오른 품목은 ${up.length ? up.map(mover).join(', ') : '없음'}이고, 가장 많이 내린 품목은 ${down.length ? down.map(mover).join(', ') : '없음'}입니다.</strong> 오른 품목은 메뉴 원가와 발주량을 먼저 점검하고, 내린 품목은 이번 주 메뉴·행사에 활용해 보세요.</p>`;
  const tabs = data.groups.map((g, i) => `<button type="button" class="bh-tab${i ? '' : ' on'}" data-bh-tab="${g.id}">${esc(g.name)}</button>`).join('');
  const panels = data.groups.map((g, i) => {
    const rows = g.items.map((x) => `<tr><td>${x.href ? `<a href="${x.href}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name)}<span class="sz-kind">${esc(x.kind)}${x.rank ? ` · ${esc(x.rank)}` : ''}</span></td><td class="sz-n">${won(x.price)}<span class="sz-u">원/${esc(x.unit)}</span></td><td class="sz-n">${chg(x.chgD)}</td><td class="sz-n">${chg(x.chgW)}</td><td class="sz-n">${chg(x.chgY)}</td></tr>`).join('');
    return `<div data-bh-panel="${g.id}"${i ? ' hidden' : ''}>
      ${g.items.length ? `<div class="sz-tbl"><table><caption>${esc(g.name)} 소매가격 (${dayText(data.day)})</caption><thead><tr><th>품목</th><th>오늘 가격</th><th>전일 대비</th><th>전주 대비</th><th>1년 전 대비</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="bh-hint">이 분류는 오늘 값이 아직 없습니다.</p>'}
      <p class="sz-more"><a href="${g.href}" target="_blank" rel="noopener">${esc(g.name)} 시세 자세히 보기(시세핀다) ↗</a></p>
    </div>`;
  }).join('');
  return `${lead}
    <div class="bh-tabs" role="tablist">${tabs}</div>
    ${panels}
    <p class="bh-hint">기준일 ${dayText(data.day)} · 출처: ${esc(data.source)}. 실제 판매가는 매장·규격·산지에 따라 다릅니다. 하루 한 번(평일 저녁) 갱신됩니다.</p>`;
}
