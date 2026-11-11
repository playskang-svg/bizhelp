// GET /api/biz/corp?b_no=1234567890[&name=상호] — 금융위원회 기업기본정보 (data.go.kr 15043184, 법인 약 29만 곳)
// 대표자·설립일·주소·업종·종업원 수·주요 사업·홈페이지·중소기업 여부.
// 이 API는 사업자번호로 찾을 수 없고 법인명·법인등록번호로만 찾는다 → 상호(입력값, 통신판매·고용산재 자료의 상호)로 찾은 뒤
// 응답의 사업자번호(bzno)가 같은 법인만 채택한다(동명 법인 섞임 방지). 법인(가운데 두 자리 81~88)만 조회한다.
import { json, error, fetchJson, cached, onlyDigits } from './util.mjs';

const API = 'https://apis.data.go.kr/1160100/service/GetCorpBasicInfoService_V2/getCorpOutline_V2';
const SUFFIX = /주식회사|유한회사|유한책임회사|합자회사|합명회사|\(주\)|\(유\)|㈜/g;
export const isCorpBno = (bno) => { const m = Number(String(bno).slice(3, 5)); return m >= 81 && m <= 88; };
const toArray = (x) => (Array.isArray(x) ? x : x ? [x] : []);

/** 상호 표기 후보: 그대로, 회사 종류를 뗀 것, 앞·뒤에 '주식회사'를 붙인 것 */
export function nameVariants(names) {
  const out = [];
  for (const n of names) {
    const raw = String(n || '').trim();
    if (!raw) continue;
    const core = raw.replace(SUFFIX, '').replace(/\s+/g, ' ').trim();
    out.push(raw, core);
    if (core && /주식회사|\(주\)|㈜/.test(raw)) out.push(`주식회사 ${core}`, `${core} 주식회사`, `(주)${core}`);
  }
  return [...new Set(out.filter((s) => [...s].length >= 2))].slice(0, 6);
}

/** 응답 항목들 중 사업자번호가 같은 최신 1건 → 화면용 */
export function pickCorp(items, bno) {
  const hit = toArray(items).filter((it) => onlyDigits(it.bzno) === bno)
    .sort((a, b) => String(b.basDt || b.lastOpegDt || '').localeCompare(String(a.basDt || a.lastOpegDt || '')))[0];
  if (!hit) return null;
  const s = (v) => String(v ?? '').trim();
  const emp = Number(hit.enpEmpeCnt);
  return {
    name: s(hit.corpNm),
    nameEn: s(hit.corpEnsnNm),
    ceo: s(hit.enpRprFnm),
    crno: s(hit.crno),
    kind: s(hit.corpDcdNm),
    address: [s(hit.enpBsadr), s(hit.enpDtadr).replace(/^,\s*/, '')].filter(Boolean).join(' '),
    zip: s(hit.enpOzpno),
    industry: s(hit.sicNm),
    mainBiz: s(hit.enpMainBizNm),
    established: s(hit.enpEstbDt),
    fiscalMonth: s(hit.enpStacMm),
    employees: Number.isFinite(emp) && emp > 0 ? emp : null,
    homepage: /^https?:\/\//i.test(s(hit.enpHmpgUrl)) ? s(hit.enpHmpgUrl) : s(hit.enpHmpgUrl) ? `http://${s(hit.enpHmpgUrl)}` : '',
    sme: s(hit.smenpYn) === 'Y' ? true : s(hit.smenpYn) === 'N' ? false : null,
    market: s(hit.corpRegMrktDcdNm),
    asOf: s(hit.basDt || hit.lastOpegDt),
  };
}

export async function bizCorp({ request, env }) {
  const url = new URL(request.url);
  const bno = onlyDigits(url.searchParams.get('b_no'));
  if (bno.length !== 10) return error('사업자등록번호 10자리를 입력하세요');
  if (!isCorpBno(bno)) return json({ ok: true, found: false, reason: 'not-corp' }, { maxAge: 86400 });
  if (!env.DATA_GO_KEY) return error('법인 정보 연결을 준비하고 있습니다.', 503);

  return cached(request, 60 * 60 * 24 * 3, async () => {
    const typed = (url.searchParams.get('name') || '').trim().slice(0, 40);
    const names = [typed];
    if (env.BIZDB) {
      const [a, b] = await Promise.all([
        env.BIZDB.prepare('SELECT name FROM biz WHERE bno = ?').bind(bno).first().catch(() => null),
        env.BIZDB.prepare('SELECT name FROM ins WHERE bno = ?').bind(bno).first().catch(() => null),
      ]);
      names.push(a?.name, b?.name);
    }
    const variants = nameVariants(names);
    if (!variants.length) return json({ ok: true, found: false, reason: 'no-name' }, { maxAge: 3600 });

    const key = encodeURIComponent(env.DATA_GO_KEY);
    let failed = 0;
    for (const v of variants) {
      try {
        const r = await fetchJson(`${API}?serviceKey=${key}&pageNo=1&numOfRows=100&resultType=json&corpNm=${encodeURIComponent(v)}`, {}, 15000);
        const corp = pickCorp(r?.response?.body?.items?.item, bno);
        if (corp) return json({ ok: true, found: true, corp }, { maxAge: 3600 });
      } catch (e) {
        failed++;
        console.error('fsc corp failed', String(e.message).replace(/serviceKey=[^&\s]+/g, 'serviceKey=***').slice(0, 160));
      }
    }
    if (failed === variants.length) return error('금융위원회 서버가 응답하지 않아 법인 정보를 불러오지 못했습니다.', 502);
    return json({ ok: true, found: false, reason: 'not-found', tried: variants.length }, { maxAge: 3600 });
  });
}
