// 매거진 화면(워커 SSR): /mag/, /mag/<섹션>/, /mag/industry/<업종>/, /mag/product/<제품>/, /mag/<slug>/
// 헤더·푸터·스타일은 빌드 때 만든 껍데기(dist/mag/_shell/index.html)를 그대로 쓰고 본문만 채운다.
// 기사 데이터: D1 env.BIZDB mag_articles(status='published'). 글이 적을 때는 기존 실무 가이드(guides.json)로 같은 틀을 채운다.
import { esc, MAG_CATS, MAG_TOP, INDUSTRIES, PRODUCTS, catOf, topOf, inTop, catArt, frontBlock, sectionBlock, featCard, leadCard, itemListLd } from './cards.mjs';
import { isAdmin } from '../admin/auth.mjs';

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

function render(tpl, { title, desc, path, og, robots = 'index, follow', head = '', body }) {
  const t = esc(title); const d = esc(desc || '');
  return tpl
    .replaceAll('__MAG_TITLE__', t).replaceAll('__MAG_DESC__', d).replaceAll('__MAG_PATH__', path)
    .replaceAll('__MAG_OG__', og || `${SITE}/assets/images/hero-business-korean.webp`).replaceAll('__MAG_ROBOTS__', robots)
    .replace('<!--MAG_HEAD-->', head).replace('<!--MAG_BODY-->', body);
}

const page = (html, status = 200, extra = {}) => new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', ...extra } });

// D1 행 → 카드 항목
export function rowItem(r) {
  const img = r.hero_image ? (r.hero_image.startsWith('img:') ? `/mag-img/${r.hero_image.slice(4)}` : r.hero_image) : '';
  let kw = [];
  try { kw = JSON.parse(r.keywords || '[]'); } catch { /* 무시 */ }
  return { url: `/mag/${r.slug}/`, title: r.title, dek: r.dek || '', cat: r.category || 'tax', img, imgAlt: r.hero_alt || r.title, credit: r.hero_credit || '', date: r.published_at || r.created_at, updated: r.updated_at, keywords: kw, artWord: kw[0] || '' };
}

async function published(env, where = '', binds = [], limit = 60) {
  if (!env.BIZDB) return [];
  try {
    const { results } = await env.BIZDB.prepare(`SELECT slug,title,dek,category,keywords,hero_image,hero_alt,hero_credit,published_at,updated_at,created_at FROM mag_articles WHERE status='published' ${where} ORDER BY published_at DESC LIMIT ?`).bind(...binds, limit).all();
    return (results || []).map(rowItem);
  } catch { return []; } // 표가 아직 없으면 빈 목록
}

const crumbLd = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${url}` })) });
const crumb = (list) => `<nav class="mz-crumb" aria-label="현재 위치">${list.map(([n, u], i) => (i < list.length - 1 ? `<a href="${u}">${esc(n)}</a> › ` : `<span>${esc(n)}</span>`)).join('')}</nav>`;

// ---------- 메인(/) 앞면을 발행 기사로 다시 채우기 ----------
export async function magHome(response, env, request) {
  const mine = await published(env, '', [], 80);
  if (!mine.length) return response;
  const g = await guides(env, request);
  const items = [...mine, ...g.filter((x) => !mine.some((m) => m.url === x.url))].slice(0, 7);
  const used = new Set(items.map((x) => x.url));
  const secs = MAG_TOP.slice(0, 4).map((c) => { const list = mine.filter((x) => inTop(c.slug, x.cat) && !used.has(x.url)).slice(0, 5); return sectionBlock({ ...c, label: c.full }, list, `/mag/${c.slug}/`); }).join('');
  return new HTMLRewriter()
    .on('[data-mag-front]', { element(e) { e.setInnerContent(frontBlock(items), { html: true }); } })
    .on('[data-mag-secs]', { element(e) { if (secs) { e.setAttribute('class', 'mz-secs mz-secs-top'); e.setInnerContent(secs, { html: true }); } } })
    .transform(response);
}

// ---------- 사이트맵 ----------
export async function magSitemapEntries(env) {
  const rows = await published(env, '', [], 1000);
  const fixed = ['/mag/', ...MAG_CATS.map((c) => `/mag/${c.slug}/`), ...INDUSTRIES.map((x) => `/mag/industry/${x.slug}/`), ...PRODUCTS.map((x) => `/mag/product/${x.slug}/`)].map((loc) => ({ loc: `${SITE}${loc}` }));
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
  const front = all.slice(0, 7);
  const used = new Set(front.map((x) => x.url));
  const secs = MAG_TOP.map((c) => { const items = all.filter((x) => inTop(c.slug, x.cat) && !used.has(x.url)).slice(0, 5); items.forEach((x) => used.add(x.url)); return sectionBlock({ ...c, label: c.full }, items, `/mag/${c.slug}/`); }).join('');
  const body = `<div class="bh-wrap mz-home">${crumb([['홈', '/'], ['매거진', '/mag/']])}<h1 class="bh-sr">비즈헬프 매거진</h1><div>${frontBlock(front)}</div><div class="mz-secs" style="margin-top:36px">${secs}</div></div>`;
  return page(render(tpl, { title: '비즈헬프 매거진 — 사장님이 알아야 할 세금·지원금·업종 이야기', desc: '세무·지원금·노무·창업·업종 리포트·제품 분석까지, 공식 자료로 다시 확인해 쓴 사장님 매거진.', path: '/mag/', head: ldScript(itemListLd(front, '비즈헬프 매거진')) + ldScript(crumbLd([['홈', '/'], ['매거진', '/mag/']])), body }));
}

async function section(tpl, env, request, cat) {
  const mine = (await published(env, '', [], 300)).filter((x) => inTop(cat.slug, x.cat));
  const g = (await guides(env, request)).filter((x) => inTop(cat.slug, x.cat));
  const all = [...mine, ...g];
  const path = `/mag/${cat.slug}/`;
  let extra = '';
  if (cat.slug === 'biz') extra = `<nav class="mz-chips" aria-label="사장님 하위 섹션">${MAG_CATS.filter((c) => c.parent === 'biz').map((c) => `<a href="/mag/${c.slug}/">${esc(c.label)}</a>`).join('')}</nav><div class="mz-band"><div class="mz-ind">${INDUSTRIES.map((x, i) => `<a href="/mag/industry/${x.slug}/" style="--h:${(i * 41 + 18) % 360}"><b>${esc(x.label)}</b><span>${esc(x.lead)}</span></a>`).join('')}</div></div>`;
  if (cat.slug === 'industry') extra = `<div class="mz-band"><div class="mz-ind">${INDUSTRIES.map((x, i) => `<a href="/mag/industry/${x.slug}/" style="--h:${(i * 41 + 18) % 360}"><b>${esc(x.label)}</b><span>${esc(x.lead)}</span></a>`).join('')}</div></div>`;
  if (cat.slug === 'product') extra = `<div class="mz-band"><div class="mz-prod">${PRODUCTS.map((x) => `<a href="/mag/product/${x.slug}/"><b>${esc(x.label)}</b><span>${esc(x.lead)}</span></a>`).join('')}</div></div>`;
  const fallback = all.length ? '' : `<p class="mz-hub-intro" style="margin-top:20px">이 섹션의 첫 기사를 조사하고 있습니다. 그동안 아래 실무 가이드를 참고하세요.</p>${listGrid((await guides(env, request)).slice(0, 6))}`;
  const body = `<div class="bh-wrap mz-home">${crumb([['홈', '/'], ['매거진', '/mag/'], ...(cat.parent ? [[catOf(cat.parent).full, `/mag/${cat.parent}/`]] : []), [cat.full || cat.label, path]])}
  <header class="mz-band-h"><span class="mz-eyebrow">SECTION</span><h1 style="font-size:32px;margin:4px 0 8px;letter-spacing:-.04em">${esc(cat.full || cat.label)}</h1><p class="mz-hub-intro">${esc(cat.desc)}</p></header>
  ${extra}
  ${all[0] ? `<div style="margin-top:28px">${leadCard(all[0])}</div>` : ''}${listGrid(all.slice(1))}${fallback}</div>`;
  return page(render(tpl, { title: `${cat.label} — 비즈헬프 매거진`, desc: cat.desc, path, head: ldScript(itemListLd(all, cat.label)) + ldScript(crumbLd([['홈', '/'], ['매거진', '/mag/'], [cat.label, path]])), body }));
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
  const rel = (await published(env, 'AND category = ? AND slug != ?', [it.cat, r.slug], 3));
  const relG = (await guides(env, request)).filter((x) => x.cat === it.cat).slice(0, 3 - Math.min(rel.length, 3));
  const top = topOf(it.cat);
  const crumbs = [['홈', '/'], ['매거진', '/mag/'], [top.full || top.label, `/mag/${top.slug}/`], ...(cat.parent ? [[cat.label, `/mag/${cat.slug}/`]] : []), [r.title, path]];
  const body = `<article class="mz-art-wrap">
  ${crumb(crumbs)}
  <header class="mz-a-head"><span class="mz-kick" style="--h:${cat.hue[0]}">${esc(cat.label)}</span><h1>${esc(r.title)}</h1>${r.dek ? `<p class="mz-dek">${esc(r.dek)}</p>` : ''}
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
    </div>
    ${toc.length > 1 ? `<aside class="mz-toc" aria-label="목차"><b>이 글의 순서</b><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join('')}${faq.length ? '<li><a href="#faq">자주 묻는 질문</a></li>' : ''}</ol></aside>` : '<span></span>'}
  </div>
  ${rel.length + relG.length ? `<section class="mz-related"><h2>함께 읽으면 좋은 글</h2><div class="mz-rel">${[...rel, ...relG].slice(0, 3).map(featCard).join('')}</div></section>` : ''}
</article>`;
  const ogImg = it.img ? (it.img.startsWith('http') ? it.img : `${SITE}${it.img}`) : undefined;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: r.title, description: r.dek || '', datePublished: r.published_at || r.created_at, dateModified: r.updated_at || r.published_at, inLanguage: 'ko-KR', mainEntityOfPage: `${SITE}${path}`, articleSection: cat.label, keywords: it.keywords.join(', '), ...(ogImg ? { image: [ogImg] } : {}), author: { '@type': 'Organization', name: '비즈헬프 편집팀', url: `${SITE}/about/` }, publisher: { '@type': 'Organization', name: '비즈헬프', url: SITE }, citation: sources.filter((s) => s.url).map((s) => s.url) },
    crumbLd(crumbs),
    ...(faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
  ];
  const head = ld.map(ldScript).join('') + `<meta property="article:published_time" content="${esc(r.published_at || '')}" /><meta property="article:modified_time" content="${esc(r.updated_at || '')}" />`;
  return page(render(tpl, { title: `${r.title} | 비즈헬프`, desc: r.dek || r.title, path, og: ogImg, robots: preview && r.status !== 'published' ? 'noindex, nofollow' : 'index, follow', head, body }), 200, preview ? { 'cache-control': 'no-store' } : {});
}
