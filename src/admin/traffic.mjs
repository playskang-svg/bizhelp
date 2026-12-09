// 비공개 트래픽 보고 /traffic/ — GA4(실시간·기간 보고) + 서치콘솔(검색어·페이지) 를 서비스계정으로 읽는다.
// env: GA_SA_JSON(서비스계정 키 JSON 문자열, 시크릿), GA4_PROPERTY(기본 554839234), GSC_SITE(기본 https://bizhelp.kr/)
// 라우트: GET /traffic/ (페이지), GET /api/traffic/realtime, /api/traffic/summary?range=7d, /api/traffic/search?range=28d
// 로그인은 src/admin/auth.mjs 의 guard (ADMIN_KEY).
import { guard, html, json } from './auth.mjs';

const DEF_PROPERTY = '554839234';
const DEF_SITE = 'https://bizhelp.kr/';
const SCOPES = 'https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly';

// ---------- 서비스계정 토큰 (RS256 JWT → OAuth 토큰, 워커 인스턴스 안에서 50분 캐시) ----------
const b64u = (buf) => {
  const bytes = typeof buf === 'string' ? new TextEncoder().encode(buf) : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export async function makeJwt(sa, scope, now = Math.floor(Date.now() / 1000)) {
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`));
  return `${head}.${claim}.${b64u(sig)}`;
}

let tokenCache = { token: '', exp: 0 };
async function token(env) {
  if (tokenCache.token && Date.now() < tokenCache.exp) return tokenCache.token;
  if (!env.GA_SA_JSON) throw new Error('GA_SA_JSON 시크릿이 없습니다');
  const sa = JSON.parse(env.GA_SA_JSON);
  const assertion = await makeJwt(sa, SCOPES);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${assertion}`,
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`토큰 발급 실패: ${j.error || r.status}`);
  tokenCache = { token: j.access_token, exp: Date.now() + 50 * 60 * 1000 };
  return j.access_token;
}

async function gpost(env, url, body) {
  const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${await token(env)}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || `HTTP ${r.status}`);
  return j;
}

// ---------- GA4 ----------
const prop = (env) => `https://analyticsdata.googleapis.com/v1beta/properties/${env.GA4_PROPERTY || DEF_PROPERTY}`;
const rows = (rep) => (rep.rows || []).map((r) => ({
  d: (r.dimensionValues || []).map((v) => v.value),
  m: (r.metricValues || []).map((v) => Number(v.value)),
}));

async function realtime(env) {
  const rt = (dims, metrics = ['activeUsers'], limit = 10, extra = {}) => gpost(env, `${prop(env)}:runRealtimeReport`, {
    dimensions: dims.map((name) => ({ name })), metrics: metrics.map((name) => ({ name })), limit, ...extra,
  });
  const [total, pages, sources, devices, cities, minutes] = await Promise.all([
    rt([], ['activeUsers', 'screenPageViews']),
    rt(['unifiedScreenName'], ['activeUsers', 'screenPageViews'], 15),
    rt(['firstUserSource'], ['activeUsers'], 10).catch(() => ({ rows: [] })),
    rt(['deviceCategory'], ['activeUsers'], 5),
    rt(['city'], ['activeUsers'], 8),
    rt(['minutesAgo'], ['activeUsers'], 30, { orderBys: [{ dimension: { dimensionName: 'minutesAgo', orderType: 'NUMERIC' } }] }),
  ]);
  const t = rows(total)[0]?.m || [0, 0];
  const perMin = Array(30).fill(0);
  for (const r of rows(minutes)) { const i = Number(r.d[0]); if (i >= 0 && i < 30) perMin[i] = r.m[0]; }
  return {
    activeUsers: t[0], views: t[1], perMinute: perMin,
    pages: rows(pages).map((r) => ({ title: r.d[0], users: r.m[0], views: r.m[1] })),
    sources: rows(sources).map((r) => ({ source: r.d[0], users: r.m[0] })),
    devices: rows(devices).map((r) => ({ device: r.d[0], users: r.m[0] })),
    cities: rows(cities).map((r) => ({ city: r.d[0], users: r.m[0] })),
  };
}

const RANGES = { today: ['today', 'today', 'yesterday', 'yesterday'], '7d': ['7daysAgo', 'yesterday', '14daysAgo', '8daysAgo'], '28d': ['28daysAgo', 'yesterday', '56daysAgo', '29daysAgo'] };

async function summary(env, range) {
  const [s, e, ps, pe] = RANGES[range] || RANGES['7d'];
  const rep = (body) => gpost(env, `${prop(env)}:runReport`, body);
  const cur = [{ startDate: s, endDate: e }];
  const M = ['activeUsers', 'sessions', 'screenPageViews', 'engagementRate', 'averageSessionDuration'];
  const [tot, trend, pages, sources, landing, events] = await Promise.all([
    rep({ dateRanges: [{ startDate: s, endDate: e, name: 'cur' }, { startDate: ps, endDate: pe, name: 'prev' }], metrics: M.map((name) => ({ name })) }),
    rep({ dateRanges: range === 'today' ? [{ startDate: '6daysAgo', endDate: 'today' }] : cur, dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }], orderBys: [{ dimension: { dimensionName: 'date' } }], limit: 90 }),
    rep({ dateRanges: cur, dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }], metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }, { name: 'userEngagementDuration' }], orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 30 }),
    rep({ dateRanges: cur, dimensions: [{ name: 'sessionSourceMedium' }], metrics: [{ name: 'sessions' }, { name: 'activeUsers' }, { name: 'engagementRate' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 20 }),
    rep({ dateRanges: cur, dimensions: [{ name: 'landingPage' }], metrics: [{ name: 'sessions' }, { name: 'engagementRate' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 20 }),
    rep({ dateRanges: cur, dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }], orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }], limit: 15 }),
  ]);
  // 두 기간을 넣으면 행마다 dateRange 차원이 붙는다
  const byRange = {};
  for (const r of tot.rows || []) byRange[r.dimensionValues?.[0]?.value || 'cur'] = r.metricValues.map((v) => Number(v.value));
  const z = M.map(() => 0);
  return {
    range,
    totals: Object.fromEntries(M.map((k, i) => [k, { cur: (byRange.cur || z)[i], prev: (byRange.prev || z)[i] }])),
    trend: rows(trend).map((r) => ({ date: r.d[0], users: r.m[0], sessions: r.m[1], views: r.m[2] })),
    pages: rows(pages).map((r) => ({ path: r.d[0], title: r.d[1], views: r.m[0], users: r.m[1], avgSec: r.m[1] ? Math.round(r.m[2] / r.m[1]) : 0 })),
    sources: rows(sources).map((r) => ({ source: r.d[0], sessions: r.m[0], users: r.m[1], engagement: r.m[2] })),
    landing: rows(landing).map((r) => ({ path: r.d[0], sessions: r.m[0], engagement: r.m[1] })),
    events: rows(events).map((r) => ({ name: r.d[0], count: r.m[0] })),
  };
}

// ---------- 서치콘솔 ----------
const ymd = (d) => new Date(d).toISOString().slice(0, 10);
async function gsc(env, body) {
  const site = encodeURIComponent(env.GSC_SITE || DEF_SITE);
  const j = await gpost(env, `https://searchconsole.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`, body);
  return (j.rows || []).map((r) => ({ key: r.keys?.[0], clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position }));
}

async function search(env, range) {
  const days = range === '7d' ? 7 : range === '90d' ? 90 : 28;
  const end = Date.now() - 2 * 864e5; // 서치콘솔은 2~3일 늦게 확정된다
  const cur = { startDate: ymd(end - (days - 1) * 864e5), endDate: ymd(end) };
  const prev = { startDate: ymd(end - (2 * days - 1) * 864e5), endDate: ymd(end - days * 864e5) };
  const q = (r, dim, rowLimit = 250) => gsc(env, { ...r, dimensions: [dim], rowLimit, dataState: 'all' });
  const [queries, prevQueries, pages, daily] = await Promise.all([
    q(cur, 'query', 500), q(prev, 'query', 500), q(cur, 'page', 100), gsc(env, { ...cur, dimensions: ['date'], rowLimit: 100, dataState: 'all' }),
  ]);
  const pm = new Map(prevQueries.map((r) => [r.key, r]));
  const moved = queries.filter((r) => pm.has(r.key) && r.impressions >= 10).map((r) => ({ ...r, prevPos: pm.get(r.key).position, delta: pm.get(r.key).position - r.position }));
  const tot = (a) => a.reduce((s, r) => ({ clicks: s.clicks + r.clicks, impressions: s.impressions + r.impressions }), { clicks: 0, impressions: 0 });
  return {
    range, period: cur,
    totals: { cur: tot(daily), prev: tot(prevQueries) },
    daily: daily.map((r) => ({ date: r.key, clicks: r.clicks, impressions: r.impressions })).sort((a, b) => a.date.localeCompare(b.date)),
    queries: queries.slice(0, 100),
    pages: pages.slice(0, 50),
    nearTop: queries.filter((r) => r.position >= 8 && r.position <= 20 && r.impressions >= 5).sort((a, b) => b.impressions - a.impressions).slice(0, 30),
    up: moved.filter((r) => r.delta >= 1).sort((a, b) => b.delta - a.delta).slice(0, 15),
    down: moved.filter((r) => r.delta <= -1).sort((a, b) => a.delta - b.delta).slice(0, 15),
    newQueries: queries.filter((r) => !pm.has(r.key)).sort((a, b) => b.impressions - a.impressions).slice(0, 20),
  };
}

// ---------- 라우터 ----------
export async function trafficRoute(request, env) {
  const { pathname, searchParams } = new URL(request.url);
  const isPage = pathname === '/traffic' || pathname === '/traffic/';
  const isApi = pathname.startsWith('/api/traffic/');
  if (!isPage && !isApi) return null;
  const blocked = await guard(request, env);
  if (blocked) return blocked;
  if (isPage) return html(PAGE);
  const range = searchParams.get('range') || '7d';
  try {
    if (pathname === '/api/traffic/realtime') return json({ ok: true, at: Date.now(), ...(await realtime(env)) });
    if (pathname === '/api/traffic/summary') return json({ ok: true, ...(await summary(env, range)) });
    if (pathname === '/api/traffic/search') return json({ ok: true, ...(await search(env, range)) });
    return json({ ok: false, error: '없는 경로' }, 404);
  } catch (e) {
    return json({ ok: false, error: String(e.message || e) }, 502);
  }
}

// ---------- 화면 ----------
const PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>트래픽 보고 · 비즈헬프</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css">
<style>
:root{--ink:#14181f;--soft:#5b6472;--faint:#8b93a1;--line:#e7e9ee;--bg:#f5f6f8;--card:#fff;--navy:#0f1f3d;--accent:#b5461e;--up:#0f8a4f;--down:#c0392b}
*{box-sizing:border-box}body{margin:0;font-family:Pretendard,system-ui,sans-serif;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased}
header{position:sticky;top:0;z-index:5;background:var(--navy);color:#fff}
.hd{max-width:1240px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.hd h1{font-size:17px;margin:0;font-weight:800;letter-spacing:-.02em}.hd h1 span{opacity:.6;font-weight:600;margin-left:6px}
.hd nav{display:flex;gap:4px;margin-left:auto}.hd nav a{color:#fff;opacity:.75;text-decoration:none;padding:6px 10px;border-radius:8px;font-size:14px}.hd nav a:hover{opacity:1;background:rgba(255,255,255,.1)}
.seg{display:inline-flex;background:rgba(255,255,255,.12);border-radius:10px;padding:3px}.seg button{border:0;background:transparent;color:#fff;padding:6px 12px;border-radius:8px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;opacity:.75}.seg button.on{background:#fff;color:var(--navy);opacity:1}
main{max-width:1240px;margin:0 auto;padding:20px}
section{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px;margin-bottom:16px}
h2{font-size:16px;margin:0 0 14px;display:flex;align-items:center;gap:8px;letter-spacing:-.02em}h2 small{font-weight:500;color:var(--faint);font-size:12.5px}
.live{display:inline-block;width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 0 rgba(34,197,94,.6);animation:p 1.8s infinite}@keyframes p{70%{box-shadow:0 0 0 8px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}
.grid{display:grid;gap:16px}.g2{grid-template-columns:1fr 1fr}.g3{grid-template-columns:repeat(3,1fr)}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}
.kpi{border:1px solid var(--line);border-radius:12px;padding:14px}.kpi b{display:block;font-size:26px;font-weight:800;letter-spacing:-.03em;margin-top:2px}.kpi span{font-size:13px;color:var(--soft)}.kpi i{font-style:normal;font-size:12.5px;font-weight:700}
.up{color:var(--up)}.down{color:var(--down)}
.rt{display:grid;grid-template-columns:220px 1fr;gap:20px;align-items:center}.rt .big{font-size:56px;font-weight:800;letter-spacing:-.04em;line-height:1}.rt .big small{display:block;font-size:13px;font-weight:600;color:var(--soft);margin-top:6px;letter-spacing:0}
.bars{display:flex;align-items:flex-end;gap:3px;height:70px}.bars i{flex:1;background:#c9d4ea;border-radius:3px 3px 0 0;min-height:2px}.bars i:last-child{background:var(--navy)}
.cap{display:flex;justify-content:space-between;font-size:11.5px;color:var(--faint);margin-top:4px}
table{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;font-size:12.5px;color:var(--faint);font-weight:600;padding:8px 6px;border-bottom:1px solid var(--line);cursor:pointer;white-space:nowrap;user-select:none}th.n,td.n{text-align:right}th:hover{color:var(--ink)}
td{padding:9px 6px;border-bottom:1px solid #f1f2f5;vertical-align:top}tr:last-child td{border-bottom:0}td.n{font-variant-numeric:tabular-nums;white-space:nowrap}
td .t{display:block;font-weight:600;max-width:460px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}td .p{display:block;font-size:12px;color:var(--faint);max-width:460px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
td a{color:inherit;text-decoration:none}td a:hover .t{color:var(--accent)}
.rank{color:var(--faint);font-weight:700;width:26px}
.bar{position:relative}.bar::before{content:"";position:absolute;left:0;top:4px;bottom:4px;width:var(--w);background:#eef2fa;border-radius:4px;z-index:0}.bar>*{position:relative}
.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{background:#f1f3f7;border-radius:999px;padding:4px 10px;font-size:13px}.chip b{margin-left:4px}
.spark{width:100%;height:120px;display:block}
.tabs{display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap}.tabs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}.tabs button.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.err{background:#fff4f2;border:1px solid #f5c9c0;color:#9b2c1c;padding:12px 14px;border-radius:12px;font-size:14px;margin-bottom:16px}
.muted{color:var(--faint);font-size:13px}.empty{color:var(--faint);padding:14px 4px;font-size:14px}
.skel{height:14px;background:linear-gradient(90deg,#eef0f4,#f7f8fa,#eef0f4);background-size:200% 100%;animation:sk 1.2s infinite;border-radius:6px;margin:10px 0}@keyframes sk{to{background-position:-200% 0}}
@media(max-width:900px){.kpis{grid-template-columns:repeat(2,1fr)}.g2,.g3{grid-template-columns:1fr}.rt{grid-template-columns:1fr}td .t,td .p{max-width:220px}main{padding:12px}section{padding:16px}}
</style></head><body>
<header><div class="hd"><h1>비즈헬프 트래픽<span>bizhelp.kr</span></h1>
<div class="seg" id="range"><button data-r="today">오늘</button><button data-r="7d" class="on">7일</button><button data-r="28d">28일</button></div>
<nav><a href="#rt">실시간</a><a href="#sum">요약</a><a href="#kw">검색어</a><a href="#pg">인기 페이지</a><a href="/research/">조사실</a></nav></div></header>
<main>
<div id="err"></div>
<section id="rt"><h2><span class="live"></span>실시간 <small id="rtAt">지난 30분</small></h2>
<div class="rt"><div class="big" id="rtUsers">–<small>지금 보고 있는 사람</small></div><div><div class="bars" id="rtBars"></div><div class="cap"><span>30분 전</span><span>지금</span></div></div></div>
<div class="grid g3" style="margin-top:18px"><div><h2 style="font-size:14px">지금 많이 보는 페이지</h2><div id="rtPages"><div class="skel"></div></div></div><div><h2 style="font-size:14px">유입 경로</h2><div id="rtSrc"><div class="skel"></div></div></div><div><h2 style="font-size:14px">기기 · 지역</h2><div id="rtDev"><div class="skel"></div></div></div></div></section>

<section id="sum"><h2>기간 요약 <small id="sumRange"></small></h2><div class="kpis" id="kpis"><div class="skel"></div></div>
<svg class="spark" id="trend" viewBox="0 0 600 120" preserveAspectRatio="none"></svg><div class="cap" id="trendCap"></div></section>

<section id="kw"><h2>유입 검색어 <small>구글 서치콘솔 · 2~3일 늦게 확정</small></h2>
<div class="kpis" id="gscKpi" style="grid-template-columns:repeat(4,1fr)"></div>
<div class="tabs" id="kwTabs"><button data-k="queries" class="on">검색어 순위</button><button data-k="nearTop">조금만 올리면 (8~20위)</button><button data-k="up">순위 오른 검색어</button><button data-k="down">순위 내린 검색어</button><button data-k="newQueries">새로 잡힌 검색어</button><button data-k="pages">페이지별</button></div>
<div id="kwTable"><div class="skel"></div></div></section>

<div class="grid g2">
<section id="pg"><h2>인기 페이지 순위</h2><div id="pages"><div class="skel"></div></div></section>
<section><h2>유입 경로 (소스/매체)</h2><div id="sources"><div class="skel"></div></div><h2 style="margin-top:20px">첫 방문 페이지</h2><div id="landing"><div class="skel"></div></div></section>
</div>
<section><h2>이벤트 상위</h2><div class="chips" id="events"></div></section>
<p class="muted">GA4 속성 554839234 · 실시간은 60초마다 자동 갱신됩니다.</p>
</main>
<script>
const $=s=>document.querySelector(s);const fmt=n=>Math.round(n).toLocaleString('ko-KR');const pct=n=>(n*100).toFixed(1)+'%';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sec=s=>s>=60?Math.floor(s/60)+'분 '+(s%60)+'초':s+'초';
let range='7d';
async function get(u){const r=await fetch(u,{credentials:'same-origin'});if(r.status===401){location.href='/traffic/';throw new Error('login')}const j=await r.json();if(!j.ok)throw new Error(j.error||'오류');return j}
function err(m){$('#err').innerHTML=m?'<div class="err">'+esc(m)+'</div>':''}
// 정렬되는 표: cols=[{k,label,n(숫자),f(표시)}]
function table(el,rows,cols,opt={}){
  if(!rows.length){el.innerHTML='<div class="empty">아직 데이터가 없습니다.</div>';return}
  let sk=opt.sort,sd=-1;const max=Math.max(...rows.map(r=>+r[opt.barKey]||0),1);
  const draw=()=>{const rs=sk?[...rows].sort((a,b)=>(typeof a[sk]==='number'?(a[sk]-b[sk]):String(a[sk]).localeCompare(String(b[sk])))*sd):rows;
    el.innerHTML='<table><thead><tr><th class="rank">#</th>'+cols.map(c=>'<th data-k="'+c.k+'" class="'+(c.n?'n':'')+'">'+c.label+(sk===c.k?(sd<0?' ↓':' ↑'):'')+'</th>').join('')+'</tr></thead><tbody>'+
    rs.map((r,i)=>'<tr><td class="rank">'+(i+1)+'</td>'+cols.map((c,ci)=>'<td class="'+(c.n?'n':'')+(ci===0&&opt.barKey?' bar':'')+'"'+(ci===0&&opt.barKey?' style="--w:'+Math.round((+r[opt.barKey]||0)/max*100)+'%"':'')+'>'+(c.f?c.f(r):esc(r[c.k]))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    el.querySelectorAll('th[data-k]').forEach(th=>th.onclick=()=>{const k=th.dataset.k;sd=sk===k?-sd:-1;sk=k;draw()})};draw()}
const link=(p,t)=>'<a href="https://bizhelp.kr'+esc(p)+'" target="_blank" rel="noopener"><span class="t">'+esc(t||p)+'</span><span class="p">'+esc(p)+'</span></a>';
const delta=(c,p,inv)=>{if(!p)return'<i class="muted">이전 없음</i>';const d=(c-p)/p*100;const good=inv?d<0:d>0;return'<i class="'+(good?'up':'down')+'">'+(d>0?'▲':'▼')+' '+Math.abs(d).toFixed(1)+'%</i>'};

async function loadRt(){try{const j=await get('/api/traffic/realtime');
  $('#rtUsers').innerHTML=fmt(j.activeUsers)+'<small>지금 보고 있는 사람 · 페이지뷰 '+fmt(j.views)+'</small>';
  $('#rtAt').textContent='지난 30분 · '+new Date(j.at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})+' 기준';
  const pm=[...j.perMinute].reverse();const mx=Math.max(...pm,1);$('#rtBars').innerHTML=pm.map(v=>'<i style="height:'+Math.max(3,v/mx*100)+'%" title="'+v+'명"></i>').join('');
  table($('#rtPages'),j.pages,[{k:'title',label:'페이지',f:r=>'<span class="t">'+esc(r.title)+'</span>'},{k:'users',label:'사람',n:1,f:r=>fmt(r.users)}],{barKey:'users'});
  table($('#rtSrc'),j.sources,[{k:'source',label:'출처'},{k:'users',label:'사람',n:1,f:r=>fmt(r.users)}],{barKey:'users'});
  $('#rtDev').innerHTML='<div class="chips">'+j.devices.map(d=>'<span class="chip">'+esc({desktop:'PC',mobile:'모바일',tablet:'태블릿'}[d.device]||d.device)+'<b>'+fmt(d.users)+'</b></span>').join('')+'</div><div class="chips" style="margin-top:10px">'+j.cities.map(d=>'<span class="chip">'+esc(d.city==='(not set)'?'알 수 없음':d.city)+'<b>'+fmt(d.users)+'</b></span>').join('')+'</div>';
  err('')}catch(e){if(e.message!=='login')err('실시간: '+e.message)}}

async function loadSum(){try{const j=await get('/api/traffic/summary?range='+range);const t=j.totals;
  $('#sumRange').textContent={today:'오늘 (어제와 비교)','7d':'지난 7일 (그 전 7일과 비교)','28d':'지난 28일 (그 전 28일과 비교)'}[range];
  const K=[['activeUsers','사용자',fmt],['sessions','세션',fmt],['screenPageViews','페이지뷰',fmt],['engagementRate','참여율',pct],['averageSessionDuration','평균 세션 시간',v=>sec(Math.round(v))]];
  $('#kpis').innerHTML=K.map(([k,l,f])=>'<div class="kpi"><span>'+l+'</span><b>'+f(t[k].cur)+'</b>'+delta(t[k].cur,t[k].prev)+'</div>').join('');
  const tr=j.trend;const W=600,H=110,mx=Math.max(...tr.map(r=>r.views),1);const pts=k=>tr.map((r,i)=>(tr.length<2?W/2:i/(tr.length-1)*W).toFixed(1)+','+(H-r[k]/mx*(H-10)+5).toFixed(1)).join(' ');
  $('#trend').innerHTML=tr.length?'<polyline points="'+pts('views')+'" fill="none" stroke="#c9d4ea" stroke-width="2.5" vector-effect="non-scaling-stroke"/><polyline points="'+pts('users')+'" fill="none" stroke="#0f1f3d" stroke-width="2.5" vector-effect="non-scaling-stroke"/>':'';
  const d=s=>s?s.slice(4,6)+'.'+s.slice(6):'';$('#trendCap').innerHTML=tr.length?'<span>'+d(tr[0].date)+'</span><span><b style="color:#0f1f3d">━</b> 사용자 <b style="color:#c9d4ea">━</b> 페이지뷰</span><span>'+d(tr[tr.length-1].date)+'</span>':'';
  table($('#pages'),j.pages,[{k:'title',label:'페이지',f:r=>link(r.path,r.title)},{k:'views',label:'조회',n:1,f:r=>fmt(r.views)},{k:'users',label:'사람',n:1,f:r=>fmt(r.users)},{k:'avgSec',label:'머문 시간',n:1,f:r=>sec(r.avgSec)}],{barKey:'views'});
  table($('#sources'),j.sources,[{k:'source',label:'소스 / 매체'},{k:'sessions',label:'세션',n:1,f:r=>fmt(r.sessions)},{k:'engagement',label:'참여율',n:1,f:r=>pct(r.engagement)}],{barKey:'sessions'});
  table($('#landing'),j.landing.slice(0,10),[{k:'path',label:'페이지',f:r=>link(r.path,'')},{k:'sessions',label:'세션',n:1,f:r=>fmt(r.sessions)}],{barKey:'sessions'});
  $('#events').innerHTML=j.events.map(e=>'<span class="chip">'+esc(e.name)+'<b>'+fmt(e.count)+'</b></span>').join('');
  }catch(e){if(e.message!=='login')err('요약: '+e.message)}}

let kw=null,kwTab='queries';
const KWCOLS={key:{k:'key',label:'검색어'},clicks:{k:'clicks',label:'클릭',n:1,f:r=>fmt(r.clicks)},imp:{k:'impressions',label:'노출',n:1,f:r=>fmt(r.impressions)},ctr:{k:'ctr',label:'CTR',n:1,f:r=>pct(r.ctr)},pos:{k:'position',label:'평균 순위',n:1,f:r=>r.position.toFixed(1)}};
function drawKw(){if(!kw)return;const C=KWCOLS;let cols=[C.key,C.clicks,C.imp,C.ctr,C.pos];
  if(kwTab==='up'||kwTab==='down')cols=[C.key,{k:'prevPos',label:'전 순위',n:1,f:r=>r.prevPos.toFixed(1)},C.pos,{k:'delta',label:'변화',n:1,f:r=>'<b class="'+(r.delta>0?'up':'down')+'">'+(r.delta>0?'▲':'▼')+' '+Math.abs(r.delta).toFixed(1)+'</b>'},C.imp];
  if(kwTab==='pages')cols=[{k:'key',label:'페이지',f:r=>link(r.key.replace(/^https?:\\/\\/[^/]+/,''),'')},C.clicks,C.imp,C.ctr,C.pos];
  table($('#kwTable'),kw[kwTab]||[],cols,{barKey:kwTab==='nearTop'||kwTab==='newQueries'?'impressions':'clicks'})}
async function loadKw(){try{kw=await get('/api/traffic/search?range='+(range==='today'?'7d':range));const t=kw.totals;
  const ctr=(o)=>o.impressions?o.clicks/o.impressions:0;
  $('#gscKpi').innerHTML=[['클릭',fmt(t.cur.clicks),delta(t.cur.clicks,t.prev.clicks)],['노출',fmt(t.cur.impressions),delta(t.cur.impressions,t.prev.impressions)],['CTR',pct(ctr(t.cur)),''],['검색어 수',fmt(kw.queries.length)+(kw.queries.length>=100?'+':''),'<i class="muted">'+kw.period.startDate+' ~ '+kw.period.endDate+'</i>']].map(([l,v,d])=>'<div class="kpi"><span>'+l+'</span><b>'+v+'</b>'+d+'</div>').join('');
  drawKw()}catch(e){if(e.message!=='login'){$('#kwTable').innerHTML='<div class="empty">'+esc(e.message)+'</div>'}}}
$('#kwTabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;kwTab=b.dataset.k;$('#kwTabs').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));drawKw()};
$('#range').onclick=e=>{const b=e.target.closest('button');if(!b)return;range=b.dataset.r;$('#range').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));loadSum();loadKw()};
loadRt();loadSum();loadKw();setInterval(()=>{if(!document.hidden)loadRt()},60000);
</script></body></html>`;
