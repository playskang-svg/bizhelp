import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, categories, nav, automationService, serviceBarSlides } from '../site.config.mjs';
import { articleThumbnail, categoryChip, stepDiagram, checklistDiagram, CATEGORY_STYLE } from './lib/graphics.mjs';
import { sns } from '../data/sns.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rawCss = fs.readFileSync(path.resolve(__dirname, '../assets/site.css'), 'utf8');
// 글별 SNS 공유 카드(scripts/build-og.mjs 생성) — 없으면 대표 사진으로 대체
const ogCards = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/og.json'), 'utf8'));
const snsCard = Object.fromEntries(sns.map((s) => [s.slug, s.card]));
// CSS 간단 경량화 (주석 제거 및 다중 공백/개행 압축)
const minifiedCss = rawCss
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{}:;,])\s*/g, '$1')
  .trim();

const FONT_LINK = `
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
<link rel="preload" as="style" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.css" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.css" media="print" onload="this.media='all'" />
<noscript><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.css" /></noscript>
`;

const GA_SNIPPET = `<!-- Google tag (gtag.js) -->
<script>
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
(function(){
  var loaded=false;
  function loadGtag(){
    if(loaded)return;
    loaded=true;
    gtag('js',new Date());gtag('config','G-0GCBH3E0G7');
    var s=document.createElement('script');
    s.async=true;
    s.src='https://www.googletagmanager.com/gtag/js?id=G-0GCBH3E0G7';
    document.head.appendChild(s);
  }
  ['scroll','click','touchstart','mousemove','keydown'].forEach(function(e){
    window.addEventListener(e,loadGtag,{once:true,passive:true});
  });
  if(window.requestIdleCallback){
    requestIdleCallback(function(){setTimeout(loadGtag,2500);});
  }else{
    setTimeout(loadGtag,3000);
  }
})();
</script>`;

// 서비스 바 문구 순환 (마우스·포커스가 올라가 있으면 멈춤)
const SERVICE_BAR_SCRIPT = `<script>
(function(){
  var bar=document.querySelector('.service-rotator');
  if(!bar||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var slides=bar.querySelectorAll('.service-slide');
  var i=0,paused=false;
  bar.addEventListener('mouseenter',function(){paused=true;});
  bar.addEventListener('mouseleave',function(){paused=false;});
  bar.addEventListener('focusin',function(){paused=true;});
  bar.addEventListener('focusout',function(){paused=false;});
  setInterval(function(){
    if(paused||document.hidden)return;
    slides[i].classList.remove('is-active');
    i=(i+1)%slides.length;
    slides[i].classList.add('is-active');
  },5000);
})();
</script>`;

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

function head({ title, description, path, ogImage, preloadImage, jsonLd = [] }) {
  const url = `${site.url}${path}`;
  const graph = jsonLdScript({
    '@context': 'https://schema.org',
    '@graph': [organizationLd(), websiteLd()],
  });
  const extra = jsonLd.map((d) => jsonLdScript(d)).join('\n');
  return `<head>
${GA_SNIPPET}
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
${ogImage ? `<meta property="og:image" content="${ogImage}" />
<meta name="twitter:image" content="${ogImage}" />` : ''}
${ogImage?.includes('/assets/og/') ? `<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />` : ''}
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
${preloadImage ? `<link rel="preload" as="image" href="${preloadImage}" fetchpriority="high" type="image/webp" />` : ''}
${FONT_LINK}
<style>${minifiedCss}</style>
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
  const slides = serviceBarSlides
    .map(
      (s, i) => `<div class="service-bar-inner service-slide${i === 0 ? ' is-active' : ''}">
      <p><span class="service-bar-kicker">비즈헬프 On</span><strong>${s.question}</strong> <span class="service-bar-detail">${s.detail}</span></p>
      <a href="${s.url}">${s.cta} <span aria-hidden="true">→</span></a>
    </div>`
    )
    .join('\n    ');
  return `<header class="site-header">
  <div class="wrap bar">
    <a href="/" class="brand" aria-label="비즈헬프 홈">비즈<span>헬프</span><span class="tagline">사업자를 위한 실무 가이드</span></a>
    <nav class="main-nav" aria-label="주요 메뉴">${items}</nav>
    <details class="mobile-menu">
      <summary>메뉴 <span aria-hidden="true">＋</span></summary>
      <nav aria-label="모바일 주요 메뉴">${items}</nav>
    </details>
  </div>
  <div class="service-bar">
    <div class="wrap service-rotator">${slides}</div>
  </div>
  ${serviceBarSlides.length > 1 ? SERVICE_BAR_SCRIPT : ''}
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
        <li><a href="${automationService.url}">${automationService.name}</a></li>
        <li><a href="/privacy/">개인정보처리방침</a></li>
        <li><a href="/terms/">이용약관</a></li>
      </ul>
    </div>
  </div>
  <div class="footer-bottom">© 2026 ${site.name} · 이 사이트의 정보는 일반적인 안내이며 법률·세무 자문을 대신하지 않습니다.</div>
</footer>`;
}

function layout({ title, description, path, body, ogImage, preloadImage, jsonLd }) {
  return `<!doctype html>
<html lang="${site.locale}">
${head({ title, description, path, ogImage, preloadImage, jsonLd })}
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
  register: '/assets/images/cat-register.webp',
  tax: '/assets/images/cat-tax.webp',
  insurance: '/assets/images/cat-insurance.webp',
  support: '/assets/images/cat-support.webp',
  bank: '/assets/images/cat-bank.webp',
};

export const TOPIC_IMAGES_POOL = {
  register: [
    '/assets/images/cat-register.webp',
    '/assets/images/topic-consulting.webp',
    '/assets/images/topic-store-opening.webp',
  ],
  tax: [
    '/assets/images/cat-tax.webp',
    '/assets/images/topic-tax-invoice.webp',
    '/assets/images/topic-consulting.webp',
  ],
  insurance: [
    '/assets/images/cat-insurance.webp',
    '/assets/images/topic-consulting.webp',
  ],
  support: [
    '/assets/images/cat-support.webp',
    '/assets/images/topic-policy-fund.webp',
    '/assets/images/topic-consulting.webp',
  ],
  bank: [
    '/assets/images/cat-bank.webp',
    '/assets/images/topic-policy-fund.webp',
    '/assets/images/topic-store-opening.webp',
  ],
};

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

export function getArticleThumbnail(article) {
  const cat = article.category || 'register';
  const pool = TOPIC_IMAGES_POOL[cat] || [CATEGORY_IMAGES[cat] || '/assets/images/hero-business-korean.webp'];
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
  return pool[0] || '/assets/images/hero-business-korean.webp';
}

function articleRow(a, catSlug, catLabel) {
  const href = `/${catSlug}/${a.slug}/`;
  const thumbBase = getArticleThumbnail(a);
  const thumbSrc = thumbBase.replace('.webp', '-thumb.webp');
  return `<div class="article-row">
        <a href="${href}" class="row-thumb" aria-hidden="true" tabindex="-1">
          <img src="${thumbSrc}" alt="${escapeHtml(a.title)}" class="row-thumb-img" width="88" height="64" loading="lazy" decoding="async" />
        </a>
        <div class="body">
          <span class="cat-label" style="color:${accentOf(catSlug)}">${catLabel}</span>
          <a href="${href}"><h3>${a.title}</h3></a>
          <p>${a.summary}</p>
        </div>
        <div class="meta">${fmtDate(a.publishDate)}</div>
      </div>`;
}

const BIZ_TOOLS = [
  ['⚖️', '간이 vs 일반과세 비교', '내 매출이면 부가세 얼마 차이 나나', 'https://tools.tipspedia.kr/biz/vat-simple-vs-general/'],
  ['🧾', '종합소득세 예상', '매출·경비 넣으면 5월에 낼 세금', 'https://tools.tipspedia.kr/biz/income-tax-estimate/'],
  ['👤', '직원 1명 월 인건비', '월급 외에 사장이 더 내는 4대보험·퇴직금', 'https://tools.tipspedia.kr/biz/employee-cost/'],
  ['📆', '세금 신고 D-day', '부가세·종소세·원천세 다음 기한', 'https://tools.tipspedia.kr/biz/tax-calendar/'],
  ['➗', '부가세·3.3% 계산', '공급가·부가세 분리, 프리랜서 세후 역산', 'https://tools.tipspedia.kr/biz/vat-split/'],
];

export function homePage({ latest }) {  const catCards = categories
    .map(
      (c) => {
        const fullImg = CATEGORY_IMAGES[c.slug] || '/assets/images/hero-business-korean.webp';
        const cardImg = fullImg.replace('.webp', '-card.webp');
        return `<a class="cat-card" href="/${c.slug}/">
        <div class="cat-card-thumb">
          <img src="${cardImg}" alt="${c.label} 실무 가이드" width="200" height="125" loading="lazy" decoding="async" />
        </div>
        <div class="cat-card-body">
          <h3>${c.label}</h3>
          <p>${c.shortDesc}</p>
        </div>
      </a>`;
      }
    )
    .join('');

  const rows = latest.map((a) => articleRow(a, a.category, a.categoryLabel)).join('');
  const heroImg = '/assets/images/hero-business-korean.webp';
  const body = `<section class="hero">
    <div class="wrap hero-shell">
      <div class="hero-inner">
        <div class="hero-copy">
          <h1><span>처음 하는 사업,</span><span>순서가 보이게.</span></h1>
          <p>사업자등록부터 세무·4대보험·정부지원금까지. 소상공인과 1인사업자가 실제로 마주치는 절차를 공식 출처를 바탕으로 차근차근 정리합니다.</p>
          <a class="hero-primary" href="/register/">사업자등록부터 읽기 <span aria-hidden="true">↗</span></a>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="art-index"><span>비즈헬프 실무 가이드</span><span>2026</span></div>
          <div class="art-stack">
            <div class="art-sheet art-sheet-back"></div>
            <div class="art-sheet art-sheet-middle"></div>
            <div class="art-sheet art-sheet-front">
              <strong>막막한 절차를<br />한 장씩.</strong>
              <div class="art-sheet-topics"><span>사업자등록</span><span>세무회계</span><span>4대보험</span><span>정부지원금</span><span>사업자통장·카드</span></div>
              <div class="art-sheet-footer"><span>읽고 · 확인하고 · 실행하기</span><span>↗</span></div>
            </div>
          </div>
          <div class="art-progress"><span>시작</span><i></i><span>운영</span></div>
        </div>
      </div>
      <div class="hero-footnote"><span>필요한 정보부터, 오늘 바로.</span><a href="https://landing.bizhelp.kr" target="_blank" rel="noopener noreferrer">사업소개페이지 제작 <span aria-hidden="true">↗</span></a></div>
    </div>
  </section>
  <div class="wrap">
    <div class="cat-grid">${catCards}</div>
    <div class="section-head" id="tools">
      <h2>사업자 실무 계산기</h2>
    </div>
    <div class="tool-grid">${BIZ_TOOLS.map(([e, t, d, h]) => `<a class="tool-card" href="${h}"><strong>${e} ${t}</strong><span>${d}</span></a>`).join('')}<a class="tool-card" href="https://tools.tipspedia.kr/"><strong>🧰 전체 계산기 30개</strong><span>퇴직·건강·여행·생활 도구까지 모아보기 →</span></a></div>    <div class="section-head">
      <h2>최근 올라온 글</h2>
    </div>
    <div class="article-list">${rows}</div>
  </div>`;

  return layout({
    title: site.title,
    description: site.description,
    path: '/',
    body,
    ogImage: `${site.url}${heroImg}`,
  });
}

export function categoryPage({ category, articles }) {
  const rows = articles.map((a) => articleRow(a, category.slug, category.label)).join('');
  const catImg = CATEGORY_IMAGES[category.slug] || '/assets/images/hero-business-korean.webp';

  const body = `<div class="wrap">
    <div class="category-banner">
      <div class="category-banner-copy">
        <div class="category-badge">카테고리 실무 가이드</div>
        <h2>${category.label}</h2>
        <p>${category.shortDesc}</p>
        <div class="category-meta-info">공식 기관 검증 가이드 · 총 ${articles.length}편</div>
      </div>
      <div class="category-banner-thumb">
        <img src="${catImg}" alt="${category.label} 실무 안내" class="category-banner-img" width="280" height="175" fetchpriority="high" decoding="async" />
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
    preloadImage: catImg,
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

// 퍼가기 버튼: 네이버 블로그·카페·X·스레드는 공유 URL, 카톡·인스타그램은 기기 공유창 → 안 되면 링크 복사
// shortcut: 카톡은 Kakao SDK 앱 키 없이 기기 공유창/복사로 처리, 키 발급 시 Kakao.Share로 교체
const ICO = {
  blog: '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" font-family="Arial,sans-serif">b</text></svg>',
  cafe: '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" font-family="Arial,sans-serif">C</text></svg>',
  kakao: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#3c1e1e" d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.2 5.9L6.4 20l3.6-2.4c.6.1 1.3.1 2 .1 5 0 9-3.1 9-7S17 4 12 4z"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M17.5 3h3l-6.6 7.6L21.7 21h-6l-4.7-6.2L5.6 21h-3l7.1-8.1L2.3 3h6.1l4.3 5.7zm-1 16.2h1.7L7.6 4.7H5.8z"/></svg>',
  threads: '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17.5" text-anchor="middle" font-size="17" font-weight="700" fill="#fff" font-family="Arial,sans-serif">@</text></svg>',
  insta: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="7" r=".6" fill="#fff"/></svg>',
};

function shareBar(url, title) {
  const u = encodeURIComponent(url);
  const ti = encodeURIComponent(title);
  const t = encodeURIComponent(`${title}
${url}`);
  const link = (cls, label, href) => `<a class="share-ico ${cls}" href="${href}" target="_blank" rel="noopener" aria-label="${label}로 공유" title="${label}">${ICO[cls]}</a>`;
  const btn = (cls, label) => `<button type="button" class="share-ico ${cls}" data-share="native" aria-label="${label}로 공유" title="${label}">${ICO[cls]}</button>`;
  return `<div class="share-bar" data-url="${url}" data-title="${escapeHtml(title)}">
      <span class="share-k">사장님 단톡방에 퍼가기</span>
      <button type="button" class="share-main" data-share="native">공유하기</button>
      ${link('blog', '네이버 블로그', `https://blog.naver.com/openapi/share?url=${u}&title=${ti}`)}
      ${btn('kakao', '카카오톡')}
      ${link('cafe', '네이버 카페', `https://share.naver.com/web/shareView?url=${u}&title=${ti}`)}
      ${link('x', 'X', `https://twitter.com/intent/tweet?text=${ti}&url=${u}`)}
      ${link('threads', '스레드', `https://www.threads.net/intent/post?text=${t}`)}
      ${btn('insta', '인스타그램')}
      <span class="share-msg" aria-live="polite"></span>
    </div>`;
}

const SHARE_SCRIPT = `<script>
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-share]'); if (!b) return;
  var bar = b.closest('.share-bar'), url = bar.dataset.url, msg = bar.querySelector('.share-msg');
  function copy() { navigator.clipboard.writeText(url).then(function () { msg.textContent = '링크 복사됨 ✓ 붙여넣기 하세요'; }); }
  if (navigator.share) navigator.share({ title: bar.dataset.title, url: url }).catch(function () {});
  else copy();
});
</script>`;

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
          <img src="${inbodyImg}" alt="${escapeHtml(article.title)} 실무 진행 안내" class="inbody-photo-img" width="800" height="446" loading="lazy" decoding="async" />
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

  const relatedRows = related.map((a) => articleRow(a, a.category, a.categoryLabel)).join('');
  const pageUrl = `${site.url}/${category.slug}/${article.slug}/`;

  const body = `<div class="wrap">
    <div class="article-head">
      <div class="crumb"><a href="/${category.slug}/">${category.label}</a> / ${article.title}</div>
      <h1>${article.title}</h1>
      ${snsCard[article.slug] ? `<p class="hook-line">💡 ${escapeHtml(snsCard[article.slug])}</p>` : ''}
      <p class="summary">${article.summary}</p>
      <div class="article-meta-row">
        <span>발행일 ${fmtDate(article.publishDate)}</span>
        <span>비즈헬프 편집부</span>
      </div>
      ${shareBar(pageUrl, article.title)}
    </div>
    <div class="article-featured-wrap">
      <figure class="article-featured-media">
        <img src="${featuredImg}" alt="${escapeHtml(article.title)}" class="featured-img" width="800" height="446" fetchpriority="high" decoding="async" />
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
        ${shareBar(pageUrl, article.title)}
        ${SHARE_SCRIPT}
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
    ogImage: `${site.url}${ogCards[article.slug] || featuredImg}`,
    preloadImage: featuredImg,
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
