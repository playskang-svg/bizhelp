// 정부 지원사업 공고 수집기: 기업마당(중기부)·K-Startup(창업진흥원)·보조금24(행정안전부) 공식 API → D1 grants 표
// 키(워커 secret): BIZINFO_KEY(기업마당 crtfcKey), GRANTS_DATA_KEY(공공데이터포털 serviceKey, 없으면 DATA_GO_KEY)
// 바뀐 행만 쓴다(hash 비교). 한 번에 쓰는 행 수를 제한해 D1·하위 요청 한도를 넘지 않게 한다.

import { site } from '../../site.config.mjs';

export const FIELDS = ['금융', '창업', '기술', '인력', '수출', '내수', '경영', '생활', '기타'];
export const REGIONS = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
const REGION_ALIAS = [
  [/서울/, '서울'], [/부산/, '부산'], [/대구/, '대구'], [/인천/, '인천'], [/광주/, '광주'], [/대전/, '대전'], [/울산/, '울산'], [/세종/, '세종'],
  [/경기/, '경기'], [/강원/, '강원'], [/충청북|충북/, '충북'], [/충청남|충남/, '충남'], [/전라북|전북/, '전북'], [/전라남|전남/, '전남'],
  [/경상북|경북/, '경북'], [/경상남|경남/, '경남'], [/제주/, '제주'],
];

export function kstNow(d = new Date()) {
  const k = new Date(d.getTime() + 9 * 3600e3);
  return k.toISOString().slice(0, 16).replace('T', ' ');
}
export const kstToday = () => kstNow().slice(0, 10);

const clean = (s) => String(s ?? '')
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const cut = (s, n) => { const t = clean(s); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const ymd = (s) => { const m = String(s || '').match(/(20\d{2})[.\-/년\s]*(\d{1,2})[.\-/월\s]*(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null; };
const ymd8 = (s) => { const m = String(s || '').match(/(20\d{2})(\d{2})(\d{2})/); return m ? `${m[1]}-${m[2]}-${m[3]}` : ymd(s); };
const url = (u) => { const v = String(u || '').trim(); if (!v) return ''; if (/^https?:\/\//i.test(v)) return v; if (/^www\./i.test(v)) return `https://${v}`; return ''; };
const regionOf = (...texts) => {
  const t = texts.filter(Boolean).join(' ');
  const hit = REGION_ALIAS.filter(([re]) => re.test(t)).map(([, r]) => r);
  const uniq = [...new Set(hit)];
  return uniq.length === 0 || uniq.length > 4 ? '전국' : uniq.join('·');
};
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
// "20261201 ~ 20261231" / "2026-12-01 ~ 2026-12-31" / "예산 소진 시까지" → {start,end}
function period(text) {
  const t = String(text || '');
  const ds = [...t.matchAll(/(20\d{2})[.\-/]?\s?(\d{1,2})[.\-/]?\s?(\d{1,2})/g)].map((m) => `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`);
  if (ds.length >= 2) return { start: ds[0], end: ds[ds.length - 1] };
  if (ds.length === 1) return /까지|마감|~\s*$/.test(t) || /^\s*~/.test(t) ? { start: null, end: ds[0] } : { start: ds[0], end: null };
  return { start: null, end: null };
}

// ---------- 기업마당 ----------
const BZ_FIELD = { 금융: '금융', 기술: '기술', 인력: '인력', 수출: '수출', 내수: '내수', 창업: '창업', 경영: '경영', 기타: '기타' };
export function fromBizinfo(it) {
  const p = period(it.reqstBeginEndDe);
  const tags = String(it.hashtags || it.hashTags || '').split(',').map((x) => x.trim()).filter(Boolean);
  return {
    id: `bz-${it.pblancId}`,
    source: 'bizinfo',
    title: clean(it.pblancNm),
    org: clean(it.jrsdInsttNm),
    exec_org: clean(it.excInsttNm),
    field: BZ_FIELD[clean(it.pldirSportRealmLclasCodeNm)] || '기타',
    region: regionOf(tags.join(' '), it.jrsdInsttNm, it.excInsttNm, it.pblancNm),
    target: cut(it.trgetNm, 300),
    summary: cut(it.bsnsSumryCn, 1800),
    how_to: cut(it.reqstMthPapersCn, 900),
    contact: cut(it.refrncNm, 300),
    period_text: cut(it.reqstBeginEndDe, 120),
    start_date: p.start,
    end_date: p.end,
    apply_url: url(it.rceptEngnHmpgUrl),
    source_url: url(it.pblancUrl) || `https://www.bizinfo.go.kr/web/lay1/bbs/S1T122C128/AS/74/view.do?pblancId=${it.pblancId}`,
    tags: tags.filter((x) => !/^20\d{2}$/.test(x)).slice(0, 10),
    posted_at: ymd(it.creatPnttm),
  };
}

// ---------- K-Startup ----------
const KS_FIELD = (c) => (/융자|보증|자금/.test(c) ? '금융' : /R&D|기술/.test(c) ? '기술' : /인력/.test(c) ? '인력' : /글로벌|해외/.test(c) ? '수출' : '창업');
export function fromKstartup(it) {
  const c = clean(it.supt_biz_clsfc);
  return {
    id: `ks-${it.pbanc_sn}`,
    source: 'kstartup',
    title: clean(it.biz_pbanc_nm || it.intg_pbanc_biz_nm),
    org: clean(it.pbanc_ntrp_nm || it.sprv_inst),
    exec_org: clean(it.biz_prch_dprt_nm || it.sprv_inst),
    field: KS_FIELD(c),
    region: regionOf(it.supt_regin),
    target: cut([it.aply_trgt, it.aply_trgt_ctnt, it.biz_enyy ? `업력 ${clean(it.biz_enyy)}` : '', it.biz_trgt_age ? `연령 ${clean(it.biz_trgt_age)}` : ''].filter(Boolean).join(' / '), 400),
    summary: cut(it.pbanc_ctnt, 1800),
    how_to: cut([it.aply_mthd_onli_rcpt_istc && `온라인: ${clean(it.aply_mthd_onli_rcpt_istc)}`, it.aply_mthd_vst_rcpt_istc && `방문: ${clean(it.aply_mthd_vst_rcpt_istc)}`, it.aply_mthd_eml_rcpt_istc && `이메일: ${clean(it.aply_mthd_eml_rcpt_istc)}`, it.aply_mthd_pssr_rcpt_istc && `우편: ${clean(it.aply_mthd_pssr_rcpt_istc)}`, it.aply_mthd_etc_istc].filter(Boolean).join('\n'), 900),
    contact: cut([it.biz_prch_dprt_nm, it.prch_cnpl_no].filter(Boolean).join(' '), 200),
    period_text: [it.pbanc_rcpt_bgng_dt, it.pbanc_rcpt_end_dt].filter(Boolean).join(' ~ '),
    start_date: ymd8(it.pbanc_rcpt_bgng_dt),
    end_date: ymd8(it.pbanc_rcpt_end_dt),
    apply_url: url(it.biz_aply_url || it.biz_gdnc_url),
    source_url: url(it.detl_pg_url) || `https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=${it.pbanc_sn}`,
    tags: [c, it.supt_regin && clean(it.supt_regin)].filter(Boolean),
    posted_at: ymd8(it.pbanc_rcpt_bgng_dt),
  };
}

// ---------- 보조금24 (사업자 대상만) ----------
const GV_FIELD = (f, t) => (/창업/.test(f + t) ? '창업' : /고용|일자리|인력/.test(f) ? '인력' : /금융|융자|대출|보증/.test(f + t) ? '금융' : /농림|어업|축산/.test(f) ? '경영' : '생활');
export function gov24IsBusiness(it) {
  const u = String(it['사용자구분'] || '');
  return /소상공인|법인|단체|기업/.test(u);
}
export function fromGov24(it) {
  const p = period(it['신청기한']);
  return {
    id: `gv-${it['서비스ID']}`,
    source: 'gov24',
    title: clean(it['서비스명']),
    org: clean(it['소관기관명']),
    exec_org: clean(it['접수기관'] || it['부서명']),
    field: GV_FIELD(String(it['서비스분야'] || ''), String(it['서비스명'] || '')),
    region: it['소관기관유형'] === '중앙행정기관' ? '전국' : regionOf(it['소관기관명']),
    target: cut([it['지원대상'], it['선정기준']].filter(Boolean).join('\n'), 600),
    summary: cut([it['서비스목적요약'], it['지원내용']].filter(Boolean).join('\n\n'), 1800),
    how_to: cut(it['신청방법'], 700),
    contact: cut(it['전화문의'], 200),
    period_text: cut(it['신청기한'], 120),
    start_date: p.start,
    end_date: p.end,
    apply_url: '',
    source_url: url(it['상세조회URL']) || `https://www.gov.kr/portal/rcvfvrSvc/dtlEx/${it['서비스ID']}`,
    tags: [clean(it['서비스분야']), clean(it['지원유형'])].filter(Boolean),
    posted_at: ymd(it['등록일시']),
  };
}

async function getJson(u, ms = 25000) {
  const r = await fetch(u, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/json', 'user-agent': 'bizhelp-grants/1.0 (+https://bizhelp.kr)' } });
  const t = await r.text();
  try { return JSON.parse(t); } catch { throw new Error(`${r.status} ${t.slice(0, 120)}`); }
}

export async function fetchBizinfo(env, count = 300) {
  if (!env.BIZINFO_KEY) return { items: [], note: 'BIZINFO_KEY 없음' };
  const j = await getJson(`https://www.bizinfo.go.kr/uss/rss/bizinfoApi.do?crtfcKey=${encodeURIComponent(env.BIZINFO_KEY)}&dataType=json&searchCnt=${count}`);
  if (j.reqErr) throw new Error(j.reqErr);
  const arr = j.jsonArray || j.items || [];
  const items = (Array.isArray(arr) ? arr : arr.item || []).filter((x) => x && x.pblancId).map(fromBizinfo);
  return { items, complete: !count };
}

const dataKey = (env) => env.GRANTS_DATA_KEY || env.DATA_GO_KEY;
export async function fetchKstartup(env, pages = 3) {
  const key = dataKey(env);
  if (!key) return { items: [], note: '공공데이터 키 없음' };
  const out = [];
  for (let page = 1; page <= pages; page++) {
    const j = await getJson(`https://apis.data.go.kr/B552735/kisedKstartupService02/getAnnouncementInformation02?serviceKey=${encodeURIComponent(key)}&page=${page}&perPage=100&returnType=json&cond%5Brcrt_prgs_yn%3A%3AEQ%5D=Y`);
    const data = j.data || j.response?.body?.items?.item || [];
    if (j.OpenAPI_ServiceResponse) throw new Error(j.OpenAPI_ServiceResponse.cmmMsgHeader?.returnAuthMsg || 'K-Startup 오류');
    out.push(...data.filter((x) => x && x.pbanc_sn).map(fromKstartup));
    if (data.length < 100) return { items: out, complete: true };
  }
  return { items: out, complete: false };
}

// 보조금24는 전체가 1만 건 안팎이라 한 번에 받지 않고 실행마다 몇 쪽씩 나눠 받는다
export async function fetchGov24(env, pages = 12, from = 1) {
  const key = dataKey(env);
  if (!key) return { items: [], note: '공공데이터 키 없음' };
  const out = [];
  for (let page = from; page < from + pages; page++) {
    const j = await getJson(`https://api.odcloud.kr/api/gov24/v3/serviceList?page=${page}&perPage=1000&serviceKey=${encodeURIComponent(key)}`, 30000);
    if (!Array.isArray(j.data)) throw new Error(j.msg || j.message || '보조금24 오류');
    out.push(...j.data.filter(gov24IsBusiness).map(fromGov24));
    if (j.data.length < 1000) return { items: out, last: true };
  }
  return { items: out, last: false };
}

export async function ensureTables(env) {
  await env.BIZDB.batch([
    env.BIZDB.prepare(`CREATE TABLE IF NOT EXISTS grants (id TEXT PRIMARY KEY, source TEXT NOT NULL, title TEXT NOT NULL, org TEXT, exec_org TEXT, field TEXT, region TEXT, target TEXT, summary TEXT, how_to TEXT, contact TEXT, period_text TEXT, start_date TEXT, end_date TEXT, apply_url TEXT, source_url TEXT, tags TEXT, hash TEXT, first_seen TEXT, updated_at TEXT, posted_at TEXT)`),
    env.BIZDB.prepare('CREATE INDEX IF NOT EXISTS idx_grants_end ON grants(end_date)'),
    env.BIZDB.prepare('CREATE INDEX IF NOT EXISTS idx_grants_seen ON grants(first_seen)'),
    env.BIZDB.prepare('CREATE INDEX IF NOT EXISTS idx_grants_src ON grants(source, field)'),
    env.BIZDB.prepare('CREATE TABLE IF NOT EXISTS grants_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, source TEXT, fetched INTEGER, written INTEGER, note TEXT)'),
  ]);
}

// 바뀐 행만 upsert. first_seen 은 처음 들어올 때만 채운다. 반환: 새로 들어온 id 목록
export async function saveItems(env, source, items, { maxWrite = 600, complete = false } = {}) {
  const now = kstNow();
  const today = now.slice(0, 10);
  const prev = new Map();
  const { results } = await env.BIZDB.prepare('SELECT id, hash, end_date FROM grants WHERE source = ?').bind(source).all();
  for (const r of results || []) prev.set(r.id, r);
  const seen = new Set(items.filter((x) => x.title).map((x) => x.id));
  const done = new Set();
  const stmts = [];
  const added = [];
  // 전체 목록에서 빠진 진행 중 공고 = 접수 종료(어제 날짜로 마감 처리). 받아 온 양이 너무 적으면(장애) 건너뛴다
  if (complete) {
    const open = [...prev.values()].filter((r) => !r.end_date || r.end_date >= today);
    const gone = open.filter((r) => !seen.has(r.id));
    if (seen.size >= open.length * 0.6) {
      const y = new Date(Date.parse(`${today}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);
      for (const r of gone.slice(0, 300)) stmts.push(env.BIZDB.prepare("UPDATE grants SET end_date = ?1, hash = 'gone', updated_at = ?2 WHERE id = ?3").bind(y, now, r.id));
    }
  }
  for (const it of items) {
    if (!it.title || done.has(it.id)) continue;
    done.add(it.id);
    const h = await sha(JSON.stringify([it.title, it.summary, it.target, it.how_to, it.start_date, it.end_date, it.period_text, it.apply_url, it.region, it.field]));
    if (prev.get(it.id)?.hash === h) continue;
    if (!prev.has(it.id)) added.push(it.id);
    stmts.push(env.BIZDB.prepare(`INSERT INTO grants (id, source, title, org, exec_org, field, region, target, summary, how_to, contact, period_text, start_date, end_date, apply_url, source_url, tags, hash, first_seen, updated_at, posted_at)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?19, ?20)
      ON CONFLICT(id) DO UPDATE SET title=excluded.title, org=excluded.org, exec_org=excluded.exec_org, field=excluded.field, region=excluded.region, target=excluded.target, summary=excluded.summary, how_to=excluded.how_to, contact=excluded.contact, period_text=excluded.period_text, start_date=excluded.start_date, end_date=excluded.end_date, apply_url=excluded.apply_url, source_url=excluded.source_url, tags=excluded.tags, hash=excluded.hash, updated_at=excluded.updated_at, posted_at=excluded.posted_at`)
      .bind(it.id, source, it.title, it.org, it.exec_org, it.field, it.region, it.target, it.summary, it.how_to, it.contact, it.period_text, it.start_date, it.end_date, it.apply_url, it.source_url, JSON.stringify(it.tags || []), h, now, it.posted_at));
    if (stmts.length >= maxWrite) break;
  }
  for (let i = 0; i < stmts.length; i += 80) await env.BIZDB.batch(stmts.slice(i, i + 80));
  return { written: stmts.length, added };
}

// 크론: 매시 기업마당·K-Startup, 하루 한 번(KST 03시대) 보조금24 전체. 새 공고는 IndexNow 로 바로 알린다.
export async function grantsCron(env, { full = false } = {}) {
  if (!env.BIZDB) return { ok: false, error: 'no db' };
  await ensureTables(env);
  const hour = Number(kstNow().slice(11, 13));
  const { results: cnt } = await env.BIZDB.prepare("SELECT source, COUNT(*) n FROM grants GROUP BY source").all();
  const have = Object.fromEntries((cnt || []).map((r) => [r.source, r.n]));
  // 기업마당은 전체(약 1,100건, 2초)를 매번 받아 바뀐 것만 쓴다. K-Startup은 모집 중 전체
  const jobs = [
    ['bizinfo', () => fetchBizinfo(env, 0)],
    ['kstartup', () => fetchKstartup(env, 10)],
  ];
  // 보조금24: KST 01~06시, 실행마다 2쪽(2,000건)씩. 처음 채울 때는 시각과 관계없이 진행
  const gvStep = full ? 12 : 2;
  if (full || (hour >= 1 && hour <= 6) || (have.gov24 || 0) < 300) {
    const from = full ? 1 : ((((have.gov24 || 0) < 300 ? Math.floor(Date.now() / 3600e3) : hour - 1) % 6) * gvStep) + 1;
    jobs.push(['gov24', () => fetchGov24(env, gvStep, from)]);
  }
  const report = [];
  const newIds = [];
  for (const [source, fn] of jobs) {
    let fetched = 0; let written = 0; let note = '';
    try {
      const r = await fn();
      fetched = r.items.length; note = r.note || '';
      if (r.items.length) { const s = await saveItems(env, source, r.items, { complete: !!r.complete }); written = s.written; newIds.push(...s.added); }
    } catch (e) { note = String(e && e.message || e).replace(/(crtfcKey|serviceKey)=[^&\s]+/g, '$1=***').slice(0, 200); }
    report.push({ source, fetched, written, note });
    try { await env.BIZDB.prepare('INSERT INTO grants_runs (at, source, fetched, written, note) VALUES (?1, ?2, ?3, ?4, ?5)').bind(kstNow(), source, fetched, written, note).run(); } catch { /* 무시 */ }
  }
  const inKey = env.INDEXNOW_KEY || site.indexNowKey;
  if (newIds.length && inKey) {
    try {
      const urls = ['https://bizhelp.kr/support/grants/', ...newIds.slice(0, 200).map((id) => `https://bizhelp.kr/support/grants/${id}/`)];
      await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: 'bizhelp.kr', key: inKey, keyLocation: `https://bizhelp.kr/${inKey}.txt`, urlList: urls }) });
    } catch { /* 무시 */ }
  }
  return { ok: true, report, added: newIds.length };
}
