// 매거진 화면(워커 SSR): /mag/, /mag/<섹션>/, /mag/industry/<업종>/, /mag/product/<제품>/, /mag/<slug>/
// /mag/ask/(고민 올리기)도 여기서 그린다. 헤더·푸터·스타일은 빌드 때 만든 껍데기(dist/mag/_shell/index.html)를 그대로 쓰고 본문만 채운다.
// 기사 데이터: D1 env.BIZDB mag_articles(status='published'). 글이 적을 때는 기존 실무 가이드(guides.json)로 같은 틀을 채운다.
import { esc, MAG_CATS, MAG_TOP, INDUSTRIES, PRODUCTS, CAT_ALIAS, KINDS, catOf, topOf, inTop, subsOf, kindBadge, askBand, askAfter, toolsFor, toolBox, catArt, frontBlock, FRONT_N, dateLine, sectionBlock, featCard, leadCard, itemListLd, industryTiles, productTiles } from './cards.mjs';
import { isAdmin } from '../admin/auth.mjs';
import { isoKst, robotsFull, keywordsOf, citationsOf, orgRef, editorRef, EDITOR } from '../seo.mjs';

const SITE = 'https://bizhelp.kr';
let SHELL = null;
let GUIDES = null;

async function asset(env, request, p) {
  const r = await env.ASSETS.fetch(new Request(new URL(p, request.url)));
  return r.ok ? r.text() : '';
}
async function shell(env, request) { return SHELL || (SHELL = await asset(env, request, '/mag/_shell/')); }
async function guides(env, request) {
  if (!GUIDES) { try { GUIDES = JSON.parse(await asset(env, request, '/mag/_shell/guides.json')); } catch { GUIDES = []; } }
  return GUIDES;
}

const ldScript = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

function render(tpl, { title, desc, path, og, robots = 'index, follow', head = '', body, ogType = 'website' }) {
  const t = esc(title); const d = esc(desc || '');
  return tpl
    .replaceAll('__MAG_TITLE__', t).replaceAll('__MAG_DESC__', d).replaceAll('__MAG_PATH__', path)
    .replaceAll('__MAG_OG__', og || `${SITE}/assets/images/hero-business-korean.webp`).replaceAll('__MAG_ROBOTS__', robotsFull(robots)).replaceAll('__MAG_OGTYPE__', ogType)
    .replace('<!--MAG_HEAD-->', head).replace('<!--MAG_BODY-->', body);
}

const page = (html, status = 200, extra = {}) => new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', ...extra } });

// D1 행 → 카드 항목
export function rowItem(r) {
  const img = r.hero_image ? (r.hero_image.startsWith('img:') ? `/mag-img/${r.hero_image.slice(4)}` : r.hero_image) : '';
  let kw = [];
  try { kw = JSON.parse(r.keywords || '[]'); } catch { /* 무시 */ }
  return { url: `/mag/${r.slug}/`, title: r.title, dek: r.dek || '', cat: catOf(r.category || r.genre || 'tax').slug, kind: KINDS[r.kind] ? r.kind : 'solve', img, imgAlt: r.hero_alt || r.title, credit: r.hero_credit || '', date: r.published_at || r.created_at, updated: r.updated_at, keywords: kw, artWord: kw[0] || '' };
}

async function published(env, where = '', binds = [], limit = 60) {
  if (!env.BIZDB) return [];
  const q = (cols) => env.BIZDB.prepare(`SELECT ${cols} FROM mag_articles WHERE status='published' ${where} ORDER BY published_at DESC LIMIT ?`).bind(...binds, limit).all();
  const cols = 'slug,title,dek,category,genre,keywords,hero_image,hero_alt,hero_credit,published_at,updated_at,created_at';
  try { return ((await q(`${cols},kind`)).results || []).map(rowItem); } catch { /* 0003(kind) 적용 전이면 kind 없이 */ }
  try { return ((await q(cols)).results || []).map(rowItem); } catch { return []; } // 표가 아직 없으면 빈 목록
}

const crumbLd = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${url}` })) });
const crumb = (list) => `<nav class="mz-crumb" aria-label="현재 위치">${list.map(([n, u], i) => (i < list.length - 1 ? `<a href="${u}">${esc(n)}</a> › ` : `<span>${esc(n)}</span>`)).join('')}</nav>`;

// ---------- 메인(/) 앞면을 발행 기사로 다시 채우기 ----------
export async function magHome(response, env, request) {
  const mine = await published(env, '', [], 80);
  if (!mine.length) return response;
  const g = await guides(env, request);
  const items = [...mine, ...g.filter((x) => !mine.some((m) => m.url === x.url))].slice(0, FRONT_N);
  const used = new Set(items.map((x) => x.url));
  const secs = MAG_TOP.map((c) => { const list = mine.filter((x) => inTop(c.slug, x.cat) && !used.has(x.url)).slice(0, 5); return sectionBlock({ ...c, label: c.full }, list, `/mag/${c.slug}/`); }).join('');
  const ymd = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const todayN = mine.filter((x) => String(x.date || '').startsWith(ymd)).length;
  return new HTMLRewriter()
    .on('[data-nr-date]', { element(e) { e.setInnerContent(dateLine(todayN), { html: true }); } })
    .on('[data-mag-front]', { element(e) { e.setInnerContent(frontBlock(items), { html: true }); } })
    .on('[data-mag-secs]', { element(e) { if (secs) { e.setAttribute('class', 'mz-secs mz-secs-top'); e.setInnerContent(secs, { html: true }); } } })
    .transform(response);
}

// ---------- 사이트맵 ----------
export async function magSitemapEntries(env) {
  const rows = await published(env, '', [], 1000);
  const fixed = ['/mag/', '/mag/ask/', ...MAG_CATS.map((c) => `/mag/${c.slug}/`), ...INDUSTRIES.map((x) => `/mag/industry/${x.slug}/`), ...PRODUCTS.map((x) => `/mag/product/${x.slug}/`)].map((loc) => ({ loc: `${SITE}${loc}` }));
  return [...fixed, ...rows.map((r) => ({ loc: `${SITE}${r.url}`, lastmod: String(r.updated || r.date || '').slice(0, 10) }))];
}

// ---------- 라우터 ----------
export async function magRoute(request, env) {
  const url = new URL(request.url);
  const p = url.pathname;
  if (!p.startsWith('/mag/') && p !== '/mag') return null;
  if (p === '/mag') return Response.redirect(`${url.origin}/mag/`, 301);
  if (p.startsWith('/mag/_shell')) return new Response('Not found', { status: 404 });
  if (!p.endsWith('/')) return Response.redirect(`${url.origin}${p}/${url.search}`, 301);
  const tpl = await shell(env, request);
  if (!tpl) return null;
  const parts = p.split('/').filter(Boolean); // ['mag', ...]
  if (parts.length === 1) return listAll(tpl, env, request);
  if (parts.length === 2 && CAT_ALIAS[parts[1]]) return Response.redirect(`${url.origin}/mag/${CAT_ALIAS[parts[1]]}/`, 301);
  if (parts.length === 2 && parts[1] === 'ask') return askPage(tpl);
  if (parts.length === 2 && MAG_CATS.some((c) => c.slug === parts[1])) return section(tpl, env, request, catOf(parts[1]));
  if (parts.length === 3 && parts[1] === 'industry') { const ind = INDUSTRIES.find((x) => x.slug === parts[2]); if (ind) return hub(tpl, env, request, 'industry', ind); }
  if (parts.length === 3 && parts[1] === 'product') { const pr = PRODUCTS.find((x) => x.slug === parts[2]); if (pr) return hub(tpl, env, request, 'product', pr); }
  if (parts.length === 2) return article(tpl, env, request, parts[1], url);
  return null;
}

async function listAll(tpl, env, request) {
  const mine = await published(env, '', [], 40);
  const g = await guides(env, request);
  const all = [...mine, ...g];
  const front = all.slice(0, FRONT_N);
  const used = new Set(front.map((x) => x.url));
  const secs = MAG_TOP.map((c) => { const items = all.filter((x) => inTop(c.slug, x.cat) && !used.has(x.url)).slice(0, 5); items.forEach((x) => used.add(x.url)); return sectionBlock({ ...c, label: c.full }, items, `/mag/${c.slug}/`); }).join('');
  const body = `<div class="bh-wrap mz-home">${crumb([['홈', '/'], ['매거진', '/mag/']])}<h1 class="bh-sr">비즈헬프 매거진</h1><div class="nr-dateline">${dateLine(mine.filter((x) => String(x.date || '').startsWith(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10))).length)}</div><div>${frontBlock(front)}</div><div class="mz-secs mz-secs-top">${secs}</div>${askBand()}</div>`;
  return page(render(tpl, { title: '비즈헬프 매거진 — 사장님의 문제를 어떻게 풀까', desc: '세무·법률·마케팅·정책·경제 흐름까지, 사장님이 부딪힌 문제와 해결 방법을 공식 자료로 확인해 빠르게 나눕니다.', path: '/mag/', head: ldScript(itemListLd(front, '비즈헬프 매거진')) + ldScript(crumbLd([['홈', '/'], ['매거진', '/mag/']])), body }));
}

async function section(tpl, env, request, cat) {
  const mine = (await published(env, '', [], 300)).filter((x) => inTop(cat.slug, x.cat));
  const g = (await guides(env, request)).filter((x) => inTop(cat.slug, x.cat));
  const all = [...mine, ...g];
  const path = `/mag/${cat.slug}/`;
  const subs = subsOf(cat.slug);
  let extra = subs.length ? `<nav class="mz-chips" aria-label="${esc(cat.full)} 하위 섹션">${subs.map((c) => `<a href="/mag/${c.slug}/">${esc(c.label)}</a>`).join('')}</nav>` : '';
  if (cat.slug === 'marketing' || cat.slug === 'industry') extra += `<div class="mz-band">${industryTiles()}</div>`;
  if (cat.slug === 'marketing' || cat.slug === 'product') extra += `<div class="mz-band">${productTiles()}</div>`;
  const fallback = all.length ? '' : `<p class="mz-hub-intro" style="margin-top:20px">이 섹션의 첫 기사를 조사하고 있습니다. 그동안 아래 실무 가이드를 참고하세요.</p>${listGrid((await guides(env, request)).slice(0, 6))}`;
  const body = `<div class="bh-wrap mz-home">${crumb([['홈', '/'], ['매거진', '/mag/'], ...(cat.parent ? [[catOf(cat.parent).full, `/mag/${cat.parent}/`]] : []), [cat.full || cat.label, path]])}
  <header class="mz-band-h"><span class="mz-eyebrow">SECTION</span><h1 style="font-size:32px;margin:4px 0 8px;letter-spacing:-.04em">${esc(cat.full || cat.label)}</h1><p class="mz-hub-intro">${esc(cat.desc)}</p></header>
  ${extra}
  ${all[0] ? `<div style="margin-top:28px">${leadCard(all[0])}</div>` : ''}${listGrid(all.slice(1))}${fallback}${askBand()}</div>`;
  return page(render(tpl, { title: `${cat.full || cat.label} — 비즈헬프 매거진`, desc: cat.desc, path, head: ldScript(itemListLd(all, cat.full || cat.label)) + ldScript(crumbLd([['홈', '/'], ['매거진', '/mag/'], [cat.full || cat.label, path]])), body }));
}

const listGrid = (items) => (items.length ? `<div class="mz-list">${items.map(featCard).join('')}</div>` : '');

async function hub(tpl, env, request, kind, x) {
  const label = kind === 'industry' ? `${x.label} 업종 리포트` : `${x.label} 제품 분석`;
  const path = `/mag/${kind}/${x.slug}/`;
  const mine = (await published(env, 'AND category = ?', [kind], 200)).filter((a) => a.keywords.includes(x.slug) || a.keywords.includes(x.label) || (x.kw || []).some((k) => a.title.includes(k)));
  const g = await guides(env, request);
  const related = g.filter((a) => (x.kw || [x.label]).some((k) => a.title.includes(k) || a.dek.includes(k)));
  const common = related.length ? related : g.filter((a) => a.cat === 'tax' || a.cat === 'startup').slice(0, 6);
  const body = `<div class="bh-wrap mz-home">${crumb([['홈', '/'], ['매거진', '/mag/'], [kind === 'industry' ? '업종 리포트' : '제품 분석', `/mag/${kind}/`], [x.label, path]])}
  <header class="mz-band-h"><span class="mz-eyebrow">${kind === 'industry' ? 'INDUSTRY REPORT' : 'PRODUCT REVIEW'}</span><h1 style="font-size:32px;margin:4px 0 8px;letter-spacing:-.04em">${esc(label)}</h1><p class="mz-hub-intro">${esc(x.lead)}</p></header>
  ${mine.length ? `<div style="margin-top:28px">${leadCard(mine[0])}</div>${listGrid(mine.slice(1))}` : ''}
  <section class="mz-band"><header class="mz-sec-h"><h2>${mine.length ? '함께 보면 좋은 실무 가이드' : `${esc(x.label)} 사장님이 먼저 볼 실무 가이드`}</h2></header>${listGrid(common.slice(0, 6))}</section></div>`;
  return page(render(tpl, { title: `${label} — 비즈헬프 매거진`, desc: x.lead, path, head: ldScript(crumbLd([['홈', '/'], ['매거진', '/mag/'], [label, path]])), body }));
}

// 기사 하단 비즈헬프 웹솔루션(m.bizhelp.kr) 안내. 문구는 확정 가격(개발비 0원, 기본형 월 29,900원·연 304,980원 15% 할인) 그대로만 쓴다.
const CTA_HOOK = {
  marketing: ['리뷰·광고비에만 기대지 않으려면', '손님이 가게 이름을 검색했을 때 메뉴·가격·위치가 한 번에 나오는 우리 가게 홈페이지가 있으면, 배달앱·플레이스 밖에서도 손님이 가게를 찾을 길이 하나 더 생깁니다.'],
  policy: ['지원사업 신청서에 적을 우리 가게 소개, 준비돼 있나요?', '지원사업·정책자금 신청서와 거래처 제안서에 쓸 가게 소개 페이지를 하나 만들어 두면, 매번 사진과 설명을 다시 모을 필요가 없습니다.'],
  economy: ['손님이 줄 때일수록 검색에 잡혀야 합니다', '가게 이름·업종·동네로 검색했을 때 나오는 홈페이지는 광고비 없이 꾸준히 손님을 데려오는 자리입니다.'],
};
const CTA_DEFAULT = ['가게를 검색한 손님이 처음 보는 화면', '메뉴·가격·영업시간·위치를 한 페이지에 정리한 우리 가게 홈페이지가 있으면, 손님이 전화로 묻던 것을 먼저 확인하고 찾아옵니다.'];
function siteCta(top, slug) {
  const [h, p] = CTA_HOOK[top] || CTA_DEFAULT;
  const u = `https://m.bizhelp.kr/?utm_source=bizhelp&utm_medium=mag_cta&utm_campaign=${encodeURIComponent(slug)}`;
  return `<aside class="mz-cta" aria-label="비즈헬프 웹솔루션 안내"><span class="mz-cta-k">비즈헬프 웹솔루션</span><b>${esc(h)}</b><p>${esc(p)}</p><ul><li>개발비 0원 · 기본형 월 29,900원 · 연 304,980원(15% 할인)</li><li>업종별 템플릿 84종에서 직접 골라 시작</li><li>검색에 잡히도록 SEO 기본 설정 포함</li></ul><a class="mz-cta-btn" href="${esc(u)}" data-cta="mag">템플릿 보고 상담 신청하기</a><small>비즈헬프가 직접 운영하는 서비스입니다.</small></aside>`;
}

async function article(tpl, env, request, slug, url) {
  if (!env.BIZDB) return null;
  const preview = url.searchParams.has('preview') && (await isAdmin(request, env));
  let r;
  try { r = await env.BIZDB.prepare(`SELECT * FROM mag_articles WHERE slug = ? ${preview ? '' : "AND status='published'"}`).bind(slug).first(); } catch { r = null; }
  if (!r) return null;
  const it = rowItem(r);
  const cat = catOf(it.cat);
  const path = `/mag/${r.slug}/`;
  let faq = []; let sources = [];
  try { faq = JSON.parse(r.faq || '[]'); } catch { /* 무시 */ }
  try { sources = JSON.parse(r.sources || '[]'); } catch { /* 무시 */ }
  // 소제목에 번호 id 를 붙여 목차를 만든다
  const toc = [];
  const bodyHtml = String(r.body_html || '').replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (m, attrs, inner) => {
    const id = `s${toc.length + 1}`;
    toc.push([id, inner.replace(/<[^>]+>/g, '').trim()]);
    return `<h2 id="${id}"${attrs.replace(/\sid="[^"]*"/, '')}>${inner}</h2>`;
  });
  const text = bodyHtml.replace(/<[^>]+>/g, '');
  const mins = Math.max(2, Math.round(text.length / 550));
  const d = (s) => String(s || '').slice(0, 10).replace(/-/g, '.');
  const hero = it.img
    ? `<figure class="mz-hero"><img src="${esc(it.img)}" alt="${esc(it.imgAlt)}" width="1200" height="675" fetchpriority="high" />${it.credit ? `<figcaption>이미지: ${esc(it.credit)}</figcaption>` : ''}</figure>`
    : `<figure class="mz-hero">${catArt(it.cat, it.artWord, { w: 1200, h: 460 })}</figure>`;
  const rel = (await published(env, 'AND category = ? AND slug != ?', [r.category || it.cat, r.slug], 3));
  // 같은 섹션 글이 모자라면: 같은 분류 실무 가이드 → 키워드가 겹치는 실무 가이드 순으로 채운다
  const gAll = await guides(env, request);
  const kwText = `${r.title} ${it.keywords.join(' ')}`;
  const kwList = it.keywords.flatMap((k) => String(k).split(/\s+/)).filter((w) => w.length >= 2);
  const byCat = gAll.filter((x) => x.cat === it.cat);
  const byKw = gAll.filter((x) => !byCat.includes(x) && kwList.some((w) => `${x.title} ${x.dek}`.includes(w)));
  const relG = [...byCat, ...byKw].slice(0, 3 - Math.min(rel.length, 3));
  const tools = toolsFor(kwText);
  const top = topOf(it.cat);
  const crumbs = [['홈', '/'], ['매거진', '/mag/'], [top.full || top.label, `/mag/${top.slug}/`], ...(cat.parent ? [[cat.label, `/mag/${cat.slug}/`]] : []), [r.title, path]];
  const body = `<article class="mz-art-wrap">
  ${crumb(crumbs)}
  <header class="mz-a-head">${kindBadge(it.kind)}<span class="mz-kick" style="--h:${cat.hue[0]}">${esc(cat.full || cat.label)}</span><h1>${esc(r.title)}</h1>${r.dek ? `<p class="mz-dek">${esc(r.dek)}</p>` : ''}
    <div class="mz-byline"><span>비즈헬프 편집팀</span><span>발행 ${d(r.published_at || r.created_at)}</span>${r.updated_at && r.updated_at !== r.published_at ? `<span>수정 ${d(r.updated_at)}</span>` : ''}<span>${mins}분 읽기</span>${preview && r.status !== 'published' ? '<span style="color:#c2410c;font-weight:800">미리보기(발행 전)</span>' : ''}</div>
  </header>
  ${hero}
  <div class="mz-a-grid">
    <div class="mz-body">
      ${r.dek ? `<div class="mz-sum"><b>한 줄 결론</b><p>${esc(r.dek)}</p></div>` : ''}
      ${bodyHtml}
      ${faq.length ? `<section class="mz-faqs"><h2 id="faq">자주 묻는 질문</h2>${faq.map((f) => `<details open><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>` : ''}
      ${sources.length ? `<section class="mz-src"><h2 id="src">출처와 확인 날짜</h2><ul>${sources.map((s) => `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener nofollow">${esc(s.name || s.url)}</a>` : esc(s.name)}${s.checked ? ` (확인 ${esc(s.checked)})` : ''}</li>`).join('')}</ul></section>` : ''}
      <p class="mz-note">이 글은 공식 자료를 바탕으로 비즈헬프가 다시 조사해 쓴 정보입니다. 제도와 금액은 바뀔 수 있으니 신청 전 해당 기관 공고를 확인하세요.</p>
      ${toolBox(tools)}
      ${siteCta(topOf(it.cat).slug, r.slug)}
      ${askAfter(topOf(it.cat).slug)}
    </div>
    ${toc.length > 1 ? `<aside class="mz-toc" aria-label="목차"><b>이 글의 순서</b><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join('')}${faq.length ? '<li><a href="#faq">자주 묻는 질문</a></li>' : ''}</ol></aside>` : '<span></span>'}
  </div>
  ${rel.length + relG.length ? `<section class="mz-related"><h2>함께 읽으면 좋은 글</h2><div class="mz-rel">${[...rel, ...relG].slice(0, 3).map(featCard).join('')}</div></section>` : ''}
</article>`;
  const ogImg = it.img ? (it.img.startsWith('http') ? it.img : `${SITE}${it.img}`) : undefined;
  const pubAt = r.published_at || r.created_at || '';
  const modAt = r.updated_at || pubAt;
  const tags = keywordsOf(r.title, it.keywords || [], [cat.full || cat.label]);
  const cites = citationsOf(sources);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', '@id': `${SITE}${path}#article`, headline: r.title, description: r.dek || '', datePublished: isoKst(pubAt), dateModified: isoKst(modAt), inLanguage: 'ko-KR', mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE}${path}` }, isPartOf: { '@id': `${SITE}/#website` }, articleSection: cat.full || cat.label, keywords: tags.join(', '), ...(ogImg ? { image: [{ '@type': 'ImageObject', url: ogImg, ...(r.hero_alt ? { caption: r.hero_alt } : {}) }], thumbnailUrl: ogImg } : {}), isAccessibleForFree: true, author: editorRef(), publisher: orgRef(), ...(cites.length ? { citation: cites } : {}), speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.mz-a-head h1', '.mz-a-head .mz-dek'] } },
    crumbLd(crumbs),
    ...(faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
  ];
  const head = ld.map(ldScript).join('') + [
    pubAt ? `<meta property="article:published_time" content="${esc(isoKst(pubAt))}" />` : '',
    modAt ? `<meta property="article:modified_time" content="${esc(isoKst(modAt))}" /><meta property="og:updated_time" content="${esc(isoKst(modAt))}" />` : '',
    `<meta property="article:section" content="${esc(cat.full || cat.label)}" />`,
    `<meta property="article:author" content="${SITE}/about/" />`,
    ...tags.slice(0, 8).map((t) => `<meta property="article:tag" content="${esc(t)}" />`),
    `<meta name="author" content="${EDITOR}" />`,
  ].join('');
  return page(render(tpl, { ogType: 'article', title: `${r.title} | 비즈헬프`, desc: r.dek || r.title, path, og: ogImg, robots: preview && r.status !== 'published' ? 'noindex, nofollow' : 'index, follow', head, body }), 200, preview ? { 'cache-control': 'no-store' } : {});
}

// ---------- 고민 올리기 /mag/ask/ ----------
// 이름·연락처는 받지 않는다. 올라온 고민은 /research '독자 고민' 탭에서 편집팀이 골라 해결 글로 답한다.
function askPage(tpl) {
  const path = '/mag/ask/';
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  const crumbs = [['홈', '/'], ['매거진', '/mag/'], ['고민 올리기', path]];
  const body = `<div class="bh-wrap mz-home mz-ask">${crumb(crumbs)}
  <header class="mz-band-h"><span class="mz-eyebrow">ASK BIZHELP</span><h1 class="mz-ask-h1">가게 운영하다 막힌 문제, 올려 주세요</h1>
  <p class="mz-hub-intro">세금·법률·마케팅·지원금·장사 흐름까지, 사장님이 부딪힌 문제를 편집팀이 공식 자료로 조사해 '해결 노트'로 나눕니다. 비슷한 고민을 가진 다른 사장님에게도 도움이 됩니다.</p></header>
  <div class="mz-ask-grid">
  <form class="mz-ask-form" id="askForm" novalidate>
    <div class="mz-f2"><label>업종<select name="industry" required>${opt('', '골라 주세요')}${INDUSTRIES.map((x) => opt(x.slug, x.label)).join('')}${opt('etc', '기타 업종')}</select></label>
    <label>분야<select name="genre" required>${opt('', '골라 주세요')}${MAG_TOP.map((c) => opt(c.slug, c.full)).join('')}</select></label></div>
    <label>어떤 문제인가요? <small>(20~1000자)</small><textarea name="problem" rows="7" minlength="20" maxlength="1000" required placeholder="예) 배달앱 광고비를 늘렸는데 주문은 그대로입니다. 광고 단가와 주문 수를 어떻게 따져 봐야 할까요?"></textarea></label>
    <label>이미 해 본 것 <small>(선택, 500자까지)</small><textarea name="tried" rows="3" maxlength="500" placeholder="예) 세무서에 전화 문의, 광고 시간대 변경"></textarea></label>
    <input class="mz-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <label class="mz-agree"><input type="checkbox" name="agree" required> 내 고민을 이름 없이 매거진 글의 사례로 다뤄도 됩니다.</label>
    <p class="mz-ask-note">이름·전화번호·사업자번호 같은 개인정보는 적지 마세요. 모든 고민에 답을 드린다고 약속드리기는 어렵습니다.</p>
    <button type="submit" class="mz-ask-btn">고민 보내기</button>
    <p class="mz-ask-msg" id="askMsg" role="status" aria-live="polite"></p>
  </form>
  <aside class="mz-ask-side"><h2>이렇게 답합니다</h2><ol><li><b>문제 정리</b> 같은 고민이 얼마나 많은지 확인합니다.</li><li><b>원인 분석</b> 법령·국세청·공단 자료와 공개 통계로 원인을 짚습니다.</li><li><b>해결 노트</b> 단계·숫자·기한을 넣어 바로 따라 할 수 있게 씁니다.</li></ol><p>먼저 볼 만한 섹션</p><nav class="mz-chips">${MAG_TOP.map((c) => `<a href="/mag/${c.slug}/">${esc(c.full)}</a>`).join('')}</nav></aside>
  </div></div>
<script>
(function(){var f=document.getElementById('askForm'),m=document.getElementById('askMsg');try{var q=new URLSearchParams(location.search);['genre','industry'].forEach(function(k){var v=q.get(k),s=f.elements[k];if(v&&s&&[].some.call(s.options,function(o){return o.value===v}))s.value=v})}catch(_){}f.addEventListener('submit',function(e){e.preventDefault();var d=Object.fromEntries(new FormData(f));d.agree=!!f.agree.checked;
if(!d.industry||!d.genre){m.textContent='업종과 분야를 골라 주세요.';return}if((d.problem||'').trim().length<20){m.textContent='문제를 20자 이상 적어 주세요.';return}if(!d.agree){m.textContent='동의에 체크해 주세요.';return}
var b=f.querySelector('button');b.disabled=true;m.textContent='보내는 중입니다…';
fetch('/api/mag/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json()}).catch(function(){return{ok:false,error:'잠시 후 다시 시도해 주세요.'}}).then(function(j){b.disabled=false;
if(j&&j.ok){f.reset();m.textContent='고민을 받았습니다. 편집팀이 조사해 해결 글로 답합니다(모든 고민에 답을 드리지는 못할 수 있습니다).';m.className='mz-ask-msg ok'}else{m.textContent=(j&&j.error)||'보내지 못했습니다.';m.className='mz-ask-msg err'}})})})();
</script>`;
  return page(render(tpl, { title: '고민 올리기 — 비즈헬프 매거진', desc: '세금·법률·마케팅·지원금, 가게 운영하다 막힌 문제를 올리면 비즈헬프 편집팀이 공식 자료로 조사해 해결 글로 나눕니다.', path, head: ldScript(crumbLd(crumbs)), body }));
}
