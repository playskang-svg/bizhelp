// 자료실 화면: /forms/ (목록·검색) 와 /forms/<slug>/ (미리보기·인쇄·다운로드)
import { layout, breadcrumbLd, icon } from '../templates.mjs';
import { site } from '../../site.config.mjs';
import { forms, FORM_CATS, OFFICIAL } from '../../data/forms.mjs';
import { previewHtml, fileExt } from './render.mjs';
import { formGuides } from '../../data/form-guides/index.mjs';

// 영수증 정리 도우미(저장소 playskang-svg/receipt). scripts/sync-receipt-app.mjs 가 /receipt/ 로 빌드해 넣는다
const RECEIPT_APP = '/receipt/';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const catOf = (slug) => FORM_CATS.find((c) => c.slug === slug);
export const fileUrl = (f) => `/forms/files/${f.slug}.${fileExt(f)}`;
const fileName = (f) => `${(f.docTitle || f.title).replace(/[\\/:*?"<>|]/g, '')}_비즈헬프.${fileExt(f)}`;
const extLabel = (f) => (f.doc ? 'DOCX' : 'XLSX');
const extHelp = (f) => (f.doc ? '한글·워드에서 열기' : '엑셀·한셀·구글시트에서 열기 (자동 계산)');

// 자매 사이트 프리라이프폼(form.pinda.kr) 홍보 배너: 자료실 맨 위
const FORM_SITE_URL = 'https://form.pinda.kr/';
const FORM_SITE_BANNER = `<section class="bh-promo" aria-label="무료서식모음 프리라이프폼">
      <div>
        <span class="k">프리라이프폼 · 무료서식모음</span>
        <h2>찾는 서식이 없다면<br class="bh-only-m" /> 무료 서식 123종 모음으로</h2>
        <p>근로계약서·견적서·사직서부터 엑셀 계산기까지, 한글(HWP)·워드·엑셀 파일을 가입 없이 바로 받으세요.</p>
        <ul><li>HWP·DOCX·XLSX</li><li>엑셀 계산기</li><li>가입 없이 무료</li></ul>
      </div>
      <div class="cta">
        <a class="bh-btn accent" href="${FORM_SITE_URL}" target="_blank" rel="noopener" data-bh-track="form_pinda_outbound" data-bh-loc="forms_index_banner">무료서식모음 바로가기 ${icon('arrow', 18)}</a>
        <small>form.pinda.kr</small>
      </div>
    </section>`;

const DISCLAIMER = `<section class="bh-card bh-fdisc">
  <p><b>이용 안내</b> 이 서식은 비즈헬프가 직접 만든 일반 견본입니다. 법률·세무 자문을 대신하지 않으며, 실제 계약·신고·인사 처리 전에는 상황에 맞게 고치고 필요하면 변호사·노무사·세무사 등 전문가에게 확인하세요. 법령·요율·기한은 바뀔 수 있으니 사용할 때 확인이 필요합니다.</p>
  <p>개인·회사 업무에는 자유롭게 고쳐 쓰셔도 됩니다. 서식 파일 자체를 판매하거나 다른 사이트에 다시 올리는 것은 삼가 주세요.</p>
</section>`;

const officialTiles = (keys, slug = 'index') =>
  `<div class="bh-tiles">${keys.map((k) => { const [name, url, d] = OFFICIAL[k]; return `<a class="bh-tile" href="${url}" target="_blank" rel="noopener" data-bh-track="form_official_outbound" data-bh-slug="${esc(slug)}"><b>${name} ↗</b><span>${d}</span></a>`; }).join('')}</div>`;

function formCard(f) {
  const kw = `${f.title} ${f.docTitle || ''} ${f.desc} ${f.kw || ''} ${catOf(f.cat).label}`;
  return `<article class="bh-fcard" data-bh-form data-c="${f.cat}" data-k="${esc(kw.toLowerCase())}">
        <a class="t" href="/forms/${f.slug}/">${esc(f.title)}</a>
        <p>${esc(f.desc)}</p>
        <div class="a"><span class="bh-badge ${f.doc ? 'doc' : 'xls'}">${extLabel(f)}</span><a href="/forms/${f.slug}/">미리보기</a><a href="${fileUrl(f)}" download="${esc(fileName(f))}" data-bh-track="form_file_download" data-bh-slug="${esc(f.slug)}" data-bh-cat="${esc(f.cat)}" data-bh-ext="${fileExt(f)}" data-bh-loc="forms_list">${icon('download', 15)} 받기</a></div>
      </article>`;
}

export function formsIndexPage() {
  const counts = Object.fromEntries(FORM_CATS.map((c) => [c.slug, forms.filter((f) => f.cat === c.slug).length]));
  const tabs = [`<button type="button" class="bh-tab on" data-bh-fcat="all">전체 ${forms.length}</button>`, ...FORM_CATS.map((c) => `<button type="button" class="bh-tab" data-bh-fcat="${c.slug}">${c.label} ${counts[c.slug]}</button>`)].join('');
  const sections = FORM_CATS.map((c) => `<section class="bh-card" id="${c.slug}" data-bh-fsec="${c.slug}">
      <div class="bh-card-h"><span class="bh-ci">${icon('folder', 17)}</span><h2>${c.label}</h2><span class="bh-more">${counts[c.slug]}종</span></div>
      <p class="bh-sub">${c.desc}</p>
      <div class="bh-fgrid">${forms.filter((f) => f.cat === c.slug).map(formCard).join('')}</div>
    </section>`).join('');
  const body = `<div class="bh-wrap bh-page"><div class="bh-main">
    ${FORM_SITE_BANNER}
    <section class="bh-card">
      <div class="bh-card-h"><span class="bh-ci">${icon('folder', 17)}</span><h1>무료 서식 자료실</h1></div>
      <p class="bh-sub">비즈헬프가 직접 만든 사업 실무 서식 ${forms.length}종입니다. 문서는 한글·워드에서 여는 .docx, 표는 자동 계산되는 엑셀 .xlsx로 받거나, 화면에서 바로 인쇄해 PDF로 저장할 수 있습니다. 가입 없이 무료입니다.</p>
      <input class="bh-inp" type="search" data-bh-fsearch placeholder="서식 이름으로 찾기  예) 근로계약서, 견적서, 차용증" aria-label="서식 검색" />
      <div class="bh-tabs bh-ftabs" role="tablist">${tabs}</div>
      <p class="bh-hint" data-bh-fempty hidden>찾는 서식이 없습니다. 다른 낱말로 찾아보거나 <a href="/contact/">문의</a>로 필요한 서식을 알려 주세요.</p>
    </section>
    <section class="bh-card">
      <div class="bh-card-h"><span class="bh-ci">${icon('swap', 17)}</span><h2>서식과 함께 쓰는 도구</h2></div>
      <div class="bh-tiles">
        <a class="bh-tile" href="${RECEIPT_APP}" data-bh-track="form_tool_click" data-bh-loc="forms_index_tools"><b>영수증 정리 도우미</b><span>영수증 사진을 올려 찾기·정렬하고 A4에 자동 배치해 PDF로 받기</span></a>
        <a class="bh-tile" href="/convert/receipts/" data-bh-track="form_tool_click" data-bh-loc="forms_index_tools"><b>영수증 정리기</b><span>영수증 금액을 모아 계정과목별 합계, 엑셀, 증빙 PDF로</span></a>
        <a class="bh-tile" href="/convert/image-to-pdf/" data-bh-track="form_tool_click" data-bh-loc="forms_index_tools"><b>이미지를 PDF로</b><span>서명한 서식을 찍은 사진을 제출용 PDF로</span></a>
        <a class="bh-tile" href="/convert/pdf-merge/" data-bh-track="form_tool_click" data-bh-loc="forms_index_tools"><b>PDF 합치기</b><span>계약서·사업자등록증·통장 사본을 한 파일로</span></a>
      </div>
    </section>
    ${sections}
    <section class="bh-card" id="official">
      <div class="bh-card-h"><span class="bh-ci">${icon('doc', 17)}</span><h2>정부 원본 서식은 여기서</h2></div>
      <p class="bh-sub">사업자등록 신청서, 4대보험 신고서처럼 법령이 정한 서식은 다시 만들지 않았습니다. 아래 공식 사이트에서 원본을 받으세요.</p>
      ${officialTiles(Object.keys(OFFICIAL))}
    </section>
    ${DISCLAIMER}
  </div></div>`;
  return layout({
    title: `무료 서식 자료실 — 근로계약서·견적서·사직서 등 ${forms.length}종 | ${site.name}`,
    description: `근로계약서, 사직서, 견적서, 거래명세서, 차용증, 내용증명, 급여명세서까지 사업 실무 서식 ${forms.length}종을 한글·워드(.docx)와 엑셀(.xlsx)로 무료로 받으세요.`,
    path: '/forms/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '서식 자료실', path: '/forms/' }])],
  });
}

function guideHtml(g, slug = '') {
  if (!g) return '';
  const sec = (s) => `<section class="bh-card"><div class="bh-card-h"><h2>${esc(s.h)}</h2></div>
      ${(s.p || []).map((t) => `<p>${esc(t)}</p>`).join('')}
      ${s.ul?.length ? `<ul class="bh-ftips">${s.ul.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      ${s.table ? `<div class="fp-scroll"><table class="bh-table"><thead><tr>${s.table.head.map((t) => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map((r) => `<tr>${r.map((t) => `<td>${esc(t)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
    </section>`;
  const faq = g.faq?.length
    ? `<section class="bh-card"><div class="bh-card-h"><h2>자주 묻는 질문</h2></div>${g.faq.map((x) => `<details class="bh-faq"><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join('')}</section>`
    : '';
  const links = g.links?.length
    ? `<section class="bh-card"><div class="bh-card-h"><h2>함께 보면 좋은 가이드</h2></div><div class="bh-tiles">${g.links.map((l) => `<a class="bh-tile" href="${esc(l.href)}" data-bh-track="form_guide_click" data-bh-slug="${esc(slug)}" data-bh-loc="form_detail_guide"><b>${esc(l.label)}</b></a>`).join('')}</div></section>`
    : '';
  return (g.sections || []).map(sec).join('') + faq + links;
}

export function formPage(f) {
  const cat = catOf(f.cat);
  const g = formGuides[f.slug];
  const related = forms.filter((x) => x.cat === f.cat && x.slug !== f.slug).slice(0, 6);
  const official = f.official?.length
    ? `<section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon('doc', 17)}</span><h2>정부 공식 서식·신고처</h2></div>
      <p class="bh-sub">법령이 정한 원본 서식이나 온라인 신고가 필요하면 아래 공식 사이트를 이용하세요.</p>${officialTiles(f.official, f.slug)}</section>`
    : '';
  const firstGuide = g?.links?.[0];
  const afterDl = `<div class="bh-after-dl" data-bh-after-dl hidden><p class="bh-after-dl-t">파일 다운로드를 시작했습니다. 이어서 확인해 보세요.</p><div class="bh-after-dl-links">${firstGuide ? `<a class="bh-btn ghost" href="${esc(firstGuide.href)}" data-bh-track="form_guide_click" data-bh-slug="${esc(f.slug)}" data-bh-loc="form_after_download">${esc(firstGuide.label)} 보기</a>` : ''}<a class="bh-btn ghost" href="${FORM_SITE_URL}" target="_blank" rel="noopener" data-bh-track="form_pinda_outbound" data-bh-slug="${esc(f.slug)}" data-bh-loc="form_after_download">HWP·무료서식 더 보기 (form.pinda.kr) ↗</a></div></div>`;
  const body = `<div class="bh-wrap bh-page"><div class="bh-main">
    <nav class="bh-crumb" aria-label="현재 위치"><a href="/">홈</a> › <a href="/forms/">서식 자료실</a> › <a href="/forms/#${cat.slug}">${cat.label}</a></nav>
    <section class="bh-card">
      <h1 class="bh-title">${esc(f.title)}</h1>
      <p class="bh-sub" style="margin:4px 0 16px">${esc(g?.intro || f.desc)}</p>${g?.updated ? `<p class="bh-hint">내용 기준일 ${esc(g.updated)}</p>` : ''}
      <div class="bh-chips bh-fact">
        <a class="bh-btn accent" href="${fileUrl(f)}" download="${esc(fileName(f))}" data-bh-track="form_file_download" data-bh-slug="${esc(f.slug)}" data-bh-cat="${esc(f.cat)}" data-bh-ext="${fileExt(f)}" data-bh-loc="form_detail">${icon('download', 18)} ${extLabel(f)} 받기</a>
        <button type="button" class="bh-btn ghost" data-bh-print data-bh-track="form_print_pdf" data-bh-slug="${esc(f.slug)}" data-bh-cat="${esc(f.cat)}">${icon('print', 18)} 인쇄 · PDF 저장</button>
      </div>
      ${afterDl}
      <p class="bh-hint">${extHelp(f)} · 인쇄 창에서 '대상'을 'PDF로 저장'으로 바꾸면 PDF 파일이 됩니다.</p>
    </section>
    <section class="bh-card">
      <div class="bh-card-h"><h2>작성할 때 알아 둘 점</h2></div>
      <ul class="bh-ftips">${f.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    </section>
    <section class="bh-card">
      <div class="bh-card-h"><h2>미리보기</h2><span class="bh-more">받는 파일과 같은 구성</span></div>
      <div class="fp-scroll" data-bh-paper>${previewHtml(f)}</div>
    </section>
    ${guideHtml(g, f.slug)}
    ${official}
    <section class="bh-card bh-pinda-cta">
      <div class="bh-card-h"><h2>한글(HWP) 서식·다른 무료 양식이 필요하신가요?</h2></div>
      <p class="bh-sub">프리라이프폼(form.pinda.kr)에서 한글(HWP)·워드·엑셀 실무 서식과 자동 계산기를 가입 없이 바로 내려받을 수 있습니다.</p>
      <a class="bh-btn ghost" href="${FORM_SITE_URL}" target="_blank" rel="noopener" data-bh-track="form_pinda_outbound" data-bh-slug="${esc(f.slug)}" data-bh-loc="form_detail_bottom">무료서식모음 바로가기 (form.pinda.kr) ${icon('arrow', 16)}</a>
    </section>
    <section class="bh-card">
      <div class="bh-card-h"><h2>${cat.label} 서식 더 보기</h2><a class="bh-more" href="/forms/#${cat.slug}">전체 ›</a></div>
      <div class="bh-tiles">${related.map((x) => `<a class="bh-tile" href="/forms/${x.slug}/"><b>${esc(x.title)}</b><span>${esc(x.desc)}</span></a>`).join('')}</div>
    </section>
    ${DISCLAIMER}
  </div></div>`;
  return layout({
    title: g?.title ? `${g.title} | ${site.name}` : `${f.title} 양식 무료 다운로드 (${extLabel(f)}) | ${site.name}`,
    description: g?.description || `${f.desc}. 비즈헬프가 만든 ${f.docTitle || f.title} 서식을 ${extLabel(f)} 파일로 무료로 받거나 바로 인쇄해 PDF로 저장하세요.`,
    path: `/forms/${f.slug}/`,
    body,
    jsonLd: [
      breadcrumbLd([{ name: '홈', path: '/' }, { name: '서식 자료실', path: '/forms/' }, { name: f.title, path: `/forms/${f.slug}/` }]),
      // 내려받는 서식 파일 자체(무료 문서) + 작성 가이드의 자주 묻는 질문
      {
        '@context': 'https://schema.org',
        '@type': 'DigitalDocument',
        name: f.docTitle || f.title,
        description: g?.intro || f.desc,
        url: `${site.url}/forms/${f.slug}/`,
        encodingFormat: ({ docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', hwpx: 'application/hwp+zip', pdf: 'application/pdf' })[fileExt(f)] || extLabel(f),
        inLanguage: 'ko-KR',
        isAccessibleForFree: true,
        ...(g?.updated && /^\d{4}-\d{2}-\d{2}$/.test(g.updated) ? { dateModified: `${g.updated}T00:00:00+09:00` } : {}),
        publisher: { '@id': `${site.url}/#organization` },
        associatedMedia: { '@type': 'MediaObject', contentUrl: `${site.url}${fileUrl(f)}`, name: fileName(f) },
      },
      ...(g?.faq?.length
        ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: g.faq.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }]
        : []),
    ],
  });
}
