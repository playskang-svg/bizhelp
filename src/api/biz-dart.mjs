// GET /api/biz/dart?b_no=1234567890 — 금융감독원 DART 공시 기반 경영지표(매출·영업이익·순이익·자산·부채·자본, 최근 3개 사업연도)
// 외부감사 대상 법인만 나온다. 사업자번호→법인코드는 D1 `dart`(DART 법인 목록)를 상호로 찾은 뒤,
// DART 회사정보의 사업자번호(bizr_no)가 같은 법인만 채택해 동명이인이 섞이지 않게 한다.
import { json, error, cached, onlyDigits } from './util.mjs';

const API = 'https://opendart.fss.or.kr/api';
const normName = (s) => String(s || '').replace(/주식회사|유한회사|유한책임회사|합자회사|합명회사|\(주\)|\(유\)|㈜|\s+/g, '').toLowerCase();
const KEYS = [['매출액', ['매출액', '수익(매출액)', '영업수익']], ['영업이익', ['영업이익']], ['당기순이익', ['당기순이익', '당기순이익(손실)']], ['자산총계', ['자산총계']], ['부채총계', ['부채총계']], ['자본총계', ['자본총계']]];
// DART 호출. 리디렉션은 따라가지 않고 어디로 보내는지만 알려 준다(해외 IP 차단 여부 확인용). 키는 오류 문구에 절대 넣지 않는다.
async function dartJson(url, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; bizhelp)' } });
    if (res.status >= 300 && res.status < 400) throw new Error('리디렉션 ' + res.status + ' → ' + String(res.headers.get('location') || '').split('?')[0].slice(0, 80));
    const text = await res.text();
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return JSON.parse(text);
  } finally { clearTimeout(t); }
}
const num = (s) => { const n = Number(String(s || '').replace(/[,\s]/g, '')); return Number.isFinite(n) && String(s || '').trim() !== '' ? n : null; };

export async function bizDart({ request, env }) {
  const bno = onlyDigits(new URL(request.url).searchParams.get('b_no'));
  if (bno.length !== 10) return error('사업자등록번호 10자리를 입력하세요');
  if (!env.DART_API_KEY || !env.BIZDB) return error('경영지표 연결을 준비하고 있습니다.', 503);

  return cached(request, 60 * 60 * 24, async () => {
    const key = encodeURIComponent(env.DART_API_KEY);
    const row = await env.BIZDB.prepare('SELECT name, corp FROM biz WHERE bno = ?').bind(bno).first();
    const typed = (new URL(request.url).searchParams.get('name') || '').trim().slice(0, 40); // 상호를 직접 입력한 경우
    if (row && !row.corp) return json({ ok: true, found: false, reason: 'not-corp' }, { maxAge: 3600 });
    // 입력한 상호가 먼저, DB 상호가 다음 (DART 에는 영문 등 다른 표기로 올라 있는 법인이 있다)
    const names = [...new Set([typed, row?.name].filter(Boolean).map(normName))];
    if (!names.length) return json({ ok: true, found: false, reason: 'no-name' }, { maxAge: 3600 });

    const results = [];
    for (const nn of names) {
      let { results: r } = await env.BIZDB.prepare('SELECT corp_code, name FROM dart WHERE nname = ? ORDER BY listed DESC LIMIT 5').bind(nn).all();
      // 정확히 같은 표기가 없으면 앞부분이 같은 법인 몇 곳을 후보로 (사업자번호가 같아야 채택하므로 안전)
      if (!r.length && [...nn].length >= 2) ({ results: r } = await env.BIZDB.prepare('SELECT corp_code, name FROM dart WHERE nname >= ?1 AND nname < ?1 || char(1114111) ORDER BY listed DESC LIMIT 5').bind(nn).all());
      for (const c of r) if (!results.some((x) => x.corp_code === c.corp_code)) results.push(c);
    }
    let corp = null, problem = '';
    for (const c of results) {
      const co = await dartJson(`${API}/company.json?crtfc_key=${key}&corp_code=${c.corp_code}`).catch((e) => { problem = String(e.message).slice(0, 80); return null; });
      if (co && co.status !== '000') problem = `DART ${co.status} ${co.message || ''}`.slice(0, 80);
      if (co && co.status === '000' && onlyDigits(co.bizr_no) === bno) { corp = { code: c.corp_code, ...co }; break; }
    }
    // DART 통신 자체가 실패했으면 '공시 대상 아님'으로 오해하지 않도록 오류로 돌려준다 (캐시 안 함)
    if (!corp && problem) return error(`DART 조회 실패: ${problem}`, 502);
    if (!corp) return json({ ok: true, found: false, reason: 'not-disclosed' }, { maxAge: 3600 });

    const thisYear = new Date().getFullYear();
    let fin = null;
    for (const year of [thisYear - 1, thisYear - 2]) {
      const r = await dartJson(`${API}/fnlttSinglAcnt.json?crtfc_key=${key}&corp_code=${corp.code}&bsns_year=${year}&reprt_code=11011`).catch(() => null);
      if (r && r.status === '000' && r.list?.length) { fin = { year, list: r.list }; break; }
    }
    const base = { name: corp.corp_name, ceo: corp.ceo_nm, established: corp.est_dt, market: { Y: '유가증권', K: '코스닥', N: '코넥스', E: '기타' }[corp.corp_cls] || '', corpCode: corp.code };
    if (!fin) return json({ ok: true, found: true, corp: base, finance: null }, { maxAge: 3600 });

    const use = fin.list.some((x) => x.fs_div === 'CFS') ? 'CFS' : 'OFS';
    const rows = fin.list.filter((x) => x.fs_div === use);
    const items = KEYS.map(([label, names]) => {
      const x = names.map((n) => rows.find((r) => r.account_nm === n)).find(Boolean);
      return x ? { label, values: [num(x.bfefrmtrm_amount), num(x.frmtrm_amount), num(x.thstrm_amount)] } : null;
    }).filter(Boolean);
    return json({ ok: true, found: true, corp: base, finance: { year: fin.year, basis: use === 'CFS' ? '연결' : '별도', unit: '원', items } }, { maxAge: 3600 });
  });
}
