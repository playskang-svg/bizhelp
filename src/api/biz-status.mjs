// POST /api/biz/status  { "b_no": ["1234567890", ...] }  (최대 100개) — 원래 money.pinda.kr 조회 기능을 bizhelp.kr로 옮긴 것
// GET  /api/biz/status?b_no=1234567890,2208162517
// 국세청_사업자등록정보 진위확인 및 상태조회 서비스 (data.go.kr / odcloud)
import { json, error, fetchJson, isValidBizNo, onlyDigits } from './util.mjs';

const NTS_URL = 'https://api.odcloud.kr/api/nts-businessman/v1/status';

export async function bizStatus({ request, env }) {
  let list = [];
  if (request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    list = Array.isArray(body.b_no) ? body.b_no : [];
  } else if (request.method === 'GET') {
    list = (new URL(request.url).searchParams.get('b_no') || '').split(',');
  } else {
    return error('허용되지 않는 메서드', 405);
  }

  const nums = [...new Set(list.map(onlyDigits).filter(Boolean))];
  if (!nums.length) return error('사업자등록번호를 입력하세요');
  if (nums.length > 100) return error('한 번에 최대 100개까지 조회됩니다');

  const invalid = nums.filter((n) => !isValidBizNo(n));
  const valid = nums.filter((n) => isValidBizNo(n));

  let data = [];
  let demo = false;
  if (valid.length) {
    // 운영에서 가짜 상태를 보여 주지 않도록, 키가 없으면 샘플 대신 '준비 중'을 돌려준다. (?demo=1 로만 샘플 확인)
    if (!env.DATA_GO_KEY && !new URL(request.url).searchParams.has('demo')) {
      return error('사업자 조회 연결을 준비하고 있습니다. 잠시 후 다시 이용해 주세요.', 503);
    } else if (!env.DATA_GO_KEY) {
      demo = true;
      data = valid.map(demoRow);
    } else {
      try {
        const url = `${NTS_URL}?serviceKey=${encodeURIComponent(env.DATA_GO_KEY)}&returnType=JSON`;
        const r = await fetchJson(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ b_no: valid }),
        });
        data = (r.data || []).map(normalize);
      } catch (e) {
        return error(`국세청 조회 실패: ${e.message}`, 502);
      }
    }
  }

  return json({
    ok: true,
    demo,
    results: [
      ...data,
      ...invalid.map((b_no) => ({ b_no, valid: false, status: '번호 오류', statusCode: 'invalid', message: '체크섬이 맞지 않는 번호입니다' })),
    ],
  });
}

function normalize(d) {
  const registered = !!d.b_stt_cd;
  return {
    b_no: d.b_no,
    valid: true,
    registered,
    status: registered ? d.b_stt : '미등록',
    statusCode: { '01': 'active', '02': 'suspended', '03': 'closed' }[d.b_stt_cd] || 'unregistered',
    taxType: registered ? d.tax_type : d.tax_type, // 미등록 시 국세청 안내문구가 들어옴
    taxTypeCode: d.tax_type_cd || '',
    closedAt: d.end_dt || '',
    taxTypeChangedAt: d.tax_type_change_dt || '',
    invoiceAppliedAt: d.invoice_apply_dt || '',
    unitTax: d.utcc_yn === 'Y',
    kind: bizKind(d.b_no),
  };
}

/** 사업자번호 가운데 2자리로 개인/법인 구분 (국세청 부여 규칙) */
export function bizKind(no) {
  const m = Number(String(no).slice(3, 5));
  if (m >= 1 && m <= 79) return '개인 과세사업자';
  if (m >= 90 && m <= 99) return '개인 면세사업자';
  if (m === 80) return '비영리 개인/단체';
  if (m === 89) return '법인 아닌 종교단체';
  if ([81, 86, 87, 88].includes(m)) return '영리법인 본점';
  if (m === 85) return '영리법인 지점';
  if (m === 82) return '비영리법인';
  if (m === 83) return '국가·지자체';
  if (m === 84) return '외국법인';
  return '기타';
}

function demoRow(b_no) {
  // 샘플 모드: 실제 상태를 추측하지 않도록 모두 '계속사업자'로 표시 (화면에 '샘플 데이터' 배지 노출)
  const seed = Number(b_no.slice(-2)) % 10;
  const code = '01';
  return normalize({
    b_no,
    b_stt: { '01': '계속사업자', '02': '휴업자', '03': '폐업자' }[code],
    b_stt_cd: code,
    tax_type: seed % 2 ? '부가가치세 일반과세자' : '부가가치세 간이과세자',
    tax_type_cd: seed % 2 ? '01' : '02',
    end_dt: code === '03' ? '20250630' : '',
    utcc_yn: 'N',
  });
}
