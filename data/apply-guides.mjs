// 지원사업별 '신청 방법·준비 서류' 가이드 글(2026-12-11).
// 내용은 data/apply-guides-data.mjs: 2026년 공고문·기관 누리집·법령을 직접 확인해 모은 것(출처 URL 포함).
// 원문에서 확인하지 못한 항목(unverified)은 본문에 넣지 않는다.
import DATA from './apply-guides-data.mjs';
import { APPLY_PROGRAMS, APPLY_DOCS, APPLY_HUB, formUrl, FORM_TITLES } from './apply-guides-meta.mjs';

const CHECKED = DATA.checked;
const DATE = '2026-12-11';
const P = new Map(DATA.programs.map((p) => [p.key, p]));
const D = new Map(DATA.docs.map((d) => [d.key, d]));

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// 받침 있으면 a, 없으면 b (괄호 안은 건너뛴다)
const josa = (w, a, b) => {
  const t = String(w).replace(/\([^)]*\)/g, '').trim();
  const c = t.charCodeAt(t.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return b;
  return (c - 0xac00) % 28 ? a : b;
};
// 문장 나누기: 한글·괄호·% 뒤의 '. ' 에서만 끊는다(2026.1.22. 같은 날짜는 그대로)
const sentences = (s) => String(s || '').split(/(?<=[가-힣)%])\.\s+/).map((x) => x.trim().replace(/\.$/, '')).filter(Boolean);
const dot = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);
const ul = (items) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
const ol = (items) => `<ol>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
const paraList = (s) => { const l = sentences(s); return l.length > 2 ? ul(l) : `<p>${esc(l.map(dot).join(' '))}</p>`; };
const firstSentences = (s, n) => sentences(s).slice(0, n).map(dot).join(' ');
const shortName = (s) => String(s).replace(/<[^>]*>/g, '').replace(/^\s*(\([^)]*\)|\[[^\]]*\])\s*/g, '').replace(/^\s*(\([^)]*\)|\[[^\]]*\])\s*/g, '').replace(/\([^)]*\)/g, '').replace(/\s*[:：.].*$/, '').replace(/\s+/g, ' ').replace(/,\s*필수$/, '').trim();
const srcItems = (list) => (list || []).filter((s) => s.url).map((s) => `${ext(s.url, s.title)}${s.date ? ` (${esc(s.date)})` : ''}`);
const formBox = (slugs, lead) => slugs?.length
  ? `<p>${lead}</p><ul>${slugs.map((s) => `<li><a href="${formUrl(s)}" target="_blank" rel="noopener">${esc(FORM_TITLES[s] || s)}</a> (프리라이프폼, 한글·워드·엑셀 무료)</li>`).join('')}</ul>`
  : '';
const DISCLAIMER = `이 글은 ${CHECKED}에 공고문·기관 누리집·법령 원문을 확인해 정리한 일반 정보이며 법률·세무 자문이 아닙니다. 지원 금액, 자격, 일정, 제출서류는 해마다 공고에서 바뀌고 같은 해에도 수정공고가 나올 수 있으니 신청 전 반드시 해당 공고문과 담당 기관에서 최신 기준을 확인하세요. 비즈헬프는 지원사업의 접수·선정에 관여하지 않으며 신청을 대행하지 않습니다.`;

// 지원사업 서류 목록 안에서 이 서류를 요구하는 사업 찾기
const progText = (p) => [...(p.docs?.apply || []), ...(p.docs?.later || [])].join(' / ');
const programsNeeding = (re) => APPLY_PROGRAMS.filter((m) => P.has(m.key) && re.test(progText(P.get(m.key))));


// 분량이 짧은 글에 붙이는 보강 섹션(일반적으로 확립된 내용과 비즈헬프 관련 글 연결만 쓴다)
const HIRE_PREP = { heading: '채용 전후에 사업주가 같이 챙길 것', bodyHtml:
  '<p>고용 관련 장려금은 \'근로자를 제대로 고용했다\'는 사실을 서류로 증명해야 받을 수 있습니다. 그래서 장려금 신청서보다 먼저 근로계약서, 임금대장, 4대보험 신고가 빠짐없이 되어 있는지가 중요합니다.</p>'
  + '<ul><li>근로계약서는 임금·근로시간·휴일·업무 내용을 적어 서면으로 작성하고 근로자에게 한 부를 줍니다. 장려금 심사에서 근로계약서를 요구하는 경우가 많습니다.</li>'
  + '<li>입사한 근로자의 4대보험 취득신고는 입사일이 속한 달의 다음 달 15일까지 합니다. 고용보험 가입이 늦거나 빠지면 장려금 대상에서 빠질 수 있습니다.</li>'
  + '<li>임금은 계좌이체로 지급하고 임금대장을 매달 남겨 두세요. 현금 지급은 지급 사실을 증명하기 어렵습니다.</li>'
  + '<li>지원 기간 중 다른 근로자를 경영상 이유로 내보내면 여러 고용장려금에서 지원 제외나 환수 사유가 됩니다.</li></ul>'
  + '<p>채용부터 퇴사까지 신고 일정은 <a href="/insurance/employer-hiring-to-resignation-checklist/">직원 채용부터 퇴사까지 사업주 체크리스트</a>에, 주휴수당 계산은 <a href="/tools/weekly-holiday-pay/">주휴수당 계산기</a>에 정리해 두었습니다.</p>' };
const DOC_PREP = (name) => ({ heading: '발급 전에 준비할 것', bodyHtml:
  '<p>' + esc(name) + '처럼 공공기관이 발급하는 증명서는 대부분 온라인에서 본인 인증 뒤 바로 출력할 수 있지만, 몇 가지를 미리 챙기면 다시 떼는 일을 줄일 수 있습니다.</p>'
  + '<ul><li>로그인 수단: 공동인증서(구 공인인증서)나 금융인증서, 간편인증. 법인은 법인 명의 인증서가 필요한 경우가 많습니다.</li>'
  + '<li>제출처의 발급일 기준: \'공고일 이후 발급분\', \'신청일 1개월 이내\'처럼 정해 두는 경우가 많아 너무 일찍 떼면 다시 떼야 합니다.</li>'
  + '<li>주민등록번호 공개 여부: 발급 화면에서 뒷자리 공개 여부를 고르는 서류가 있습니다. 공고에서 가림을 요구하면 비공개로 떼고, 파일을 올릴 때도 가림 처리를 확인하세요.</li>'
  + '<li>파일 저장: 출력 화면에서 PDF로 저장해 두면 여러 사업에 다시 쓸 수 있습니다. 다만 유효기간이 있는 서류는 날짜를 꼭 확인하세요.</li>'
  + '<li>체납·미납 정리: 납부해야 할 세금이나 보험료가 남아 있으면 발급이 막히거나 \'체납 있음\'으로 나옵니다. 납부 뒤 전산 반영까지 시간이 걸릴 수 있습니다.</li></ul>' });
const SIMILAR = {
  'local-tax-payment-certificate-issue': ['비슷한 이름의 서류와 차이', '<p>지방세 관련 증명서는 이름이 비슷해 잘못 떼는 경우가 많습니다. 지원사업에서 요구하는 것은 대부분 \'체납이 없다\'는 사실을 증명하는 납세증명서입니다.</p><table><tr><th>서류</th><th>증명하는 내용</th></tr><tr><td>지방세 납세증명서</td><td>발급일 현재 체납한 지방세가 없다는 사실(완납 증명)</td></tr><tr><td>세목별 과세증명서</td><td>재산세·자동차세 등 세목별로 부과된 내역</td></tr><tr><td>지방세 납부확인서</td><td>특정 지방세를 냈다는 납부 사실</td></tr><tr><td>국세 납세증명서</td><td>국세(소득세·부가세 등) 체납이 없다는 사실. 지방세와 별도로 발급</td></tr></table><p>공고문에 \'국세·지방세 완납증명서\'라고 적혀 있으면 국세 납세증명서와 지방세 납세증명서를 각각 내야 합니다. 국세 쪽은 <a href="/support/national-tax-payment-certificate-issue/">국세 납세증명서 발급방법</a>을 보세요.</p>'],
  'national-tax-payment-certificate-issue': ['비슷한 이름의 서류와 차이', '<p>홈택스 민원증명에는 세금 관련 증명이 여러 개 있습니다. 지원사업·정책자금에서 요구하는 \'국세 완납증명\'은 납세증명서입니다.</p><table><tr><th>서류</th><th>증명하는 내용</th></tr><tr><td>납세증명서(국세완납증명)</td><td>발급일 현재 체납한 국세가 없다는 사실</td></tr><tr><td>납부내역증명(납세사실증명)</td><td>일정 기간 동안 낸 국세의 납부 내역</td></tr><tr><td>소득금액증명</td><td>신고된 소득 금액(대출·소득 확인용)</td></tr><tr><td>부가가치세 과세표준증명</td><td>부가세 신고 기준 매출(과세표준). 매출 증빙용</td></tr></table><p>지방세 체납 여부는 별도 서류인 <a href="/support/local-tax-payment-certificate-issue/">지방세 납세증명서</a>로 증명합니다.</p>'],
  'social-insurance-full-payment-certificate': ['비슷한 이름의 서류와 차이', '<p>4대보험 관련 서류는 \'보험료를 다 냈는지\', \'누가 가입돼 있는지\', \'개인이 언제 가입했는지\'를 각각 다른 서류로 증명합니다. 공고문이 무엇을 확인하려는지 보고 골라야 합니다.</p><table><tr><th>서류</th><th>증명하는 내용</th><th>주로 쓰는 곳</th></tr><tr><td>4대 사회보험료 완납증명서</td><td>보험료 체납이 없다는 사실</td><td>지원사업 협약, 입찰, 대금 수령</td></tr><tr><td>사업장 가입자 명부</td><td>사업장에 가입된 근로자 목록</td><td>상시근로자 수 확인</td></tr><tr><td>건강보험 자격득실확인서</td><td>개인의 직장·지역 가입 이력</td><td>상시근로자 없음 증빙, 경력 확인</td></tr><tr><td>월별 보험료 부과내역</td><td>달마다 부과된 보험료와 가입자</td><td>상시근로자 수 산정</td></tr></table><p>희망리턴패키지처럼 상시근로자 수를 볼 때 \'사업장 보험료 납부확인서\'를 인정하지 않는 공고도 있으니 공고문의 서류 이름을 그대로 따르세요.</p><p>보험료를 낸 직후에는 완납증명서가 바로 나오지 않을 수 있습니다. 공단 안내 기준으로 납부 내역은 납부 뒤 영업일 기준 최대 3일 지나 반영되므로, 미납분이 있다면 마감일보다 넉넉히 앞서 납부하고 반영을 확인한 뒤 발급하세요. 국세·지방세 체납 여부는 <a href="/support/national-tax-payment-certificate-issue/">국세 납세증명서</a>와 <a href="/support/local-tax-payment-certificate-issue/">지방세 납세증명서</a>로 따로 증명합니다.</p>'],
  'startup-confirmation-certificate-issue': ['창업기업확인서와 다른 확인서의 차이', '<p>창업지원사업에서는 확인서 종류가 여러 가지라 헷갈리기 쉽습니다. 창업기업확인서는 \'창업한 지 7년이 지나지 않은 창업기업\'인지를 확인해 주는 서류이고, 기업 규모를 보는 중소기업확인서와는 다릅니다.</p><table><tr><th>서류</th><th>확인하는 내용</th><th>발급처</th></tr><tr><td>창업기업확인서</td><td>중소기업창업 지원법상 창업기업 해당 여부(업력 7년 이내 등)</td><td>창업기업 확인시스템</td></tr><tr><td>중소기업확인서</td><td>중소기업 규모 해당 여부(매출·자산 등)</td><td>중소기업현황정보시스템</td></tr><tr><td>소상공인확인서</td><td>중소기업 중 소상공인 규모 해당 여부(상시근로자·매출)</td><td>중소기업현황정보시스템</td></tr></table><p>기존 사업을 이어받거나 법인으로 바꾼 경우처럼 사업자를 새로 냈어도 창업으로 보지 않는 경우가 있습니다. 초기창업패키지 공고에는 별도의 창업 여부 기준표가 붙어 있으니 신청 전에 먼저 확인하세요. 중소기업·소상공인확인서는 <a href="/support/sme-small-business-confirmation-certificate/">중소기업확인서·소상공인확인서 발급방법</a>에 정리했습니다.</p>'],
};
const MORE = {
  'youth-job-leap-incentive-apply-documents': [HIRE_PREP],
  'employment-promotion-incentive-apply-guide': [{ heading: '지원 금액은 이렇게 계산합니다', bodyHtml: '<p>공고 기준으로 우선지원대상기업이 대상자 1명을 채용해 1년 동안 고용을 유지하면, 6개월마다 360만원씩 두 번 신청해 최대 720만원을 받습니다. 대규모기업은 같은 조건에서 연 최대 360만원입니다.</p><ul><li>고용보험 피보험자가 10명 미만인 사업장은 지원 인원이 3명까지라, 3명을 채용하면 1년 기준 최대 2,160만원(720만원 × 3명)입니다.</li><li>피보험자가 10명 이상이면 피보험자 수의 30%(최대 30명)까지 지원 대상이 됩니다.</li><li>중증장애인, 여성가장, 국민취업지원제도에 참여한 기초생활수급자는 최대 2년까지 지원됩니다.</li><li>지원금은 사업주가 그 근로자에게 신고한 보수를 넘지 않습니다.</li></ul>' }, HIRE_PREP],
};

const DOC_SHORT = { 'kosmes-sme-policy-fund': ['신용정보 제공 동의', '사전기업진단', '융자신청서와 사업계획서', '상담 뒤 안내받는 증빙서류'] };
function programArticle(m) {
  const p = P.get(m.key);
  const name = shortName(p.name);
  const sec = [];
  sec.push({ heading: `${m.short}, 어떤 사업이고 어디서 신청하나요?`, bodyHtml:
    `<p>${esc(p.name)}${josa(p.name, '은', '는')} ${esc(p.org)}${josa(p.org, '이', '가')} 운영합니다. 신청은 ${ext(p.applyAt.url, p.applyAt.name)}에서 합니다.</p>`
    + `<p>이 글의 기준은 ${esc(p.basis)}입니다. 아래 내용은 공고문과 기관 누리집 원문을 ${CHECKED}에 확인한 것이며, 원문으로 확인하지 못한 숫자는 넣지 않았습니다. 같은 사업이라도 해마다 금액·자격·서류가 바뀌므로 실제 신청 때는 그해 공고문을 기준으로 삼으세요.</p>` });
  sec.push({ heading: '누가 신청할 수 있나요? (신청 대상)', bodyHtml: paraList(p.target) });
  sec.push({ heading: '얼마를, 어떻게 지원하나요?', bodyHtml: paraList(p.support) });
  sec.push({ heading: '신청 절차는 어떤 순서인가요?', bodyHtml: `<p>${esc(m.short)} 신청은 아래 순서로 진행됩니다. 단계마다 기한이 있고, 기한을 넘기면 선정이 취소되거나 지원을 받지 못하는 경우가 많습니다.</p>${ol(p.steps)}` });
  const docsHtml = `<p>신청할 때 내는 서류와 선정·심사 과정에서 추가로 내는 서류가 나뉩니다. 공공마이데이터 제출에 동의하면 일부 증빙은 따로 올리지 않아도 되는 경우가 있으니 공고문의 제출서류 표를 함께 보세요.</p>`
    + `<h3>신청할 때 내는 서류</h3>${ul(p.docs?.apply || [])}`
    + (p.docs?.later?.length ? `<h3>심사·협약 단계에서 내는 서류</h3>${ul(p.docs.later)}` : '')
    + `<p>국세·지방세 납세증명서, 4대보험 완납증명서, 중소기업·소상공인확인서처럼 여러 사업에 공통으로 내는 서류의 발급 방법은 <a href="/support/${APPLY_HUB.slug}/">정부지원사업 공통 제출서류 체크리스트</a>에 모아 두었습니다.</p>`;
  sec.push({ heading: '준비 서류는 무엇인가요?', bodyHtml: docsHtml });
  if (p.plan) {
    const rows = (p.plan.sections || []).map(([h, d]) => `<tr><td>${esc(h)}</td><td>${esc(d)}</td></tr>`).join('');
    sec.push({ heading: '사업계획서는 어떻게 구성하나요?', bodyHtml:
      `<p>제출 양식: ${esc(p.plan.format)}.</p>`
      + (rows ? `<table><tr><th>항목</th><th>쓰는 내용</th></tr>${rows}</table>` : '')
      + (p.plan.tips?.length ? `<h3>작성할 때 주의할 점</h3>${ul(p.plan.tips)}` : '')
      + formBox(m.forms.filter((s) => /plan|statement/.test(s)), '공고 양식에 옮겨 적기 전에 내용을 먼저 정리해 볼 수 있는 초안 서식입니다. 실제 제출은 반드시 공고에 붙은 양식으로 하세요.') });
  }
  if (p.evaluation?.length) sec.push({ heading: '평가와 선정은 어떻게 하나요?', bodyHtml: ul(p.evaluation) });
  if (p.pitfalls?.length) sec.push({ heading: '탈락하거나 지원받지 못하는 흔한 이유', bodyHtml: `<p>요건을 갖췄다고 생각해도 아래 사유에 걸리면 신청이 무효가 되거나 나중에 환수될 수 있습니다. 신청 전에 하나씩 확인하세요.</p>${ul(p.pitfalls)}` });
  sec.push({ heading: '신청 전 마지막 점검', bodyHtml:
    `<p>${esc(m.short)}${josa(m.short, '은', '는')} 공고가 뜬 뒤 접수 기간이 짧은 편입니다. 공고 전에 자격 요건을 먼저 확인하고, 발급에 며칠 걸리는 확인서류는 미리 받아 두며, 유효기간이 짧은 납세증명서는 마감 직전에 발급하는 순서가 안전합니다.</p>`
    + formBox(m.forms.filter((s) => !/plan|statement/.test(s) || !p.plan), '서류 준비와 일정 관리에 쓸 수 있는 무료 서식입니다.')
    + `<p>비즈헬프 <a href="/support/grants/">정부 지원사업 공고 모음</a>에서 지금 접수 중인 공고를 분야·지역별로 확인할 수 있습니다.</p>` });
  sec.push(...(MORE[m.slug] || []));
  sec.push({ heading: '공식 원문과 출처', bodyHtml: `<p>이 글은 아래 원문을 직접 확인해 정리했습니다(확인일 ${CHECKED}).</p><ul>${srcItems(p.sources).map((x) => `<li>${x}</li>`).join('')}</ul>` });
  const apply1 = DOC_SHORT[m.key] || (p.docs?.apply || []).map(shortName).filter((x) => x.length > 1).slice(0, 4);
  const faq = [
    { q: `${m.short}은 누가 신청할 수 있나요?`.replace(`${m.short}은`, `${m.short}${josa(m.short, '은', '는')}`), a: firstSentences(p.target, 2) },
    { q: `${m.short} 지원 금액은 얼마인가요?`, a: firstSentences(p.support, 2) },
    { q: `${m.short}은 어디서 신청하나요?`.replace(`${m.short}은`, `${m.short}${josa(m.short, '은', '는')}`), a: `${p.applyAt.name}에서 신청합니다(${p.applyAt.url}). 접수 기간과 방법은 해마다 공고문에서 다시 확인하세요.` },
    { q: `${m.short} 신청할 때 어떤 서류가 필요한가요?`, a: `신청 단계에서는 ${apply1.join(', ')} 등을 냅니다. 심사·협약 단계에서 추가 서류를 요구하는 경우가 있어 공고문의 제출서류 표를 함께 확인해야 합니다.` },
  ];
  return {
    title: m.title, slug: m.slug, metaDescription: m.desc, summary: m.summary, sections: sec,
    checklist: [
      `${m.short} 공고문 원문과 첨부 양식을 내려받아 자격 요건부터 확인한다`,
      ...apply1.slice(0, 3).map((d) => `${d} 준비`),
      '발급에 며칠 걸리는 확인서류(중소기업·소상공인·창업기업 확인서)는 미리 신청한다',
      '국세·지방세 납세증명서는 유효기간(30일)을 고려해 마감 직전에 발급한다',
    ],
    sources: srcItems(p.sources), disclaimer: DISCLAIMER, faq,
    category: 'support', categoryLabel: '정부지원금', publishDate: DATE,
  };
}

function docBlock(d, multi) {
  const h = multi ? `<h3>${esc(d.name)}</h3>` : '';
  const rows = [['발급처', d.where.map((w) => (w.url ? ext(w.url, w.name) : esc(w.name))).join(', ')], ['필요한 인증', esc(d.auth || '')], ['수수료', esc(d.fee || '기관 안내 확인')], ['처리 기간', esc(d.time || '')], ['유효기간', esc(d.valid || '법정 유효기간 없음(제출처가 정한 발급일 기준을 따름)')], ['대리 발급', esc(d.proxy || '')]]
    .filter(([, v]) => v).map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('');
  return `${h}<p>${esc(d.name)}${josa(d.name, '은', '는')} ${esc(d.usedFor || '정부지원사업·정책자금 신청')}에 주로 냅니다.${d.aka?.length ? ` ${esc(d.aka.slice(0, 4).join(', '))}처럼 부르기도 합니다.` : ''}</p><table>${rows}</table>`;
}

function docArticle(m) {
  const list = m.keys.map((k) => D.get(k));
  const multi = list.length > 1;
  const sec = [];
  sec.push({ heading: `${m.short}, 어디서 떼고 무엇을 확인하나요?`, bodyHtml:
    `<p>${esc(m.summary)}</p>` + list.map((d) => docBlock(d, multi)).join('') });
  sec.push({ heading: '온라인 발급 순서', bodyHtml: list.map((d) => `${multi ? `<h3>${esc(d.name)}</h3>` : ''}<p>기관 화면 이름은 개편으로 조금씩 바뀔 수 있습니다. 메뉴가 보이지 않으면 사이트 검색창에 서류 이름을 넣어 찾으세요.</p>${ol(d.path || [])}`).join('') });
  sec.push({ heading: '발급이 안 되거나 다시 떼야 하는 경우', bodyHtml: list.map((d) => `${multi ? `<h3>${esc(d.name)}</h3>` : ''}${ul(d.pitfalls || [])}`).join('') });
  if (SIMILAR[m.slug]) sec.push({ heading: SIMILAR[m.slug][0], bodyHtml: SIMILAR[m.slug][1] });
  sec.push(DOC_PREP(m.short));
  const needing = programsNeeding(m.find);
  sec.push({ heading: '이 서류를 요구하는 지원사업', bodyHtml:
    `<p>아래는 비즈헬프가 공고 원문으로 확인한 지원사업 가운데 ${esc(m.short)}${josa(m.short, '을', '를')} 제출서류로 적어 둔 사업입니다. 사업마다 '공고일 이후 발급분', '신청일 1개월 이내 발급분'처럼 발급일 기준을 따로 두는 경우가 많으니 공고문의 제출서류 표를 꼭 확인하세요.</p>`
    + (needing.length ? `<ul>${needing.map((x) => { const t = progText(P.get(x.key)).split(' / ').find((s) => m.find.test(s)); return `<li><a href="/support/${x.slug}/">${esc(x.short)}</a>: ${esc(t)}</li>`; }).join('')}</ul>` : '<p>사업별로 요구 여부가 다르니 공고문의 제출서류 표에서 확인하세요.</p>')
    + `<p>여러 서류를 한꺼번에 준비한다면 발급에 며칠 걸리는 확인서류를 먼저, 유효기간이 30일인 납세증명서를 마지막에 떼는 순서가 좋습니다. 서류별 발급처와 유효기간은 <a href="/support/${APPLY_HUB.slug}/">정부지원사업 공통 제출서류 체크리스트</a>에 표로 모아 두었습니다.</p>`
    + formBox(['gov-support-document-checklist'], '서류별 발급일과 유효기간을 적어 두고 관리하는 엑셀 표입니다.') });
  sec.push({ heading: '공식 원문과 출처', bodyHtml: `<p>확인일 ${CHECKED}.</p><ul>${list.flatMap((d) => srcItems(d.sources)).map((x) => `<li>${x}</li>`).join('')}</ul>` });
  const d0 = list[0];
  const faq = [
    { q: `${m.short}은 어디서 발급하나요?`.replace(`${m.short}은`, `${m.short}${josa(m.short, '은', '는')}`), a: list.map((d) => `${d.name}: ${d.where.map((w) => w.name).join(', ')}`).join(' / ') },
    { q: `${m.short} 발급 수수료와 처리 기간은?`, a: list.map((d) => `${d.name}${josa(d.name, '은', '는')} ${d.fee || '기관 안내 확인'}, ${d.time || '기관 안내 확인'}`).join(' / ') },
    { q: `${m.short} 유효기간은 얼마인가요?`, a: list.map((d) => `${d.name}: ${d.valid || '법정 유효기간은 없고 제출처가 정한 발급일 기준을 따릅니다'}`).join(' / ') },
    { q: `${m.short}을 다른 사람이 대신 뗄 수 있나요?`.replace(`${m.short}을`, `${m.short}${josa(m.short, '을', '를')}`), a: d0.proxy || '기관마다 다르니 발급처에 확인하세요.' },
  ];
  return {
    title: m.title, slug: m.slug, metaDescription: m.desc, summary: m.summary, sections: sec,
    checklist: [
      '제출할 공고문에서 서류 이름과 발급일 기준(공고일 이후, 1개월 이내 등)을 확인한다',
      ...list.map((d) => `${d.name} 발급처 로그인용 인증서(공동·간편인증) 준비`),
      '체납·미신고가 있으면 먼저 정리한다(발급이 막히는 가장 흔한 이유)',
      '발급본은 PDF로 저장하고 주민번호 뒷자리 가림 여부를 공고 기준에 맞춘다',
    ],
    sources: list.flatMap((d) => srcItems(d.sources)), disclaimer: DISCLAIMER, faq,
    category: 'support', categoryLabel: '정부지원금', publishDate: DATE,
  };
}

function hubArticle() {
  const docRows = DATA.docs.map((d) => {
    const g = APPLY_DOCS.find((x) => x.keys.includes(d.key));
    const n = g ? `<a href="/support/${g.slug}/">${esc(d.name)}</a>` : esc(d.name);
    return `<tr><td>${n}</td><td>${esc(d.where.map((w) => w.name).slice(0, 2).join(', '))}</td><td>${esc(d.time || '')}</td><td>${esc(d.valid ? sentences(d.valid)[0] : '제출처 기준')}</td></tr>`;
  }).join('');
  const progRows = APPLY_PROGRAMS.map((m) => {
    const need = APPLY_DOCS.filter((g) => g.find.test(progText(P.get(m.key)))).map((g) => g.short);
    return `<tr><td><a href="/support/${m.slug}/">${esc(m.short)}</a></td><td>${esc(need.join(', ') || '공고 확인')}</td><td>${esc(shortName(P.get(m.key).applyAt.name))}</td></tr>`;
  }).join('');
  const sec = [
    { heading: '정부지원사업 서류, 왜 미리 준비해야 하나요?', bodyHtml:
      `<p>창업지원사업, 정책자금, 고용장려금은 사업마다 신청서와 계획서는 다르지만 사업자 상태·세금 납부·보험료 납부·기업 규모를 증명하는 서류는 거의 같습니다. 이 서류들은 발급처가 홈택스, 위택스, 정부24, 건강보험공단, 중소기업현황정보시스템으로 흩어져 있고, 발급에 며칠 걸리거나 유효기간이 30일로 짧은 것이 섞여 있어 마감 직전에 몰아서 준비하면 빠뜨리기 쉽습니다.</p>`
      + `<p>요즘 공고는 공공마이데이터 제출 동의로 일부 서류를 자동으로 넘길 수 있게 하는 경우가 늘었지만, 서류평가를 통과한 뒤 원본 증빙을 다시 요구하거나 '공고일 이후 발급분', '열람용 불인정'처럼 발급 기준을 따로 두는 경우가 많습니다. 아래 표로 서류별 발급처와 유효기간을 먼저 파악해 두세요.</p>` },
    { heading: '서류별 발급처·처리 기간·유효기간', bodyHtml: `<table><tr><th>서류</th><th>발급처</th><th>처리 기간</th><th>유효기간</th></tr>${docRows}</table><p>사업자등록증명은 홈택스·정부24에서 무료로 즉시 발급되며, 사업자등록증과의 차이는 <a href="/register/business-registration-certificate-reissue/">사업자등록증 재발급과 사업자등록증명 차이</a>에 정리해 두었습니다.</p>` },
    { heading: '지원사업별로 필요한 공통 서류', bodyHtml: `<p>비즈헬프가 공고 원문으로 확인한 사업별 제출서류에서 공통 증빙만 뽑았습니다. 사업 이름을 누르면 신청 절차와 전체 서류 목록, 사업계획서 구성을 볼 수 있습니다.</p><table><tr><th>지원사업</th><th>공통 증빙</th><th>신청처</th></tr>${progRows}</table>` },
    { heading: '서류를 떼는 순서: 오래 걸리는 것부터, 30일짜리는 마지막에', bodyHtml: ol([
      '공고문 제출서류 표를 보고 필요한 서류와 발급일 기준을 적는다',
      '창업기업확인서(최대 10일), 중소기업·소상공인확인서(며칠)를 가장 먼저 신청한다',
      '사업자등록증명, 부가세 과세표준증명, 표준재무제표증명처럼 즉시 나오는 서류를 모은다',
      '체납이 있으면 먼저 내고, 4대보험료는 납부 뒤 반영까지 며칠 걸리는 점을 감안한다',
      '국세·지방세 납세증명서와 4대보험 완납증명서는 마감 며칠 전에 발급한다',
      '모든 파일의 주민번호 뒷자리 가림, 파일 이름, 용량 제한을 공고 기준에 맞춘다',
    ]) + formBox(['gov-support-document-checklist', 'gov-project-budget-plan'], '서류 준비와 사업비 계획에 바로 쓸 수 있는 무료 엑셀 서식입니다.') },
    { heading: '서류 때문에 탈락하는 흔한 경우', bodyHtml: ul([
      '납세증명서 유효기간(발급일부터 30일)이 마감일 전에 끝나 다시 내라는 보완 요청을 받음',
      '공고일 이전에 뗀 서류나 열람용 출력본을 내서 인정받지 못함',
      '면세사업자인데 부가세 과세표준증명을 내려다 발급이 안 됨(면세사업자 수입금액증명을 내야 함)',
      '소상공인시장진흥공단 세액공제용 확인서를 냈는데 중소기업현황정보시스템 확인서만 인정함',
      '확인서 유효기간(매년 3월 31일 만료)이 지나 새로 받아야 함',
      '사업계획서는 공고 양식이 아니면 평가에서 제외됨',
    ]) },
  ];
  const srcs = [...new Map(DATA.docs.flatMap((d) => d.sources || []).filter((s) => s.url).map((s) => [s.url, s])).values()].slice(0, 12);
  sec.push({ heading: '공식 원문과 출처', bodyHtml: `<p>확인일 ${CHECKED}.</p><ul>${srcItems(srcs).map((x) => `<li>${x}</li>`).join('')}</ul>` });
  return {
    title: APPLY_HUB.title, slug: APPLY_HUB.slug, metaDescription: APPLY_HUB.desc, summary: APPLY_HUB.summary, sections: sec,
    checklist: ['공고문 제출서류 표와 발급일 기준 확인', '확인서류(창업기업·중소기업·소상공인) 먼저 신청', '즉시 발급 서류(사업자등록증명·매출 증빙) 모으기', '체납·미납 정리', '납세증명서·완납증명서는 마감 직전 발급', '파일 가림 처리와 용량 확인'],
    sources: srcItems(srcs), disclaimer: DISCLAIMER,
    faq: [
      { q: '정부지원사업 공통 서류는 무엇인가요?', a: '사업자등록증명, 국세·지방세 납세증명서, 4대보험 완납증명서, 매출 증빙(부가세 과세표준증명 등), 중소기업·소상공인확인서가 가장 자주 요구됩니다. 창업지원사업은 창업기업확인서를 추가로 냅니다.' },
      { q: '납세증명서 유효기간은 얼마인가요?', a: '국세·지방세 납세증명서 모두 발급일부터 30일입니다. 고지된 세금이 있으면 그 납부기한까지로 짧아질 수 있습니다.' },
      { q: '서류는 언제 떼는 것이 좋나요?', a: '발급에 며칠 걸리는 확인서류는 공고 전에 미리, 유효기간이 짧은 납세증명서와 완납증명서는 마감 며칠 전에 떼는 것이 안전합니다.' },
    ],
    category: 'support', categoryLabel: '정부지원금', publishDate: DATE,
  };
}

export const applyArticles = [
  hubArticle(),
  ...APPLY_PROGRAMS.filter((m) => P.has(m.key)).map(programArticle),
  ...APPLY_DOCS.filter((m) => m.keys.every((k) => D.has(k))).map(docArticle),
];
