import { site, categories, nav } from '../site.config.mjs';
import { articleThumbnail, categoryChip, stepDiagram, checklistDiagram, CATEGORY_STYLE } from './lib/graphics.mjs';

const FONT_LINK =
  '<link rel="stylesheet" as="style" crossorigin href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css" />';

function jsonLdScript(data) {
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

function organizationLd() {
  return {
    '@type': 'Organization',
    '@id': `${site.url}/#organization`,
    name: site.name,
    url: site.url,
    logo: `${site.url}/favicon.svg`,
  };
}

function websiteLd() {
  return {
    '@type': 'WebSite',
    '@id': `${site.url}/#website`,
    name: site.name,
    url: site.url,
    description: site.description,
    inLanguage: 'ko-KR',
    publisher: { '@id': `${site.url}/#organization` },
  };
}

export function breadcrumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: `${site.url}${it.path}`,
    })),
  };
}

function articleLd({ category, article, featuredImg }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.metaDescription,
    image: featuredImg ? [`${site.url}${featuredImg}`] : undefined,
    inLanguage: 'ko-KR',
    datePublished: article.publishDate,
    dateModified: article.publishDate,
    articleSection: category.label,
    author: { '@id': `${site.url}/#organization` },
    publisher: { '@id': `${site.url}/#organization` },
    mainEntityOfPage: `${site.url}/${category.slug}/${article.slug}/`,
  };
}

function head({ title, description, path, ogImage, jsonLd = [] }) {
  const url = `${site.url}${path}`;
  const graph = jsonLdScript({
    '@context': 'https://schema.org',
    '@graph': [organizationLd(), websiteLd()],
  });
  const extra = jsonLd.map((d) => jsonLdScript(d)).join('\n');
  return `<head>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-0GCBH3E0G7"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-0GCBH3E0G7');</script>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<meta name="description" content="${description}" />
<meta name="robots" content="index, follow" />
<meta name="naver-site-verification" content="${site.verification.naver}" />
<meta name="google-site-verification" content="${site.verification.google}" />
<meta name="google-adsense-account" content="${site.verification.adsense}" />
<link rel="canonical" href="${url}" />
<link rel="alternate" type="application/rss+xml" title="${site.name}" href="${site.url}/rss.xml" />
<meta name="theme-color" content="${site.themeColor}" />
<meta property="og:type" content="website" />
<meta property="og:locale" content="ko_KR" />
<meta property="og:site_name" content="${site.name}" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:url" content="${url}" />
${ogImage ? `<meta property="og:image" content="${ogImage}" />` : ''}
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
${FONT_LINK}
<link rel="stylesheet" href="/assets/site.css" />
${graph}
${extra}
</head>`;
}

function header(activePath) {
  const items = nav
    .map((n) => {
      const classes = [activePath.startsWith(n.href) ? 'active' : '', n.featured ? 'featured' : '']
        .filter(Boolean)
        .join(' ');
      const externalAttrs = n.external ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${n.href}"${classes ? ` class="${classes}"` : ''}${externalAttrs}>${n.label}</a>`;
    })
    .join('');
  return `<header class="site-header">
  <div class="wrap bar">
    <a href="/" class="brand">비즈<span>헬프</span><span class="tagline">사업자를 위한 실무 가이드</span></a>
    <nav class="main-nav">${items}</nav>
  </div>
</header>`;
}

function footer() {
  const catLinks = categories.map((c) => `<li><a href="/${c.slug}/">${c.label}</a></li>`).join('');
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <h4>비즈헬프</h4>
      <p>사업자등록, 세무회계, 4대보험, 정부지원금, 사업자통장·카드까지 — 소상공인이 실제로 부딪히는 절차를 실무 기준으로 정리합니다.</p>
    </div>
    <div>
      <h4>카테고리</h4>
      <ul>${catLinks}</ul>
    </div>
    <div>
      <h4>안내</h4>
      <ul>
        <li><a href="/about/">소개</a></li>
        <li><a href="/contact/">문의</a></li>
        <li><a href="/privacy/">개인정보처리방침</a></li>
        <li><a href="/terms/">이용약관</a></li>
      </ul>
    </div>
  </div>
  <div class="footer-bottom">© 2026 ${site.name} · 이 사이트의 정보는 일반적인 안내이며 법률·세무 자문을 대신하지 않습니다.</div>
</footer>`;
}

function layout({ title, description, path, body, ogImage, jsonLd }) {
  return `<!doctype html>
<html lang="${site.locale}">
${head({ title, description, path, ogImage, jsonLd })}
<body>
${header(path)}
${body}
${footer()}
</body>
</html>`;
}

function fmtDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${y}.${m}.${d}`;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function accentOf(categorySlug) {
  return (CATEGORY_STYLE[categorySlug] || CATEGORY_STYLE.register).accent;
}

export const CATEGORY_IMAGES = {
  register: '/assets/images/cat-register.jpg',
  tax: '/assets/images/cat-tax.jpg',
  insurance: '/assets/images/cat-insurance.jpg',
  support: '/assets/images/cat-support.jpg',
  bank: '/assets/images/cat-bank.jpg',
};

export const TOPIC_IMAGES_POOL = {
  register: [
    '/assets/images/cat-register.jpg',
    '/assets/images/topic-consulting.jpg',
    '/assets/images/topic-store-opening.jpg',
  ],
  tax: [
    '/assets/images/cat-tax.jpg',
    '/assets/images/topic-tax-invoice.jpg',
    '/assets/images/topic-consulting.jpg',
  ],
  insurance: [
    '/assets/images/cat-insurance.jpg',
    '/assets/images/topic-consulting.jpg',
  ],
  support: [
    '/assets/images/cat-support.jpg',
    '/assets/images/topic-policy-fund.jpg',
    '/assets/images/topic-consulting.jpg',
  ],
  bank: [
    '/assets/images/cat-bank.jpg',
    '/assets/images/topic-policy-fund.jpg',
    '/assets/images/topic-store-opening.jpg',
  ],
};

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

export function getArticleThumbnail(article) {
  const cat = article.category || 'register';
  const pool = TOPIC_IMAGES_POOL[cat] || [CATEGORY_IMAGES[cat] || '/assets/images/hero-business-korean.jpg'];
  const h = hashString(article.slug || article.title || '');
  return pool[h % pool.length];
}

export function getArticleBodyImage(article) {
  const cat = article.category || 'register';
  const pool = TOPIC_IMAGES_POOL[cat] || [];
  const h = hashString(article.slug || article.title || '');
  if (pool.length > 1) {
    return pool[(h + 1) % pool.length];
  }
  return pool[0] || '/assets/images/hero-business-korean.jpg';
}

function articleRow(a, catSlug, catLabel) {
  const href = `/${catSlug}/${a.slug}/`;
  const thumbSrc = getArticleThumbnail(a);
  return `<div class="article-row">
        <a href="${href}" class="row-thumb" aria-hidden="true" tabindex="-1">
          <img src="${thumbSrc}" alt="${escapeHtml(a.title)}" class="row-thumb-img" loading="lazy" />
        </a>
        <div class="body">
          <span class="cat-label" style="color:${accentOf(catSlug)}">${catLabel}</span>
          <a href="${href}"><h3>${a.title}</h3></a>
          <p>${a.summary}</p>
        </div>
        <div class="meta">${fmtDate(a.publishDate)}</div>
      </div>`;
}

export function homePage({ latest }) {
  const catCards = categories
    .map(
      (c, i) => `<a class="cat-card" href="/${c.slug}/">
        <div class="cat-card-thumb">
          <img src="${CATEGORY_IMAGES[c.slug] || '/assets/images/hero-business-korean.jpg'}" alt="${c.label} 실무 가이드" loading="lazy" />
        </div>
        <div class="cat-card-body">
          <div class="num">0${i + 1}</div>
          <h3>${c.label}</h3>
          <p>${c.shortDesc}</p>
        </div>
      </a>`
    )
    .join('');

  const rows = latest.map((a) => articleRow(a, a.category, a.categoryLabel)).join('');

  const body = `<section class="hero">
    <div class="wrap">
      <div class="hero-inner">
        <div class="hero-copy">
          <div class="hero-eyebrow">BIZHELP · 사업자 실무 가이드</div>
          <h1>사업자등록부터 세무·4대보험·정부지원금까지,<br />처음 겪는 절차를 순서대로 정리합니다.</h1>
          <p>소상공인·1인사업자가 사업을 시작하고 운영하며 실제로 마주치는 행정·세무 절차를 공식 출처 기준으로 확인해 씁니다.</p>
        </div>
        <div class="hero-photo-wrap">
          <img src="/assets/images/hero-business-korean.jpg" alt="소상공인 창업 실무 가이드" class="hero-photo" />
          <div class="hero-photo-badge">소상공인·1인사업자 맞춤 안내</div>
        </div>
        <a class="landing-cta" href="https://landing.bizhelp.kr" target="_blank" rel="noopener noreferrer">
          <span class="landing-cta-label">사업을 더 잘 소개하고 싶다면</span>
          <strong>사업소개페이지 제작</strong>
          <span class="landing-cta-action">지금 만들기 <span aria-hidden="true">→</span></span>
        </a>
      </div>
    </div>
  </section>
  <div class="wrap">
    <div class="cat-grid">${catCards}</div>
    <div class="section-head">
      <h2>최근 올라온 글</h2>
    </div>
    <div class="article-list">${rows}</div>
  </div>`;

  return layout({
    title: site.title,
    description: site.description,
    path: '/',
    body,
    ogImage: `${site.url}/assets/images/hero-business-korean.jpg`,
  });
}

export function categoryPage({ category, articles }) {
  const rows = articles.map((a) => articleRow(a, category.slug, category.label)).join('');
  const catImg = CATEGORY_IMAGES[category.slug] || '/assets/images/hero-business-korean.jpg';

  const body = `<div class="wrap">
    <div class="category-banner">
      <div class="category-banner-copy">
        <div class="category-badge">카테고리 실무 가이드</div>
        <h2>${category.label}</h2>
        <p>${category.shortDesc}</p>
        <div class="category-meta-info">공식 기관 검증 가이드 · 총 ${articles.length}편</div>
      </div>
      <div class="category-banner-thumb">
        <img src="${catImg}" alt="${category.label} 실무 안내" class="category-banner-img" />
      </div>
    </div>
    <div class="section-head" style="margin-top:36px;">
      <h2>${category.label} 전체 글</h2>
      <a href="/">전체 카테고리 →</a>
    </div>
    <div class="article-list">${rows}</div>
  </div>`;

  return layout({
    title: `${category.label} | ${site.name}`,
    description: `${category.shortDesc} — ${site.name}`,
    path: `/${category.slug}/`,
    body,
    ogImage: `${site.url}${catImg}`,
    jsonLd: [
      breadcrumbLd([
        { name: '홈', path: '/' },
        { name: category.label, path: `/${category.slug}/` },
      ]),
    ],
  });
}

function checklistHtml(items, accent) {
  if (!items?.length) return '';
  const rows = items
    .map(
      (it) => `<li>
      <span class="check-icon" style="color:${accent};">
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="10" cy="10" r="8.5"/>
          <path d="M6 10l3 3 5-5.5"/>
        </svg>
      </span>
      <span class="check-text">${escapeHtml(it)}</span>
    </li>`
    )
    .join('');
  return `<ul class="checklist-items">${rows}</ul>`;
}

export function articlePage({ category, article, related }) {
  const featuredImg = getArticleThumbnail(article);
  const inbodyImg = getArticleBodyImage(article);

  // 본문 중간 섹션 뒤에 관련 한국인 실무 사진 삽입
  const sectionMidIndex = Math.max(1, Math.floor(article.sections.length / 2));
  const sections = article.sections
    .map((s, idx) => {
      const sectionHtml = `<h2>${s.heading}</h2>\n${s.bodyHtml}`;
      if (idx === sectionMidIndex - 1 && inbodyImg) {
        const photoBlock = `<figure class="inbody-photo-figure">
          <img src="${inbodyImg}" alt="${escapeHtml(article.title)} 실무 진행 안내" loading="lazy" />
          <figcaption>▲ ${escapeHtml(category.label)} 실무 현장 · ${escapeHtml(s.heading)} 관련 공식 절차 확인 및 서류 준비</figcaption>
        </figure>`;
        return sectionHtml + '\n' + photoBlock;
      }
      return sectionHtml;
    })
    .join('\n');

  const sources = (article.sources || []).map((s) => `<li>${s}</li>`).join('');

  const accent = accentOf(category.slug);
  const stepFigure = article.sections?.length
    ? stepDiagram({ steps: article.sections.map((s) => s.heading), accent })
    : '';
  const checklistBlock = checklistHtml(article.checklist, accent);
  const videoBlock = article.youtube
    ? `<figure class="video-figure">
          <figcaption>참고 영상</figcaption>
          <div class="video-embed">
            <iframe src="https://www.youtube-nocookie.com/embed/${escapeHtml(article.youtube.videoId)}" title="${escapeHtml(article.youtube.videoTitle)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
          </div>
          <p class="video-credit">${escapeHtml(article.youtube.videoTitle)}${article.youtube.channel ? ' · ' + escapeHtml(article.youtube.channel) : ''} — <a href="${article.youtube.url}" target="_blank" rel="noopener">원본 영상 보기</a></p>
        </figure>`
    : '';

  // 연관 글은 카테고리를 가리지 않고 뽑히므로 각 글 자신의 카테고리로 링크·라벨을 만든다.
  const relatedRows = related.map((a) => articleRow(a, a.category, a.categoryLabel)).join('');

  const body = `<div class="wrap">
    <div class="article-head">
      <div class="crumb"><a href="/${category.slug}/">${category.label}</a> / ${article.title}</div>
      <h1>${article.title}</h1>
      <p class="summary">${article.summary}</p>
      <div class="article-meta-row">
        <span>발행일 ${fmtDate(article.publishDate)}</span>
        <span>비즈헬프 편집부</span>
      </div>
    </div>
    <div class="article-featured-wrap">
      <figure class="article-featured-media">
        <img src="${featuredImg}" alt="${escapeHtml(article.title)}" class="featured-img" />
        <figcaption>▲ 비즈헬프 소상공인 실무 가이드 · ${escapeHtml(category.label)} : ${escapeHtml(article.title)}</figcaption>
      </figure>
    </div>
    <div class="article-layout">
      <div class="article-body">
        ${
          stepFigure
            ? `<figure class="diagram-figure"><figcaption>한눈에 보는 절차</figcaption>${stepFigure}</figure>`
            : ''
        }
        ${sections}
        ${videoBlock}
        <div class="disclaimer">
          <strong>안내</strong>
          ${article.disclaimer}
        </div>
      </div>
      <aside class="sidebar">
        <div class="box">
          <p class="box-title" style="color:${accent};">바로 확인할 것</p>
          ${checklistBlock}
        </div>
        <div class="box">
          <p class="box-title" style="color:${accent};">참고한 공식 출처</p>
          <ul class="sources-list">${sources}</ul>
        </div>
      </aside>
    </div>
    ${
      related.length
        ? `<div class="section-head"><h2>이어서 볼 글</h2></div><div class="article-list">${relatedRows}</div>`
        : ''
    }
  </div>`;

  return layout({
    title: `${article.title} | ${site.name}`,
    description: article.metaDescription,
    path: `/${category.slug}/${article.slug}/`,
    body,
    ogImage: `${site.url}${featuredImg}`,
    jsonLd: [
      breadcrumbLd([
        { name: '홈', path: '/' },
        { name: category.label, path: `/${category.slug}/` },
        { name: article.title, path: `/${category.slug}/${article.slug}/` },
      ]),
      articleLd({ category, article, featuredImg }),
    ],
  });
}

export function staticPage({ title, description, path, heading, html }) {
  const body = `<div class="wrap"><div class="page">
    <h1>${heading}</h1>
    ${html}
  </div></div>`;
  return layout({ title: `${title} | ${site.name}`, description, path, body });
}

export function notFoundPage() {
  const body = `<div class="wrap"><div class="not-found">
    <h1>404</h1>
    <p>찾으시는 페이지가 없습니다. <a href="/" style="color:var(--accent);font-weight:600;">홈으로 돌아가기</a></p>
  </div></div>`;
  return layout({ title: `페이지를 찾을 수 없습니다 | ${site.name}`, description: site.description, path: '/404', body });
}
