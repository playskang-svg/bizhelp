// 정부 지원사업 공고 모음 화면: /support/grants/ (목록·필터) · /support/grants/<id>/ (공고 상세)
// + 정부지원금 허브·지원금 글에 '지금 신청할 수 있는 공고'를 끼워 넣는 블록, 사이트맵 항목
// 헤더·푸터·스타일은 매거진과 같은 빌드 껍데기(dist/mag/_shell/)를 쓴다.
import { FIELDS, REGIONS, kstToday, kstNow } from './core.mjs';
import { robotsFull, orgRef } from '../seo.mjs';

const SITE = 'https://bizhelp.kr';
const BASE = '/support/grants/';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nl2p = (s) => esc(s).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
const ldScript = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const SRC = {
  bizinfo: { label: '기업마당', org: '중소벤처기업부 기업마당', home: 'https://www.bizinfo.go.kr/' },
  kstartup: { label: 'K-Startup', org: '창업진흥원 K-Startup', home: 'https://www.k-startup.go.kr/' },
  gov24: { label: '보조금24', org: '행정안전부 정부24(보조금24)', home: 'https://www.gov.kr/portal/rcvfvrSvc/main' },
};
// 분야별로 함께 읽을 비즈헬프 가이드
const GUIDES = {
  금융: [['정책자금 종류와 신청 순서', '/support/sbiz-policy-fund-types-2026/'], ['정책자금 거절 사유와 대비', '/support/policy-fund-rejection-reasons/'], ['개인사업자 정책자금 비교', '/support/sole-proprietor-policy-fund-comparison/']],
  창업: [['청년 창업 지원 한눈에', '/support/youth-startup-support-guide/'], ['모두의창업 프로젝트 안내', '/support/modu-changup-project-guide/'], ['사업자등록 도우미', '/start/']],
  기술: [['중소기업 R&D 지원 개요', '/support/sme-rnd-support-overview/']],
  인력: [['직원 입사~퇴사 신고 순서표', '/insurance/employer-hiring-to-resignation-checklist/'], ['주휴수당 계산기', '/tools/weekly-holiday-pay/']],
  경영: [['폐업 지원금·재기 지원', '/support/sbiz-closure-support-2026/'], ['소상공인 정책보험 안내', '/support/sbiz-policy-insurance-guide/']],
  내수: [['지자체 소상공인 지원사업 찾는 법', '/support/local-government-sbiz-support-guide/']],
  수출: [['중소기업 R&D 지원 개요', '/support/sme-rnd-support-overview/']],
  생활: [['지자체 소상공인 지원사업 찾는 법', '/support/local-government-sbiz-support-guide/']],
  기타: [['지자체 소상공인 지원사업 찾는 법', '/support/local-government-sbiz-support-guide/']],
};

const daysTo = (d, today) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5);
function stateOf(g, today = kstToday()) {
  if (g.start_date && g.start_date > today) return { key: 'soon', label: `접수 예정 ${g.start_date.slice(5).replace('-', '.')}`, cls: 'soon' };
  if (!g.end_date) return { key: 'open', label: g.period_text && g.period_text.length <= 12 && !/\d{4}/.test(g.period_text) ? g.period_text : '상시·수시', cls: 'open' };
  const n = daysTo(g.end_date, today);
  if (n < 0) return { key: 'closed', label: '마감', cls: 'closed', n };
  if (n === 0) return { key: 'today', label: '오늘 마감', cls: 'hot', n };
  return { key: 'open', label: `D-${n}`, cls: n <= 7 ? 'hot' : 'open', n };
}
const fmt = (d) => (d ? d.replaceAll('-', '.') : '');
const periodOf = (g) => (g.start_date || g.end_date ? `${fmt(g.start_date) || '공고 시'} ~ ${fmt(g.end_date) || '예산 소진 시'}` : g.period_text || '공고문 확인');
const pathOf = (g) => `${BASE}${g.id}/`;

function card(g, today) {
  const st = stateOf(g, today);
  return `<li class="gr-card">
    <div class="gr-badges"><span class="gr-dd ${st.cls}">${esc(st.label)}</span><span class="gr-tag">${esc(g.field || '기타')}</span><span class="gr-tag">${esc(g.region || '전국')}</span></div>
    <a class="gr-title" href="${pathOf(g)}">${esc(g.title)}</a>
    <div class="gr-meta">${esc(g.org || '')}${g.exec_org && g.exec_org !== g.org ? ` · ${esc(g.exec_org)}` : ''}</div>
    <div class="gr-meta">신청 ${esc(periodOf(g))} · ${esc(SRC[g.source]?.label || '')}</div>
  </li>`;
}

async function shellOf(env, request) {
  const r = await env.ASSETS.fetch(new Request(new URL('/mag/_shell/', request.url)));
  return r.ok ? r.text() : '';
}
function fill(tpl, { title, desc, path, robots = 'index, follow', head = '', body, og }) {
  return tpl
    .replaceAll('__MAG_TITLE__', esc(title)).replaceAll('__MAG_DESC__', esc(desc)).replaceAll('__MAG_PATH__', path)
    .replaceAll('__MAG_OG__', og || `${SITE}/assets/images/cat-support.webp`).replaceAll('__MAG_ROBOTS__', robotsFull(robots)).replaceAll('__MAG_OGTYPE__', 'website')
    .replace('<!--MAG_HEAD-->', head).replace('<!--MAG_BODY-->', body);
}
const html = (s, status = 200, cache = 'public, max-age=600') => new Response(s, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cache } });
const crumbLd = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${u}` })) });
const crumbHtml = (list) => `<nav class="mz-crumb" aria-label="현재 위치">${list.map(([n, u], i) => (i < list.length - 1 ? `<a href="${u}">${esc(n)}</a> › ` : `<span>${esc(n)}</span>`)).join('')}</nav>`;

// 열려 있는 공고 조건: 마감 전(또는 마감일 없음)
const OPEN = "(end_date IS NULL OR end_date >= ?1)";

async function lastRun(env) {
  try { const r = await env.BIZDB.prepare('SELECT MAX(at) at FROM grants_runs WHERE note = \'\' OR note IS NULL').first(); return r?.at || ''; } catch { return ''; }
}

// ---------- 목록 ----------
async function listPage(env, request, url) {
  const today = kstToday();
  const q = (url.searchParams.get('q') || '').trim().slice(0, 40);
  const field = FIELDS.includes(url.searchParams.get('field')) ? url.searchParams.get('field') : '';
  const region = REGIONS.includes(url.searchParams.get('region')) ? url.searchParams.get('region') : '';
  const src = SRC[url.searchParams.get('src')] ? url.searchParams.get('src') : '';
  const sort = url.searchParams.get('sort') === 'new' ? 'new' : 'deadline';
  const page = Math.max(1, Math.min(50, parseInt(url.searchParams.get('page') || '1', 10) || 1));
  const filtered = !!(q || field || region || src || sort === 'new' || page > 1);

  const where = [OPEN]; const binds = [today];
  if (!src) where.push("source != 'gov24'"); else { where.push(`source = ?${binds.length + 1}`); binds.push(src); }
  if (field) { where.push(`field = ?${binds.length + 1}`); binds.push(field); }
  if (region) { where.push(`(region LIKE ?${binds.length + 1} OR region = '전국')`); binds.push(`%${region}%`); }
  if (q) { where.push(`(title LIKE ?${binds.length + 1} OR org LIKE ?${binds.length + 1} OR target LIKE ?${binds.length + 1})`); binds.push(`%${q}%`); }
  const order = sort === 'new' ? 'first_seen DESC, posted_at DESC' : "CASE WHEN end_date IS NULL THEN 1 ELSE 0 END, end_date ASC, first_seen DESC";
  const per = 30;
  const cols = 'id, source, title, org, exec_org, field, region, period_text, start_date, end_date, first_seen';
  let rows = []; let total = 0; let hot = []; let fresh = []; let counts = {};
  try {
    const W = where.join(' AND ');
    total = (await env.BIZDB.prepare(`SELECT COUNT(*) n FROM grants WHERE ${W}`).bind(...binds).first())?.n || 0;
    rows = (await env.BIZDB.prepare(`SELECT ${cols} FROM grants WHERE ${W} ORDER BY ${order} LIMIT ${per} OFFSET ${(page - 1) * per}`).bind(...binds).all()).results || [];
    if (!filtered) {
      const week = new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
      hot = (await env.BIZDB.prepare(`SELECT ${cols} FROM grants WHERE end_date >= ?1 AND end_date <= ?2 AND source != 'gov24' ORDER BY end_date ASC LIMIT 8`).bind(today, week).all()).results || [];
      const since = kstNow(new Date(Date.now() - 7 * 864e5));
      fresh = (await env.BIZDB.prepare(`SELECT ${cols} FROM grants WHERE ${OPEN} AND source != 'gov24' AND COALESCE(posted_at, substr(first_seen,1,10)) >= ?2 ORDER BY COALESCE(posted_at, first_seen) DESC LIMIT 8`).bind(today, since.slice(0, 10)).all()).results || [];
      const cr = (await env.BIZDB.prepare(`SELECT source, COUNT(*) n FROM grants WHERE ${OPEN} GROUP BY source`).bind(today).all()).results || [];
      counts = Object.fromEntries(cr.map((r) => [r.source, r.n]));
    }
  } catch { /* 표가 아직 없으면 빈 화면 */ }
  const at = await lastRun(env);

  const qs = (o) => { const p = new URLSearchParams(); const v = { q, field, region, src, sort, ...o }; for (const [k, x] of Object.entries(v)) if (x && !(k === 'sort' && x === 'deadline') && !(k === 'page' && x === 1)) p.set(k, x); const s = p.toString(); return s ? `${BASE}?${s}` : BASE; };
  const chips = ['', ...FIELDS].map((f) => `<a class="gr-chip${f === field ? ' on' : ''}" href="${qs({ field: f, page: 1 })}">${f || '전체'}</a>`).join('');
  const form = `<form class="gr-filter" method="get" action="${BASE}" role="search">
    <input type="search" name="q" value="${esc(q)}" placeholder="사업명·기관·대상 검색 (예: 청년, 스마트상점, 수출바우처)" aria-label="지원사업 검색" />
    <select name="region" aria-label="지역"><option value="">전체 지역</option>${REGIONS.map((r) => `<option${r === region ? ' selected' : ''}>${r}</option>`).join('')}</select>
    <select name="src" aria-label="출처"><option value="">공고(기업마당·K-Startup)</option><option value="bizinfo"${src === 'bizinfo' ? ' selected' : ''}>기업마당만</option><option value="kstartup"${src === 'kstartup' ? ' selected' : ''}>K-Startup만</option><option value="gov24"${src === 'gov24' ? ' selected' : ''}>보조금24(상시 지원)</option></select>
    <select name="sort" aria-label="정렬"><option value="deadline">마감 임박순</option><option value="new"${sort === 'new' ? ' selected' : ''}>새로 올라온 순</option></select>
    ${field ? `<input type="hidden" name="field" value="${esc(field)}" />` : ''}
    <button type="submit">찾기</button>
  </form><div class="gr-chips" aria-label="분야">${chips}</div>`;
  const sec = (title, list, more) => (list.length ? `<section class="gr-sec"><div class="gr-sec-h"><h2>${title}</h2>${more || ''}</div><ul class="gr-list">${list.map((g) => card(g, today)).join('')}</ul></section>` : '');
  const pages = Math.ceil(total / per);
  const pager = pages > 1 ? `<nav class="gr-pager" aria-label="페이지">${page > 1 ? `<a href="${qs({ page: page - 1 })}">← 이전</a>` : '<span></span>'}<span>${page} / ${pages}</span>${page < pages ? `<a href="${qs({ page: page + 1 })}">다음 →</a>` : '<span></span>'}</nav>` : '';
  const listTitle = filtered ? `조건에 맞는 공고 ${total.toLocaleString('ko-KR')}건` : `지금 신청할 수 있는 공고 ${total.toLocaleString('ko-KR')}건 (마감 임박순)`;
  const intro = `중소벤처기업부 기업마당, 창업진흥원 K-Startup, 행정안전부 보조금24의 공식 공개 자료를 매시간 모아 <b>마감이 가까운 순서</b>로 정리합니다. 공고마다 신청 기간·대상·방법을 한눈에 보고 원문 공고로 바로 이동할 수 있습니다.`;
  const body = `<div class="bh-wrap gr-page">${crumbHtml([['홈', '/'], ['정부지원금', '/support/'], ['지원사업 공고', BASE]])}
  <header class="gr-head"><span class="mz-eyebrow">GOVERNMENT SUPPORT</span><h1>정부 지원사업 공고 모음</h1><p>${intro}</p>
  <p class="gr-stat">${[['bizinfo', '기업마당'], ['kstartup', 'K-Startup'], ['gov24', '보조금24 사업자 대상']].filter(([k]) => counts[k]).map(([k, l]) => `${l} ${counts[k].toLocaleString('ko-KR')}건`).concat(at ? [`업데이트 ${esc(at)} (한국 시각)`] : []).join(' · ')}</p></header>
  ${form}
  ${filtered ? '' : sec('🔥 이번 주 마감', hot, `<a href="${qs({ sort: 'deadline' })}#all">전체 보기 →</a>`)}
  ${filtered ? '' : sec('🆕 새로 올라온 공고', fresh, `<a href="${qs({ sort: 'new' })}">최신순 전체 →</a>`)}
  <section class="gr-sec" id="all"><div class="gr-sec-h"><h2>${listTitle}</h2></div>${rows.length ? `<ul class="gr-list">${rows.map((g) => card(g, today)).join('')}</ul>` : '<p class="gr-empty">조건에 맞는 공고가 없습니다. 검색어를 줄이거나 지역·분야를 바꿔 보세요.</p>'}${pager}</section>
  <section class="gr-sec gr-guide"><h2>신청 전에 같이 보면 좋은 글</h2><ul>${[...GUIDES.금융.slice(0, 2), ...GUIDES.창업.slice(0, 1), ...GUIDES.경영.slice(0, 1), ...GUIDES.내수].map(([t, u]) => `<li><a href="${u}">${esc(t)}</a></li>`).join('')}</ul></section>
  <p class="gr-note">출처: ${Object.values(SRC).map((s) => `<a href="${s.home}" target="_blank" rel="noopener nofollow">${esc(s.org)}</a>`).join(', ')} 공개 자료(API). 비즈헬프는 공고를 모아 보여 줄 뿐 접수·선정에 관여하지 않습니다. 예산 소진·조기 마감·변경 공고가 있을 수 있으니 신청 전 반드시 원문 공고를 확인하세요.</p>
  </div>`;
  const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', name: '지금 신청할 수 있는 정부 지원사업 공고', numberOfItems: rows.length, itemListElement: rows.slice(0, 30).map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${pathOf(g)}`, name: g.title })) };
  const head = ldScript(crumbLd([['홈', '/'], ['정부지원금', '/support/'], ['지원사업 공고', BASE]])) + (filtered ? '' : ldScript(itemList));
  const title = field ? `${field} 분야 정부 지원사업 공고 (마감 임박순) | 비즈헬프` : '정부 지원사업 공고 모음 — 소상공인·창업 지원금 마감 임박순 | 비즈헬프';
  const desc = `기업마당·K-Startup·보조금24 공식 자료로 모은 정부 지원사업 공고 ${total.toLocaleString('ko-KR')}건. 정책자금·창업·R&D·인력·수출·지역 지원사업을 마감 임박순으로 보고 신청 대상·기간·방법과 원문 공고를 바로 확인하세요.`;
  // 필터·검색·페이지 화면은 색인하지 않고 기본 목록(분야별은 허용)만 색인
  const indexable = !(q || region || src || sort === 'new' || page > 1);
  return html(fill(await shellOf(env, request), { title, desc, path: field && indexable ? `${BASE}?field=${encodeURIComponent(field)}` : BASE, robots: indexable ? 'index, follow' : 'noindex, follow', head, body }));
}

// ---------- 상세 ----------
async function detailPage(env, request, id) {
  let g = null;
  try { g = await env.BIZDB.prepare('SELECT * FROM grants WHERE id = ?').bind(id).first(); } catch { g = null; }
  if (!g) return null;
  const today = kstToday();
  const st = stateOf(g, today);
  const path = pathOf(g);
  const s = SRC[g.source] || SRC.bizinfo;
  let tags = []; try { tags = JSON.parse(g.tags || '[]'); } catch { /* 무시 */ }
  const related = (await env.BIZDB.prepare(`SELECT id, source, title, org, exec_org, field, region, period_text, start_date, end_date, first_seen FROM grants WHERE ${OPEN} AND field = ?2 AND id != ?3 AND source != 'gov24' ORDER BY CASE WHEN end_date IS NULL THEN 1 ELSE 0 END, end_date ASC LIMIT 6`).bind(today, g.field || '기타', g.id).all().catch(() => ({ results: [] }))).results || [];
  const row = (k, v) => (v ? `<tr><th scope="row">${k}</th><td>${v}</td></tr>` : '');
  const ended = st.key === 'closed';
  const oldEnded = ended && daysTo(g.end_date, today) < -14;
  const faq = [
    [`${g.title} 신청 기간은 언제인가요?`, g.start_date || g.end_date ? `${periodOf(g)}입니다.${g.end_date ? ` 마감일은 ${fmt(g.end_date)}이며` : ''} 예산이 먼저 소진되면 일찍 마감될 수 있으니 원문 공고를 확인하세요.` : `원문 표기는 "${g.period_text || '공고문 확인'}"입니다. 상시 접수이거나 예산 소진 시 마감되는 사업이 많으니 원문을 확인하세요.`],
    g.target && [`누가 신청할 수 있나요?`, g.target.replace(/\s+/g, ' ').slice(0, 300)],
    [`어디서 신청하나요?`, `${g.apply_url ? `온라인 신청 주소(${g.apply_url})` : '원문 공고에 안내된 접수처'}에서 신청합니다.${g.how_to ? ` 신청 방법: ${g.how_to.replace(/\s+/g, ' ').slice(0, 200)}` : ''} 원문 공고: ${g.source_url}`],
  ].filter(Boolean);
  const guides = GUIDES[g.field] || GUIDES.기타;
  const body = `<div class="bh-wrap gr-page">${crumbHtml([['홈', '/'], ['정부지원금', '/support/'], ['지원사업 공고', BASE], [g.title.length > 28 ? `${g.title.slice(0, 28)}…` : g.title, path]])}
  <article class="gr-detail">
    <header class="gr-dhead">
      <div class="gr-badges"><span class="gr-dd ${st.cls}">${esc(st.label)}</span><span class="gr-tag">${esc(g.field || '기타')}</span><span class="gr-tag">${esc(g.region || '전국')}</span><span class="gr-tag">${esc(s.label)}</span></div>
      <h1>${esc(g.title)}</h1>
      <p class="gr-lead">${esc(g.org || '')}${g.exec_org && g.exec_org !== g.org ? ` · 수행 ${esc(g.exec_org)}` : ''} · 신청 ${esc(periodOf(g))}</p>
      ${ended ? '<p class="gr-closed">이 공고는 신청 기간이 끝났습니다. 같은 분야의 진행 중인 공고를 아래에서 확인하세요.</p>' : ''}
      <div class="gr-cta">${g.apply_url && !ended ? `<a class="bh-btn accent" href="${esc(g.apply_url)}" target="_blank" rel="noopener nofollow">온라인 신청하기 ↗</a>` : ''}<a class="bh-btn ghost" href="${esc(g.source_url)}" target="_blank" rel="noopener nofollow">원문 공고 보기 (${esc(s.label)}) ↗</a></div>
    </header>
    <section class="gr-box"><h2>한눈에 보기</h2><table class="gr-tbl"><tbody>
      ${row('신청 기간', `${esc(periodOf(g))}${g.end_date && !ended ? ` <b class="gr-dd ${st.cls}">${esc(st.label)}</b>` : ''}`)}
      ${row('지원 대상', g.target ? nl2p(g.target) : '')}
      ${row('분야 · 지역', `${esc(g.field || '기타')} · ${esc(g.region || '전국')}`)}
      ${row('소관 기관', esc(g.org))}
      ${row('수행 · 접수 기관', g.exec_org && g.exec_org !== g.org ? esc(g.exec_org) : '')}
      ${row('문의', esc(g.contact))}
    </tbody></table></section>
    ${g.summary ? `<section class="gr-box"><h2>사업 내용</h2>${nl2p(g.summary)}</section>` : ''}
    ${g.how_to ? `<section class="gr-box"><h2>신청 방법 · 제출 서류</h2>${nl2p(g.how_to)}</section>` : ''}
    <section class="gr-box gr-check"><h2>신청 전 확인할 것</h2><ul>
      <li>원문 공고의 <b>지원 제외 대상</b>(휴·폐업, 세금 체납, 중복 수혜 등)에 해당하지 않는지 먼저 봅니다.</li>
      <li>사업자등록증명·부가세 과세표준증명·4대보험 가입자 명부 등 기본 서류는 홈택스·정부24에서 미리 발급해 둡니다.</li>
      <li>마감일 당일은 접수 시스템이 몰리니 하루 이틀 먼저 제출하고, 예산 소진 시 조기 마감될 수 있습니다.</li>
      ${g.field === '금융' ? '<li>정책자금은 신용점수·업력·매출 기준과 보증 심사가 있습니다. <a href="/support/policy-fund-rejection-reasons/">거절되는 이유</a>를 먼저 확인하세요.</li>' : ''}
      ${g.field === '창업' ? '<li>예비창업자 공고는 신청일 기준 사업자등록이 없어야 하는 경우가 많습니다. 등록 시점을 공고와 맞추세요.</li>' : ''}
    </ul></section>
    <section class="gr-box gr-faq"><h2>자주 묻는 질문</h2>${faq.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
    ${tags.length ? `<p class="gr-tags">${tags.map((t) => `<span>#${esc(t)}</span>`).join(' ')}</p>` : ''}
    <section class="gr-box"><h2>함께 보면 좋은 비즈헬프 가이드</h2><ul>${guides.map(([t, u]) => `<li><a href="${u}">${esc(t)}</a></li>`).join('')}<li><a href="${BASE}?field=${encodeURIComponent(g.field || '기타')}">${esc(g.field || '기타')} 분야 공고 전체 보기</a></li></ul></section>
    <p class="gr-note">출처: <a href="${esc(g.source_url)}" target="_blank" rel="noopener nofollow">${esc(s.org)}</a> 공개 자료(공고 등록 ${esc(fmt(g.posted_at) || '-')}, 비즈헬프 수집 ${esc(g.updated_at || g.first_seen || '')}). 내용은 원문을 요약·재구성한 것이며 변경 공고가 있을 수 있습니다. 신청 자격과 일정은 반드시 원문 공고와 담당 기관에 확인하세요.</p>
  </article>
  ${related.length ? `<section class="gr-sec"><div class="gr-sec-h"><h2>같은 분야 진행 중인 공고</h2><a href="${BASE}?field=${encodeURIComponent(g.field || '기타')}">더 보기 →</a></div><ul class="gr-list">${related.map((x) => card(x, today)).join('')}</ul></section>` : ''}
  </div>`;
  const ld = [
    crumbLd([['홈', '/'], ['정부지원금', '/support/'], ['지원사업 공고', BASE], [g.title, path]]),
    {
      '@context': 'https://schema.org',
      '@type': 'GovernmentService',
      '@id': `${SITE}${path}#service`,
      name: g.title,
      description: (g.summary || g.target || g.title).replace(/\s+/g, ' ').slice(0, 300),
      url: `${SITE}${path}`,
      serviceType: `${g.field || '기타'} 지원사업`,
      areaServed: { '@type': 'AdministrativeArea', name: g.region === '전국' || !g.region ? '대한민국' : g.region },
      provider: { '@type': 'GovernmentOrganization', name: g.org || s.org },
      ...(g.exec_org && g.exec_org !== g.org ? { serviceOperator: { '@type': 'Organization', name: g.exec_org } } : {}),
      audience: { '@type': 'BusinessAudience', audienceType: (g.target || '중소기업·소상공인').replace(/\s+/g, ' ').slice(0, 120) },
      availableChannel: { '@type': 'ServiceChannel', serviceUrl: g.apply_url || g.source_url, name: s.label },
      isRelatedTo: { '@type': 'WebPage', url: g.source_url },
      ...(g.start_date || g.end_date ? { hoursAvailable: { '@type': 'OpeningHoursSpecification', ...(g.start_date ? { validFrom: g.start_date } : {}), ...(g.end_date ? { validThrough: g.end_date } : {}) } } : {}),
      inLanguage: 'ko-KR',
      dateModified: g.updated_at ? `${g.updated_at.replace(' ', 'T')}:00+09:00` : undefined,
      publisher: orgRef(),
    },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const desc = `${g.org ? `${g.org} ` : ''}${g.title}: 신청 ${periodOf(g)}${g.target ? `, 대상 ${g.target.replace(/\s+/g, ' ').slice(0, 60)}` : ''}. 지원 내용·신청 방법·제출 서류와 원문 공고 링크를 정리했습니다.`.slice(0, 160);
  return html(fill(await shellOf(env, request), { title: `${g.title} — 신청 기간·대상·방법${ended ? ' (마감)' : ''} | 비즈헬프`, desc, path, robots: oldEnded ? 'noindex, follow' : 'index, follow', head: ld.map(ldScript).join(''), body }));
}

export async function grantsRoute(request, env) {
  const url = new URL(request.url);
  const p = url.pathname;
  if (!p.startsWith('/support/grants')) return null;
  if (!env.BIZDB) return null;
  if (p === '/support/grants') return Response.redirect(`${url.origin}${BASE}${url.search}`, 301);
  if (p === BASE) return listPage(env, request, url);
  const m = p.match(/^\/support\/grants\/((?:bz|ks|gv)-[A-Za-z0-9_\-]{1,60})\/?$/);
  if (m) {
    if (!p.endsWith('/')) return Response.redirect(`${url.origin}${p}/`, 301);
    const r = await detailPage(env, request, m[1]);
    if (r) return r;
  }
  return null;
}

// 정부지원금 허브·지원금 글에 끼워 넣는 블록 (field 를 주면 그 분야 우선)
export async function grantsBlock(env, { field = '', limit = 6, title = '지금 신청할 수 있는 지원사업' } = {}) {
  if (!env.BIZDB) return '';
  const today = kstToday();
  try {
    const cols = 'id, source, title, org, exec_org, field, region, period_text, start_date, end_date, first_seen';
    let rows = [];
    if (field) rows = (await env.BIZDB.prepare(`SELECT ${cols} FROM grants WHERE end_date >= ?1 AND field = ?2 AND source != 'gov24' ORDER BY end_date ASC LIMIT ?3`).bind(today, field, limit).all()).results || [];
    if (rows.length < limit) {
      const more = (await env.BIZDB.prepare(`SELECT ${cols} FROM grants WHERE end_date >= ?1 AND source != 'gov24' ORDER BY end_date ASC LIMIT ?2`).bind(today, limit * 2).all()).results || [];
      for (const r of more) if (rows.length < limit && !rows.some((x) => x.id === r.id)) rows.push(r);
    }
    if (!rows.length) return '';
    const total = (await env.BIZDB.prepare(`SELECT COUNT(*) n FROM grants WHERE ${OPEN} AND source != 'gov24'`).bind(today).first())?.n || 0;
    return `<section class="gr-slot" aria-label="${esc(title)}"><div class="gr-sec-h"><h2>📢 ${esc(title)}</h2><a href="${BASE}${field ? `?field=${encodeURIComponent(field)}` : ''}">공고 ${total.toLocaleString('ko-KR')}건 전체 보기 →</a></div><ul class="gr-list">${rows.map((g) => card(g, today)).join('')}</ul><p class="gr-note">기업마당·K-Startup 공식 자료 기준, 매시간 업데이트 · 마감 임박순</p></section>`;
  } catch { return ''; }
}

export async function grantsSitemapEntries(env) {
  if (!env.BIZDB) return [];
  const today = kstToday();
  const cut = new Date(Date.parse(`${today}T00:00:00Z`) - 14 * 864e5).toISOString().slice(0, 10);
  const { results } = await env.BIZDB.prepare("SELECT id, updated_at FROM grants WHERE (end_date IS NULL OR end_date >= ?1) ORDER BY updated_at DESC LIMIT 5000").bind(cut).all();
  return [{ loc: `${SITE}${BASE}`, lastmod: today }, ...FIELDS.map((f) => ({ loc: `${SITE}${BASE}?field=${encodeURIComponent(f)}` })), ...(results || []).map((r) => ({ loc: `${SITE}${BASE}${r.id}/`, lastmod: String(r.updated_at || '').slice(0, 10) }))];
}
