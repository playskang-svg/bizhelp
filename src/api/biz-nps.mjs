// GET /api/biz/nps?b_no=1234567890[&name=상호]
// 국민연금공단_국민연금 가입 사업장 내역 (data.go.kr B552015)
// → 가입자 수, 당월 고지금액으로 "평균 월급 추정치" 계산
// ※ 국민연금은 사업자번호 앞 6자리만 공개하므로 같은 앞자리 사업장이 여러 개 나올 수 있음 → 상호(name)로 좁힘
import { json, error, fetchJson, cached, onlyDigits } from './util.mjs';

const BASES = [
  'https://apis.data.go.kr/B552015/NpsBplcInfoInqireServiceV2',
];
const PENSION_RATE = 0.095; // 연금보험료율: 2026년 9.5% (2025년까지 9%, 이후 매년 0.5%p 인상 → 해마다 조정)

export async function bizNps({ request, env }) {
  const url = new URL(request.url);
  const bno = onlyDigits(url.searchParams.get('b_no'));
  const name = (url.searchParams.get('name') || '').trim();
  if (bno.length !== 10) return error('사업자등록번호 10자리를 입력하세요');

  if (!env.DATA_GO_KEY) {
    if (!url.searchParams.has('demo')) return error('직원 수 조회 연결을 준비하고 있습니다.', 503);
    return json({ ok: true, demo: true, workplaces: [demoWorkplace(bno, name)] });
  }

  return cached(request, 60 * 60 * 24, async () => {
    const key = encodeURIComponent(env.DATA_GO_KEY);
    const errs = [];
    for (const base of BASES) {
      const sfx = base.endsWith('V2') ? 'V2' : '';
      try {
        const q = `serviceKey=${key}&bzowr_rgst_no=${bno.slice(0, 6)}&numOfRows=50&pageNo=1&_type=json`
          + (name ? `&wkpl_nm=${encodeURIComponent(name)}` : '');
        // 공공데이터 게이트웨이가 가끔 SERVICETIMEOUT(05)을 내므로 한 번 더 시도한다
        let r;
        for (let attempt = 0; ; attempt++) {
          try { r = await fetchJson(`${base}/getBassInfoSearch${sfx}?${q}`, {}, 20000); break; } catch (e) { if (attempt >= 1) throw e; }
        }
        const items = toArray(r?.response?.body?.items?.item);
        // 가장 최근 자료월만 사용
        const latest = items.reduce((m, it) => (String(it.dataCrtYm) > m ? String(it.dataCrtYm) : m), '');
        const picks = items.filter((it) => String(it.dataCrtYm) === latest).slice(0, 10);

        const workplaces = await Promise.all(picks.map(async (it) => {
          let d = {};
          try {
            const dr = await fetchJson(`${base}/getDetailInfoSearch${sfx}?serviceKey=${key}&seq=${it.seq}&_type=json`, {}, 25000);
            d = toArray(dr?.response?.body?.items?.item)[0] || {};
          } catch { /* 상세 실패 시 기본정보만 */ }
          const members = Number(d.jnngpCnt) || 0;
          const notice = Number(d.crrmmNtcAmt) || 0;
          return {
            name: it.wkplNm,
            address: it.wkplRoadNmDtlAddr || '',
            dataMonth: it.dataCrtYm,
            joined: it.wkplJnngStcd === '1' || it.wkplJnngStcd === 1,
            industry: d.vldtVlKrnNm || '',
            industryCode: d.wkplIntpCd || '',
            appliedAt: d.adptDt || '',
            members,
            monthlyNotice: notice,
            avgMonthlyWage: members ? Math.round(notice / members / PENSION_RATE) : null,
          };
        }));
        return json({ ok: true, demo: false, workplaces }, { maxAge: 3600 });
      } catch (e) {
        errs.push(`${base.split("/").pop()}: ${String(e.message).replace(/\s+/g, " ").slice(0, 160)}`);
      }
    }
    // 서버 응답 원문은 화면에 내보내지 않고 Worker 로그에만 남긴다
    console.error('nps failed', errs.join(' / '));
    return error('국민연금 서버가 지금 응답하지 않아 직원 수를 불러오지 못했습니다. 잠시 후 다시 조회해 주세요.', 502);
  });
}

const toArray = (x) => (Array.isArray(x) ? x : x ? [x] : []);

function demoWorkplace(bno, name) {
  const members = 5 + (Number(bno.slice(-3)) % 80);
  const avg = 2_800_000 + (Number(bno.slice(-2)) % 30) * 50_000;
  return {
    name: name || '(샘플) 사업장',
    address: '충청남도 아산시 배방읍 (샘플)',
    dataMonth: '202609',
    joined: true,
    industry: '응용 소프트웨어 개발 및 공급업',
    industryCode: '582002',
    appliedAt: '20190301',
    members,
    monthlyNotice: Math.round(members * avg * PENSION_RATE),
    avgMonthlyWage: avg,
  };
}
