import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, categories, nav, automationService, serviceBarSlides } from '../site.config.mjs';
import { articleThumbnail, categoryChip, stepDiagram, checklistDiagram, CATEGORY_STYLE } from './lib/graphics.mjs';
import { sns } from '../data/sns.mjs';
import { articles as allArticles } from '../data/articles.mjs';
import { siteGroups, sitesHub } from '../data/sites.mjs';
import { bookGroups, readingOrder, bookFaq, BOOK_SITE, BOOKS_CHECKED } from '../data/books.mjs';
import { bizTools, TOOLS_CHECKED } from '../data/biz-tools.mjs';
import { startTools, POPULAR_CODES, START_CHECKED } from '../data/start-tools.mjs';
import { GUIDES as MONEY_GUIDES } from './money/guides.generated.js';
import { forms as FORMS } from '../data/forms.mjs';
import { NEWSPIC_CATS } from '../data/newspic.mjs';
import { isoKst, robotsFull, keywordsOf, citationsOf, textLen, orgRef, editorRef, LOGO_URL, EDITOR } from './seo.mjs';
import { MAG_TOP, MAG_CATS, GUIDE_TO_MAG, catOf, frontBlock, FRONT_N, dateLine, sectionBlock, industryTiles, productTiles, itemListLd, trendBlock, askBand } from './mag/cards.mjs';

const LANDING_URL = 'https://m.bizhelp.kr';
const TOOLS_URL = 'https://tools.tipspedia.kr/';

// 포털 라인 아이콘 (자체 제작, stroke 기반)
const ICON_PATHS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="12" r="2.2"/><path d="M14 10h4M14 14h4"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
  shield: '<path d="M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6z"/><path d="m9 12 2 2 4-4"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4M12 8v1.5M12 15.5V17"/>',
  card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>',
  chart: '<path d="M4 19h16"/><path d="m5 15 4-4 3 3 6-7"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>',
  page: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8h18M7 12h6M7 15h10"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  news: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h6M7 12h10M7 15h10"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  route: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  store: '<path d="M4 9 5.5 4h13L20 9"/><path d="M4 9h16v2a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 11z"/><path d="M5.5 13v7h13v-7M10 20v-4h4v4"/>',
  map: '<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.3"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h13a2 2 0 0 1 0 4H3"/><path d="M6 6V5a2 2 0 0 1 2-2h8"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5 12 16l2.5-2.5"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 14h10v6H7z"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  fb: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>',
  x: '<path d="M4 4l16 16M20 4 4 20"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  basket: '<path d="M4 10h16l-1.5 9a1 1 0 0 1-1 .9h-11a1 1 0 0 1-1-.9z"/><path d="m8 10 3-6M16 10l-3-6"/><path d="M9 14v3M15 14v3"/>',
};
export const icon = (name, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

// 바로가기 아이콘 줄 (비즈당식). [키, 라벨, 링크, 아이콘, 강조]
const QUICK_MENU = [
  ['/lookup/', '사업자조회', '/lookup/', 'id'],
  ['/local/', '가게찾기', '/local/', 'store'],
  ['/insights/', '상권분석', '/insights/', 'map'],
  ['/accounting/', '간편회계', '/accounting/', 'book'],
  ['/tools/vat/', '부가세계산', '/tools/vat/', 'calc'],
  ['/tools/payroll/', '급여·3.3%', '/tools/payroll/', 'wallet'],
  ['/calc/', '계산기 모음', '/calc/', 'receipt'],
  ['/forms/', '서식 자료실', '/forms/', 'folder'],
  ['/convert/', '파일변환', '/convert/', 'swap'],
  ['/start/', '등록 도우미', '/start/', 'doc'],
  ['/tax/', '세무회계', '/tax/', 'pen'],
  ['/insurance/', '4대보험', '/insurance/', 'shield'],
  ['/support/', '정부지원금', '/support/', 'coin'],
  ['/bank/', '통장·카드', '/bank/', 'card'],
  ['/indicators/', '실시간 환율', '/indicators/', 'chart'],
  ['/books/', '마케팅 책', '/books/', 'book'],
  ['/sise/', '농축산물 시세', 'https://sise.pinda.kr', 'basket'],
  ['make', '홈페이지 제작', LANDING_URL, 'page', true],
];

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rawCss = fs.readFileSync(path.resolve(__dirname, '../assets/site.css'), 'utf8');
// portal.js 는 브라우저가 1년 캐시하므로 내용이 바뀔 때마다 주소(?v=)도 바뀌게 한다
const PORTAL_V = createHash('sha1').update(fs.readFileSync(path.resolve(__dirname, '../assets/portal.js'))).digest('hex').slice(0, 8);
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
    logo: { '@type': 'ImageObject', url: LOGO_URL, width: 512, height: 512 },
    description: site.description,
    areaServed: 'KR',
    knowsLanguage: 'ko',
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

// 메타설명은 120~150자, 첫 문장에 답. 짧게 적힌 metaDescription 은 요약(답 먼저 쓴 첫 문단)으로 대신한다
export function metaDescOf(a) {
  const m = String(a.metaDescription || '').trim();
  if (m.length >= 100) return m;
  const src = String(a.summary || m).replace(/\s+/g, ' ').trim();
  const sents = src.match(/[^.!?。]+[.!?。]?/g) || [src];
  let out = '';
  for (const x of sents) { const nx = (out + ' ' + x.trim()).trim(); if (nx.length > 155) break; out = nx; }
  out = out.trim();
  if (out.length < 80) out = src.length > 150 ? src.slice(0, 148).replace(/\s+\S*$/, '') + '…' : src;
  return out || m;
}

// 글 검색어: 제목 덩어리 + 카테고리 (article.keywords 가 있으면 그것을 앞에 둔다)
function articleKeywords(category, article) {
  return keywordsOf(article.title, Array.isArray(article.keywords) ? article.keywords : [], [category.label]);
}

// Article 구조화 데이터: 검색(구글·네이버) 리치 결과 + AI 답변 엔진이 인용할 근거(citation)·요약 위치(speakable)를 함께 준다
function articleLd({ category, article, featuredImg }) {
  const url = `${site.url}/${category.slug}/${article.slug}/`;
  const images = [];
  if (ogCards[article.slug]) images.push({ '@type': 'ImageObject', url: `${site.url}${ogCards[article.slug]}`, width: 1200, height: 630 });
  if (featuredImg) images.push({ '@type': 'ImageObject', url: `${site.url}${featuredImg}`, width: 800, height: 446, caption: article.title });
  const cites = citationsOf(article.sources);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: article.title,
    description: metaDescOf(article),
    abstract: String(article.summary || '').replace(/<[^>]+>/g, '').trim() || undefined,
    image: images.length ? images : undefined,
    thumbnailUrl: featuredImg ? `${site.url}${featuredImg}` : undefined,
    inLanguage: 'ko-KR',
    datePublished: isoKst(article.publishDate),
    dateModified: isoKst(article.updatedDate || article.publishDate),
    articleSection: category.label,
    keywords: articleKeywords(category, article).join(', '),
    wordCount: (article.sections || []).reduce((n, s) => n + textLen(s.bodyHtml), 0),
    isAccessibleForFree: true,
    author: editorRef(),
    publisher: orgRef(),
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    isPartOf: { '@id': `${site.url}/#website` },
    citation: cites.length ? cites : undefined,
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.article-head h1', '.article-head .summary'] },
  };
}

// ogType: 'website' | 'article' (매거진 틀은 '__MAG_OGTYPE__' 자리표시자)
// articleMeta: { published, modified, section, tags[] } → article:* 메타(ISO 8601)
function head({ title, description, path, ogImage, ogImageAlt, preloadImage, jsonLd = [], robots = 'index, follow', extraHead = '', ogType = 'website', articleMeta }) {
  const url = `${site.url}${path}`;
  const attr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const artMeta = articleMeta
    ? [
        articleMeta.published ? `<meta property="article:published_time" content="${isoKst(articleMeta.published)}" />` : '',
        articleMeta.modified ? `<meta property="article:modified_time" content="${isoKst(articleMeta.modified)}" />` : '',
        articleMeta.modified ? `<meta property="og:updated_time" content="${isoKst(articleMeta.modified)}" />` : '',
        articleMeta.section ? `<meta property="article:section" content="${attr(articleMeta.section)}" />` : '',
        `<meta property="article:author" content="${site.url}/about/" />`,
        ...(articleMeta.tags || []).slice(0, 8).map((t) => `<meta property="article:tag" content="${attr(t)}" />`),
        `<meta name="author" content="${EDITOR}" />`,
      ].filter(Boolean).join('\n')
    : '';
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
<meta name="robots" content="${robotsFull(robots)}" />
<meta name="naver-site-verification" content="${site.verification.naver}" />
<meta name="google-site-verification" content="${site.verification.google}" />
<meta name="google-site-verification" content="NxewoDIeoeRW7tbZ0MIIu-0BkmT1IA7R6QSMGMEP17o" />
<meta name="google-adsense-account" content="${site.verification.adsense}" />
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${site.verification.adsense}" crossorigin="anonymous"></script>
<link rel="canonical" href="${url}" />
<link rel="alternate" type="application/rss+xml" title="${site.name}" href="${site.url}/rss.xml" />
<meta name="theme-color" content="${site.themeColor}" />
<meta property="og:type" content="${ogType}" />
<meta property="og:locale" content="ko_KR" />
<meta property="og:site_name" content="${site.name}" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:url" content="${url}" />
${ogImage ? `<meta property="og:image" content="${ogImage}" />
<meta property="og:image:alt" content="${attr(ogImageAlt || title)}" />
<meta name="twitter:image" content="${ogImage}" />` : ''}
<meta name="twitter:title" content="${title}" />
<meta name="twitter:description" content="${description}" />
${artMeta}
${ogImage?.includes('/assets/og/') ? `<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />` : ''}
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
${preloadImage ? `<link rel="preload" as="image" href="${preloadImage}" fetchpriority="high" type="image/webp" />` : ''}
${FONT_LINK}
<style>${minifiedCss}</style>
${graph}
${extra}
${extraHead}
</head>`;
}

function header(activePath) {
  const home = activePath === '/';
  const isOn = (key) => (key === '/lookup/' ? activePath === '/lookup/' : key.startsWith('/') && activePath.startsWith(key));
  const quick = QUICK_MENU.map(([key, label, href, ic, hot]) => {
    const ext = href.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
    const cls = [isOn(key) ? 'on' : '', hot ? 'hot' : ''].filter(Boolean).join(' ');
    return `<a href="${href}"${cls ? ` class="${cls}"` : ''}${ext}><span class="ic">${icon(ic, 21)}</span>${label}</a>`;
  }).join('');
  const slides = serviceBarSlides
    .map(
      (s, i) => `<div class="service-bar-inner service-slide${i === 0 ? ' is-active' : ''}">
      <p><span class="service-bar-kicker">비즈헬프온</span><strong>${s.question}</strong> <span class="service-bar-detail">${s.detail}</span></p>
      <a href="${s.url}">${s.cta} <span aria-hidden="true">→</span></a>
    </div>`
    )
    .join('\n    ');
  return `<a class="mx-banner" href="${LANDING_URL}/?utm_source=bizhelp&utm_medium=top_banner&utm_campaign=nodev" target="_blank" rel="noopener" aria-label="우리 가게 홈페이지 보기">
  <span class="mx-glow" aria-hidden="true"></span>
  <span class="mx-in bh-wrap">
    <span class="mx-badge" aria-hidden="true">0원</span>
    <span class="mx-copy" aria-hidden="true">
      <span class="mx-k">비즈헬프 웹솔루션</span>
      <span class="mx-roll"><span>블로그만으로 부족하다면, 내 가게 홈페이지를 여세요</span><span>업종별 디자인 <b>84종</b> 중에 고르기</span><span>개발비 <b>0원</b> · 서버유지비 <b>월 29,900원</b> · 1년 계약</span><span>블로그만으로 부족하다면, 내 가게 홈페이지를 여세요</span></span>
    </span>
    <span class="mx-shot" aria-hidden="true"><span class="mx-dots"><i></i><i></i><i></i></span><span class="mx-pages"><span class="p1"></span><span class="p2"></span><span class="p3"></span><span class="p1"></span></span></span>
    <span class="mx-cta">우리 가게 홈페이지 보기 <span aria-hidden="true">→</span></span>
  </span>
</a>
<header class="bh-hd">
  <div class="bh-wrap bh-hd-bar">
    <a href="/" class="bh-brand" aria-label="비즈헬프 홈">비즈<span>헬프</span></a>
    ${`<form class="bh-search" action="/lookup/" method="get" role="search" data-bh-find data-by="auto">
      <input name="b_no" autocomplete="off" placeholder="사업자번호 또는 상호명으로 조회" aria-label="사업자번호 또는 상호명" />
      <button type="submit" aria-label="조회">${icon('search', 20)}</button>
    </form>`}
    <div class="bh-hd-right">
      <a class="bh-make bh-hide-m" href="${LANDING_URL}" target="_blank" rel="noopener">${icon('page', 16)} 우리 가게 홈페이지 보기</a>
      <a class="bh-icon-btn" href="/menu/" aria-label="전체 메뉴">${icon('menu', 22)}</a>
    </div>
  </div>
</header>
${home ? '' : `<nav class="bh-qm" aria-label="바로가기"><div class="bh-wrap bh-qm-row">${quick}</div></nav>`}
${home ? '' : `<div class="service-bar">
  <div class="wrap service-rotator">${slides}</div>
</div>
`}
${!home && serviceBarSlides.length > 1 ? SERVICE_BAR_SCRIPT : ''}
`;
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
        <li><a href="/lookup/">사업자 조회</a></li>
        <li><a href="/sites/">사이트 모음</a></li>
        <li><a href="${LANDING_URL}">우리 가게 홈페이지 보기</a></li>
        <li><a href="${automationService.url}">${automationService.name}</a></li>
        <li><a href="/privacy/">개인정보처리방침</a></li>
        <li><a href="/terms/">이용약관</a></li>
        <li><a href="/disclaimer/">면책 고지</a></li>
      </ul>
    </div>
  </div>
  <div class="footer-bottom">© 2026 ${site.name} · 이 사이트의 정보는 일반적인 안내이며 법률·세무 자문을 대신하지 않습니다.</div>
</footer>`;
}

// 기사 읽기 화면용 한 줄 푸터
const slimFooter = () => `<footer class="bh-slim-ft"><div class="bh-wrap">© 2026 ${site.name} · <a href="/about/">소개</a> · <a href="/privacy/">개인정보처리방침</a> · <a href="/terms/">이용약관</a></div></footer>`;

export function layout({ title, description, path, body, ogImage, ogImageAlt, preloadImage, jsonLd, robots, extraHead, bodyClass = '', slim = false, ogType, articleMeta }) {
  return `<!doctype html>
<html lang="${site.locale}">
${head({ title, description, path, ogImage, ogImageAlt, preloadImage, jsonLd, robots, extraHead, ogType, articleMeta })}
<body class="bh${bodyClass ? ` ${bodyClass}` : ''}">
${header(path)}
${body}
${slim ? slimFooter() : footer()}
<script src="/js/portal.js?v=${PORTAL_V}" defer></script>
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

// ---------- 포털 공용 블록 ----------
const promoBanner = (order = 1) => `<section class="bh-promo" style="--mo:${order}" aria-label="우리 가게 홈페이지">
      <div>
        <span class="k">비즈헬프 · 우리 가게 홈페이지</span>
        <h2>개발비 0원으로 만드는<br class="bh-only-m" /> 우리 회사 홈페이지</h2>
        <p>업종별 디자인 84종 중에서 고르고 사진과 소개만 보내 주세요. 개발비는 0원, 서버유지비는 월 29,900원(1년 계약)입니다.</p>
        <ul><li>모바일 최적화</li><li>검색 등록</li><li>문의·전화 연결</li><li>AI 상담 연동</li></ul>
      </div>
      <div class="cta">
        <a class="bh-btn accent" href="${LANDING_URL}" target="_blank" rel="noopener">제작 문의하기 ${icon('arrow', 18)}</a>
        <small>상담은 무료입니다</small>
      </div>
    </section>`;

const aiCard = () => `<section class="bh-card" style="--mo:9">
      <a class="bh-mini" href="${automationService.url}" target="_blank" rel="noopener">
        <span class="bh-ci">${icon('chat', 22)}</span>
        <span><b>퇴근 후 문의도 놓치지 않게</b><span>비즈헬프온 24시간 AI 상담 →</span></span>
      </a>
    </section>`;

const lookupCard = () => `<section class="bh-card bh-lookup-card" style="--mo:8">
      <div class="bh-card-h"><span class="bh-ci">${icon('id', 17)}</span><h2>사업자 조회</h2></div>
      <p class="bh-sub">거래처가 휴업·폐업했는지 국세청 기준으로 바로 확인합니다.</p>
      <form class="bh-inrow" action="/lookup/" method="get" data-bh-find data-by="auto">
        <input class="bh-inp" name="b_no" autocomplete="off" placeholder="사업자번호 또는 상호명" aria-label="사업자번호 또는 상호명" />
        <button class="bh-btn">조회</button>
      </form>
      <p class="bh-hint" data-bh-recent>번호는 하이픈 없이, 상호는 앞부분만 입력해도 됩니다.</p>
    </section>`;

const indicatorCard = () => `<section class="bh-card" style="--mo:3">
      <div class="bh-card-h"><span class="bh-ci">${icon('chart', 17)}</span><h2 data-bh-ind-title>실시간 환율</h2><a class="bh-more" href="/indicators/">더보기 ›</a></div>
      <div data-bh-indicators="compact"><div class="bh-skel"></div><div class="bh-skel"></div><div class="bh-skel"></div></div>
      <p class="bh-hint" data-bh-ind-src></p>
    </section>`;

const nowCard = () => `<section class="bh-card bh-now-card" style="--mo:2">
      <div class="bh-card-h"><span class="bh-ci">${icon('clock', 17)}</span><h2>이번 달 사장님 일정</h2></div>
      <ul class="bh-now-list">${HOME_NOW.map(([t, d, go, href]) => `<li><a href="${href}"><b>${t}</b><span class="d">${d}</span><span class="go">${go} →</span></a></li>`).join('')}</ul>
    </section>`;

const ddayCard = () => `<section class="bh-card" style="--mo:4">
      <div class="bh-card-h"><span class="bh-ci">${icon('clock', 17)}</span><h2>세금 신고 D-day</h2><a class="bh-more" href="/tax-calendar/">일정표 ›</a></div>
      <div data-bh-dday><div class="bh-skel"></div><div class="bh-skel"></div></div>
      <p class="bh-hint">법정 기한 기준이며 주말·공휴일이면 다음 영업일까지입니다. 일정은 바뀔 수 있으니 홈택스에서 확인하세요.</p>
    </section>`;

const MONEY_TOOLS = [
  ['간편회계시스템', '거래만 적으면 분개·손익·부가세까지', '/accounting/'],
  ['부가세 계산', '매출·매입 넣고 납부 예상액', '/tools/vat/'],
  ['급여·3.3% 계산', '정규직·일용직·프리랜서 공제액', '/tools/payroll/'],
  ['세금계산서 계산', '합계에서 공급가액·세액 나누기', '/tools/bill/'],
  ['파일 변환 도구', '이미지→PDF·PDF 합치기·HEIC 변환', '/convert/'],
  ['영수증 정리기', '계정과목별 합계·증빙 PDF', '/convert/receipts/'],
  ['우리 동네 가게 찾기', '지역·업종별 상가 검색', '/local/'],
  ['골목상권 분석', '업종 수·인구 대비 비교 리포트', '/insights/'],
];

const STEPS = [
  ['사업자등록', '홈택스·세무서 신청', '/register/'],
  ['통장·카드', '사업용 계좌 분리', '/bank/'],
  ['4대보험', '직원 채용 시 신고', '/insurance/'],
  ['세무회계', '부가세·종소세 신고', '/tax/'],
  ['정부지원금', '정책자금·창업지원', '/support/'],
];

function guideTabs() {
  const sorted = [...allArticles].sort((a, b) => (b.publishDate || '').localeCompare(a.publishDate || ''));
  const groups = [['all', '전체', sorted], ...categories.map((c) => [c.slug, c.slug === 'bank' ? '통장·카드' : c.label, sorted.filter((a) => a.category === c.slug)])];
  const tabs = groups.map(([k, label], i) => `<button type="button" class="bh-tab${i ? '' : ' on'}" data-bh-tab="${k}">${label}</button>`).join('');
  const panels = groups.map(([k, , list], i) => {
    const feat = list.slice(0, 2).map((a) => `<a href="/${a.category}/${a.slug}/">
          <img src="${getArticleThumbnail(a).replace('.webp', '-thumb.webp')}" alt="" width="88" height="64" loading="lazy" decoding="async" />
          <span><span class="bh-badge cat">${a.categoryLabel}</span><b>${a.title}</b><p>${a.summary}</p></span>
        </a>`).join('');
    const rest = list.slice(2, 8).map((a) => `<li><a href="/${a.category}/${a.slug}/"><span class="bh-badge cat">${a.categoryLabel}</span><span class="t">${a.title}</span><span class="d">${fmtDate(a.publishDate)}</span></a></li>`).join('');
    const more = k === 'all' ? '' : `<p class="bh-hint"><a href="/${k}/">${list.length}편 전체 보기 →</a></p>`;
    return `<div data-bh-panel="${k}"${i ? ' hidden' : ''}><div class="bh-feat">${feat}</div><ul class="bh-list">${rest}</ul>${more}</div>`;
  }).join('');
  return `<div class="bh-tabs" role="tablist">${tabs}</div>${panels}`;
}

// 홈 히어로: 검색 탭 + 큰 검색창 + 바로가기 (비즈당 화면 구성 참고, 문구·아이콘은 자체)
const HOME_TABS = [
  ['bno', '사업자번호', '사업자등록번호 10자리'],
  ['name', '상호명', '상호 앞부분  예) 비즈헬프'],
  ['ceo', '대표자', '법인 대표자 이름'],
];
// 홈 검색 탭 버튼. 입력 내용에 맞춰 portal.js 가 탭을 자동으로 바꾼다. 다른 페이지는 헤더 검색창 하나로 조회한다
const findTabs = (by) => `<div class="bh-htabs" role="tablist">${HOME_TABS.map(([k, label]) => `<button type="button" class="bh-htab${k === by ? ' on' : ''}" data-bh-by="${k}" role="tab" aria-selected="${k === by}">${label}</button>`).join('')}</div>`;
const HOME_ICONS = [
  ['사업자조회', '/lookup/', 'id'],
  ['세무서', 'https://www.nts.go.kr/nts/ad/cmmn/selectAdList.do?mi=40016', 'doc'],
  ['가게찾기', '/local/', 'store'],
  ['상권분석', '/insights/', 'map'],
  ['간편회계', '/accounting/', 'book'],
  ['부가세', '/tools/vat/', 'calc'],
  ['급여·3.3%', '/tools/payroll/', 'wallet'],
  ['세금계산서', '/tools/bill/', 'receipt'],
  ['서식 자료실', '/forms/', 'folder'],
  ['파일 변환', '/convert/', 'swap'],
  ['실시간 환율', '/indicators/', 'chart'],
  ['세금 블로그', '/guide/', 'pen'],
];

// 바로가기 도착지 설명(빠른 되돌아가기 시정, 2026-11-13): 누르기 전에 어디로 가는지 알려 준다
const HOME_ICON_TIPS = {
  '사업자조회': '사업자번호로 휴·폐업과 과세 유형 조회',
  '세무서': '국세청 홈페이지의 전국 세무서 주소·전화 목록(외부 사이트)',
  '가게찾기': '지역·업종별 가게 검색',
  '상권분석': '동네별 업종 분포와 상권 통계',
  '간편회계': '가입 없이 쓰는 장부·부가세 정리 도구',
  '부가세': '매출·매입을 넣어 납부세액 계산',
  '급여·3.3%': '직원 급여·프리랜서 3.3% 실수령액 계산',
  '세금계산서': '세금계산서 금액·부가세 계산',
  '오늘의 지표': '환율·기준금리 오늘 값',
  '세금 블로그': '사업자 세금 실무 글 모음',
};
// 첫 화면에서 바로 답을 보도록 이번 달 사장님 일정 3줄(도착 글을 문장으로 설명). 날짜가 지나면 항목을 바꾼다
const HOME_NOW = [
  ['부가세 2기 확정신고', '2027.1.25(월) 마감', '유형별 신고 기간·준비서류 보기', '/tax/vat-filing-period-2027-january/'],
  ['정책자금 4분기 대리대출', '확인서 12.23까지 유효', '금리 4.72%·한도 비교 보기', '/support/sbiz-loan-2026-q4-guide/'],
  ['폐업 예정 소상공인', '전직장려수당 12.31까지', '남은 폐업지원 항목 보기', '/support/sbiz-closure-support-2026/'],
];

function homeHero() {
  const icons = HOME_ICONS.map(([label, href, ic]) => `<a href="${href}" title="${HOME_ICON_TIPS[label] || label}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}><span class="ic">${icon(ic, 22)}</span>${label}</a>`).join('');
  return `<section class="bh-hero" aria-label="사업자 조회">
  <div class="bh-wrap">
    <h1 class="bh-sr">비즈헬프 — 사업자 조회와 사업자 실무 도구</h1>
    ${findTabs('bno')}
    <form class="bh-hsearch" action="/search/" method="get" role="search" data-bh-find data-by="bno">
      <span class="b" aria-hidden="true">B</span>
      <input name="q" autocomplete="off" inputmode="numeric" placeholder="사업자등록번호 10자리" aria-label="검색어" />
      <button type="submit" aria-label="조회">${icon('search', 24)}</button>
    </form>
    <p class="bh-hint bh-hhint" data-bh-find-hint></p>
    <p class="bh-hsum">사업자등록부터 부가세·종합소득세·4대보험·지원금까지, <b>공식 자료로 확인한 실무 가이드와 무료 계산기</b>를 한곳에 모았습니다.</p>
    <nav class="bh-htoc" aria-label="이 페이지 바로가기"><a href="#latest">최신 실무 가이드</a><a href="#faq-q">자주 묻는 질문</a><a href="/start/">사업자등록 도우미</a><a href="/calc/">계산기 모음</a><a href="/tax-calendar/">세금 신고 일정</a></nav>
    <nav class="bh-hicons" aria-label="바로가기">${icons}<a href="/menu/" title="비즈헬프 전체 메뉴"><span class="ic">${icon('grid', 22)}</span>전체</a></nav>
  </div>
</section>`;
}

const newsBox = (topic, title, ic) => `<section class="bh-card">
        <div class="bh-card-h"><span class="bh-ci">${icon(ic, 17)}</span><h2>${title}</h2></div>
        <div data-bh-newsbox="${topic}" data-n="2" data-stack="1"><div class="bh-skel"></div><div class="bh-skel"></div><div class="bh-skel"></div></div>
      </section>`;

function newsCard() {
  const sorted = [...allArticles].sort((x, y) => (y.publishDate || '').localeCompare(x.publishDate || ''));
  // 사진 4개(2×2) + 목록 8줄로 왼쪽·오른쪽 높이를 맞춘다
  const thumbs = (list, href, img) => list.slice(0, 4).map((g) => `<a class="th" href="${href(g)}"><img src="${img(g)}" alt="" width="230" height="130" loading="lazy" decoding="async" /><span>${g.title}</span></a>`).join('');
  const rows = (list, href) => list.slice(4, 12).map((g) => `<li><a href="${href(g)}"><span class="t">${g.title}</span></a></li>`).join('');
  const aHref = (a) => `/${a.category}/${a.slug}/`;
  const aImg = (a) => getArticleThumbnail(a).replace('.webp', '-card.webp');
  const gHref = (g) => `/guide/${g.slug}/`;
  const gImg = (g) => `/m/img/guide/${g.slug}.webp`;
  return `<section class="bh-card bh-news" style="--mo:1">
        <div class="bh-card-h"><span class="bh-ci">${icon('news', 17)}</span><h2>가이드와 오늘의 사업자 소식</h2><a class="bh-more" href="/news/">소식 더보기 ›</a></div>
        <div class="bh-tabs" role="tablist">
          <button type="button" class="bh-tab on" data-bh-tab="news">소식</button>
          <button type="button" class="bh-tab" data-bh-tab="guide">실무 가이드</button>
          <button type="button" class="bh-tab" data-bh-tab="blog">세금 블로그</button>
        </div>
        <div data-bh-panel="news" data-bh-newsbox="policy:all,biz,tax,support,startup,pic" data-n="4"><div class="bh-skel"></div><div class="bh-skel"></div><div class="bh-skel"></div></div>
        <div data-bh-panel="guide" hidden><div class="bh-nw"><div class="bh-nw-th">${thumbs(sorted, aHref, aImg)}</div><ul class="bh-list">${rows(sorted, aHref)}</ul></div><p class="bh-hint"><a href="/tax/">전체 가이드 보기 →</a></p></div>
        <div data-bh-panel="blog" hidden><div class="bh-nw"><div class="bh-nw-th">${thumbs(MONEY_GUIDES, gHref, gImg)}</div><ul class="bh-list">${rows(MONEY_GUIDES, gHref)}</ul></div><p class="bh-hint"><a href="/guide/">${MONEY_GUIDES.length}편 전체 보기 →</a></p></div>
      </section>`;
}

// ---------- 메인: 매거진형 앞면 ----------
// 외부 기사를 나열하지 않는다. 비즈헬프가 조사해 쓴 글(실무 가이드·세금 블로그, 이후 /mag/ 자체 기사)을 위계 있게 보여 준다.
// [data-mag-front] 자리는 워커(src/mag/render.mjs magHome)가 D1 발행 기사로 다시 채운다.
export const guideItem = (a) => ({
  url: `/${a.category}/${a.slug}/`, title: a.title, dek: a.metaDescription || a.summary || '', cat: GUIDE_TO_MAG[a.category] || 'tax',
  img: getArticleThumbnail(a).replace('.webp', '-card.webp'), imgAlt: `${a.categoryLabel || ''} 실무 가이드`, date: a.publishDate,
});
export const moneyGuideItem = (g) => ({ url: `/guide/${g.slug}/`, title: g.title, dek: g.desc || '', cat: /지원|자금/.test(g.category || '') ? 'support' : /급여|노무|보험/.test(g.category || '') ? 'labor' : 'tax', kicker: g.category, img: `/m/img/guide/${g.slug}.webp`, imgAlt: g.title, date: g.date || '' });

export function magGuideItems() {
  return [...allArticles].sort((x, y) => (y.publishDate || '').localeCompare(x.publishDate || '')).map(guideItem);
}

export function homePage() {
  const all = magGuideItems();
  const front = all.slice(0, FRONT_N);
  const used = new Set(front.map((x) => x.url));
  const money = MONEY_GUIDES.map(moneyGuideItem);
  const secs = MAG_CATS.filter((c) => c.guide.length).map((c) => {
    const items = [...all.filter((x) => x.cat === c.slug && !used.has(x.url)), ...money.filter((x) => x.cat === c.slug && !used.has(x.url))].slice(0, 5);
    items.forEach((x) => used.add(x.url));
    return sectionBlock(c, items, `/mag/${c.slug}/`);
  }).join('');
  const secNav = MAG_TOP.map((c) => `<a href="/mag/${c.slug}/">${c.full}</a>`).join('');
  const body = `<h1 class="bh-sr">비즈헬프 매거진 — 사장님의 문제를 어떻게 풀까: 세무·법률·마케팅·정책·경제</h1>
<nav class="mz-secnav" aria-label="매거진 섹션"><div class="bh-wrap"><a href="/mag/" class="on">전체</a>${secNav}</div></nav>
<div class="bh-wrap mz-home">
  <div class="nr-dateline" data-nr-date>${dateLine(0)}</div>
  <div data-mag-front>${frontBlock(front)}</div>
  ${trendBlock()}
  <div data-mag-secs></div>
  ${askBand()}
  <div class="mz-grid">
    <div class="mz-main">
      <header class="mz-band-h mz-biz-h"><span class="mz-eyebrow">FOR OWNERS</span><h2>실무 가이드</h2><p>세무·노무·창업·지원금·금융, 신고와 신청을 단계별로 정리했습니다.</p></header>
      <div class="mz-secs">${secs}</div>
      <section class="mz-band" aria-labelledby="ind-h">
        <header class="mz-band-h"><span class="mz-eyebrow">DEEP DIVE</span><h2 id="ind-h">업종 리포트</h2><p>손님 리뷰가 반복해서 말하는 것, 원가·인허가·운영 체크포인트를 업종별로 깊게 봅니다.</p></header>
        ${industryTiles()}
      </section>
      <section class="mz-band mz-band-alt" aria-labelledby="prod-h">
        <header class="mz-band-h"><span class="mz-eyebrow">REVIEW</span><h2 id="prod-h">제품 분석</h2><p>가게에서 매일 쓰는 장비와 서비스, 요금 구조와 조건을 사장님 입장에서 비교합니다.</p></header>
        ${productTiles()}
      </section>
      <section class="mz-band" aria-labelledby="tool-h">
        <header class="mz-band-h"><span class="mz-eyebrow">TOOLS</span><h2 id="tool-h">가입 없이 쓰는 사업 도구</h2></header>
        <div class="mz-tools">${MONEY_TOOLS.map(([t, d, h]) => `<a href="${h}"><b>${t}</b><span>${d}</span></a>`).join('')}${BIZ_TOOLS.slice(0, 5).map(([, t, d, h]) => `<a href="${h}"><b>${t}</b><span>${d}</span></a>`).join('')}<a href="${TOOLS_URL}"><b>계산기 30개 전체</b><span>퇴직·건강·생활 도구까지</span></a></div>
      </section>
      <section class="mz-band" id="faq-q" aria-labelledby="faq-h">
        <header class="mz-band-h"><span class="mz-eyebrow">Q&amp;A</span><h2 id="faq-h">사장님이 가장 많이 묻는 질문</h2></header>
        <ul class="mz-faq">${categories.flatMap((c) => (c.hubQuestions || []).slice(0, 2).map(([q, slug]) => `<li><a href="/${c.slug}/${slug}/"><span class="mz-kick" style="--h:${catOf(GUIDE_TO_MAG[c.slug]).hue[0]}">${c.label}</span><strong>${escapeHtml(q)}</strong></a></li>`)).join('')}</ul>
      </section>
    </div>
    <aside class="mz-rail" aria-label="사장님 도구">
      ${lookupCard()}
      ${nowCard()}
      ${ddayCard()}
      ${indicatorCard()}
      <section class="bh-card mz-outside"><div class="bh-card-h"><span class="bh-ci">${icon('news', 17)}</span><h2>바깥 소식</h2><a class="bh-more" href="/news/">더보기 ›</a></div><div data-bh-newsbox="policy:all,biz,tax,support" data-n="0" data-stack="1"><div class="bh-skel"></div><div class="bh-skel"></div></div><p class="bh-hint">제목만 모아 원문으로 연결합니다.</p></section>
      ${aiCard()}
    </aside>
  </div>
</div>`;

  return layout({
    title: site.title,
    description: site.description,
    path: '/',
    body,
    ogImage: `${site.url}/assets/images/hero-business-korean.webp`,
    jsonLd: [itemListLd(front, '비즈헬프 주요 기사')],
  });
}

// 매거진 SSR 틀: 워커가 /mag/ 화면을 그릴 때 헤더·푸터·스타일을 그대로 쓰도록 빌드 때 껍데기를 만든다
export function magShellPage() {
  return layout({ title: '__MAG_TITLE__', description: '__MAG_DESC__', path: '__MAG_PATH__', body: '<!--MAG_BODY-->', ogImage: '__MAG_OG__', robots: '__MAG_ROBOTS__', ogType: '__MAG_OGTYPE__', extraHead: '<!--MAG_HEAD-->', bodyClass: 'bh-reading mz-page' });
}

// ---------- 사업자 상세 /biz/{번호} — 같은 화면을 Worker 가 번호별로 열고 portal.js 가 채움 ----------
export function bizPage() {
  const card = (t, k, ic) => `<section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon(ic, 17)}</span><h2>${t}</h2></div><div data-bh-x="${k}"><div class="bh-skel"></div></div></section>`;
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card" data-bh-lookup-form>
        <h1 class="bh-title">사업자 상세 조회</h1>
        <p class="bh-hint" data-bh-recent></p>
        <p style="margin:12px 0 0;font-weight:600"><span data-bh-x="sumname"></span><span data-bh-x="summary"></span></p>
      </section>
      <section class="bh-card" data-bh-nts hidden></section>
      <div data-bh-extra hidden>
        ${card('사업자 정보', 'info', 'id')}
        <section class="bh-card" data-bh-fin hidden><div class="bh-card-h"><span class="bh-ci">${icon('chart', 17)}</span><h2>경영지표 <span class="bh-badge">DART 공시</span></h2></div><div data-bh-x="fin"><div class="bh-skel"></div></div></section>
        ${card('세금계산서, 받아도 될까요', 'invoice', 'calc')}
        ${card('다음 신고 일정', 'sched', 'doc')}
        <section class="bh-card" data-bh-nps hidden></section>
        ${card('사업자등록번호 구조', 'struct', 'grid')}
      </div>
      ${promoBanner()}
    </div>
    <aside class="bh-side">${indicatorCard()}${aiCard()}</aside>
  </div></div>`;
  return layout({
    title: `사업자등록번호 상세 조회 | ${site.name}`,
    description: '사업자등록번호로 국세청 등록 상태, 세금계산서 발급 가능 여부, 신고 일정, 직원 수를 확인하세요.',
    path: '/biz/',
    body,
    robots: 'noindex, follow',
  });
}

// ---------- 사업자 조회 · 일괄 조회 · 오늘의 지표 (화면은 /js/portal.js 가 채움) ----------
export function searchPage() {
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card">
        <h1 class="bh-title" data-bh-search-title>사업자 찾기</h1>
        <p class="bh-hint" data-bh-search-alt>위쪽 검색창에 상호나 사업자번호를 넣어 찾으세요.</p>
        <p class="bh-hint">상호는 앞부분이 같은 곳을 찾습니다. 대표자 이름 검색은 법인만 됩니다(개인사업자 대표자는 가려서 보관합니다).</p>
      </section>
      <section class="bh-card" data-bh-search-out hidden></section>
      <p class="bh-hint">자료: 공정거래위원회 통신판매사업자 공개 자료(매주 갱신). 온라인 판매를 신고한 사업자만 들어 있어 모든 사업자가 나오지는 않습니다.</p>
    </div>
    <aside class="bh-side">${lookupCard()}${aiCard()}</aside>
  </div></div>`;
  return layout({
    title: `사업자 찾기 — 상호명·대표자 검색 | ${site.name}`,
    description: '상호명이나 법인 대표자 이름으로 사업자등록번호와 영업 상태를 찾으세요.',
    path: '/search/',
    body,
    robots: 'noindex, follow',
  });
}

export function lookupPage() {
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card" data-bh-lookup-form>
        <h1 class="bh-title">사업자등록번호 조회 · 휴폐업 확인</h1>
        <p class="bh-sub" style="margin:0 0 16px">국세청에 등록된 계속·휴업·폐업 상태와 과세유형, 국민연금 기준 직원 수를 무료로 확인합니다.</p>
        <p class="bh-hint" data-bh-recent>위쪽 검색창에 사업자번호(하이픈 없이)나 상호를 넣어 조회하세요.</p>
      </section>
      <section class="bh-card" data-bh-nts hidden></section>
      <section class="bh-card" data-bh-nps hidden></section>
      <section class="bh-card" data-bh-lookup-help>
        <div class="bh-card-h"><span class="bh-ci">${icon('doc', 17)}</span><h2>이럴 때 확인하세요</h2></div>
        <ul class="bh-list">
          <li><a href="/tax/"><span class="t">세금계산서 받기 전, 거래처가 폐업하지 않았는지</span></a></li>
          <li><a href="/tax/"><span class="t">간이과세자인지 일반과세자인지 (세금계산서 발급 가능 여부)</span></a></li>
          <li><a href="/register/"><span class="t">신규 거래처의 직원 규모와 업력 가늠하기</span></a></li>
        </ul>
        <p class="bh-hint">조회 결과는 국세청·국민연금공단 공공데이터 기준 참고 정보이며, 계약 전에는 사업자등록증 원본으로 다시 확인하세요.</p>
      </section>
      <section class="bh-card">
        <div class="bh-card-h"><h2>조회 결과는 어떻게 읽나요?</h2></div>
        <div class="bk-tbl"><table><thead><tr><th>표시</th><th>뜻</th><th>할 일</th></tr></thead><tbody>
          <tr><td>계속사업자</td><td>국세청에 정상 등록돼 사업 중</td><td>과세유형까지 확인 후 거래</td></tr>
          <tr><td>휴업자</td><td>휴업 신고 기간 중</td><td>재개 시점 확인, 세금계산서 수취 보류</td></tr>
          <tr><td>폐업자</td><td>폐업 신고 완료(폐업일 표시)</td><td>폐업일 이후 발행 세금계산서는 매입세액 공제가 안 될 수 있음</td></tr>
          <tr><td>일반과세자</td><td>세금계산서 발급 가능</td><td>공급가액·부가세를 나눠 받기</td></tr>
          <tr><td>간이과세자</td><td>직전 연도 공급대가 4,800만원 이상이면 세금계산서 발급 가능, 미만이면 영수증만</td><td>세금계산서를 받을 수 있는지 미리 확인</td></tr>
        </tbody></table></div>
        <p class="bh-hint">출처: 국세청 사업자등록정보 상태조회 서비스(공공데이터포털), 부가가치세법 제36조·제61조. 간이과세 기준은 바뀔 수 있으니 국세청 홈택스에서 다시 확인하세요.</p>
        <div class="faq-list">
          <div class="faq-item"><h3>Q. 상호로도 찾을 수 있나요?</h3><p>네. 상호 일부를 넣으면 국민연금 가입 사업장 목록에서 비슷한 이름을 찾아 줍니다. 국민연금에 가입하지 않은 1인 사업자는 상호로 나오지 않을 수 있어 사업자번호로 조회하는 것이 가장 정확합니다.</p></div>
          <div class="faq-item"><h3>Q. 입력한 사업자번호가 저장되나요?</h3><p>서버에 저장하지 않습니다. 최근 조회 목록은 이 브라우저에만 남으며 브라우저 저장소를 지우면 사라집니다.</p></div>
        </div>
        <p class="bh-hint">더 알아보기: <a href="/register/business-registration-number-verification-hometax/">사업자등록번호로 확인할 수 있는 정보와 진위 확인 방법</a> · <a href="/tax/tax-invoice-receipt-types-guide/">세금계산서·계산서·현금영수증 차이</a></p>
      </section>
      ${promoBanner()}
    </div>
    <aside class="bh-side">${indicatorCard()}${aiCard()}</aside>
  </div></div>`;
  return layout({
    title: `사업자등록번호 조회 · 휴폐업 확인 | ${site.name}`,
    description: '사업자등록번호나 상호로 거래처가 계속 사업 중인지, 휴업·폐업했는지와 과세유형(일반·간이)을 국세청 공공데이터로 바로 확인합니다. 국민연금 가입 사업장 기준 직원 수 추정과 확인 방법, 주의점을 함께 안내합니다.',
    path: '/lookup/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '사업자 조회', path: '/lookup/' }])],
  });
}

export function bulkPage() {
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card">
        <h1 class="bh-title">사업자 일괄 조회</h1>
        <p class="bh-sub" style="margin:0 0 14px">거래처 사업자번호를 줄바꿈이나 쉼표로 붙여넣으면 한 번에 최대 100개까지 휴·폐업 여부를 확인합니다.</p>
        <textarea class="bh-inp" data-bh-bulk-input placeholder="220-81-62517&#10;124-81-00998&#10;…" aria-label="사업자등록번호 목록"></textarea>
        <div class="bh-chips"><button type="button" class="bh-btn accent" data-bh-bulk-go>조회하기</button><button type="button" class="bh-btn ghost" data-bh-bulk-csv disabled>CSV 저장</button></div>
        <p class="bh-hint" data-bh-bulk-hint>입력한 번호는 조회에만 쓰고 저장하지 않습니다.</p>
      </section>
      <section class="bh-card" data-bh-bulk-out hidden></section>
    </div>
    <aside class="bh-side">${indicatorCard()}${aiCard()}</aside>
  </div></div>`;
  return layout({
    title: `사업자 일괄 조회 (최대 100개) | ${site.name}`,
    description: '거래처 사업자등록번호를 한 번에 최대 100개까지 넣어 계속·휴업·폐업 상태와 과세유형을 국세청 공공데이터로 조회하고 CSV로 저장합니다. 세금계산서 발행 전 거래처 정리에 씁니다.',
    path: '/lookup/bulk/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '사업자 조회', path: '/lookup/' }, { name: '일괄 조회', path: '/lookup/bulk/' }])],
  });
}

export function indicatorsPage() {
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card">
        <div class="bh-card-h"><span class="bh-ci">${icon('chart', 17)}</span><h1 data-bh-ind-title>실시간 환율</h1></div>
        <div class="bh-ind-grid" data-bh-indicators="grid"><div class="bh-skel"></div><div class="bh-skel"></div></div>
        <p class="bh-hint" data-bh-ind-src></p>
      </section>
      <section class="bh-card" id="basket" data-bh-basket>
        <div class="bh-card-h"><span class="bh-ci">${icon('store', 17)}</span><h2>장바구니 물가</h2><a class="bh-more bh-sise" href="https://sise.pinda.kr/" target="_blank" rel="noopener">농산물 시세 전체 보기 ↗</a></div>
        <p class="bh-sub" data-bh-basket-day>KAMIS 소매가격(전국 평균)을 평년과 비교합니다.</p>
        <div data-bh-basket-body><div class="bh-skel"></div><div class="bh-skel"></div><div class="bh-skel"></div></div>
      </section>
      <section class="bh-card" id="commodities" data-bh-commod>
        <div class="bh-card-h"><span class="bh-ci">${icon('coin', 17)}</span><h2>금·원자재 시세</h2></div>
        <div data-bh-commod-body><div class="bh-skel"></div><div class="bh-skel"></div></div>
        <p class="bh-hint" data-bh-commod-src></p>
      </section>
      <section class="bh-card">
        <div class="bh-card-h"><h2>사장님은 이 지표를 어디에 쓰나요?</h2></div>
        <div class="bk-tbl"><table><thead><tr><th>지표</th><th>출처·갱신</th><th>활용</th></tr></thead><tbody>
          <tr><td>환율(달러·엔·유로·위안)</td><td>한국은행 ECOS 매매기준율, 영업일 1회</td><td>수입 원자재·해외 결제 비용, 외화 견적 비교</td></tr>
          <tr><td>휘발유·경유 전국 평균</td><td>한국석유공사 오피넷, 매일</td><td>배달·화물 차량 유류비 예산</td></tr>
          <tr><td>기준금리</td><td>한국은행 ECOS, 금융통화위원회 결정 시</td><td>정책자금·대출 금리 변동 예상</td></tr>
          <tr><td>금(국내 1g)</td><td>한국거래소 금시장(금융위원회 공공데이터), 영업일 다음 날</td><td>금 거래·귀금속 업종 시세 참고</td></tr>
        </tbody></table></div>
        <div class="faq-list">
          <div class="faq-item"><h3>Q. 값 옆의 기준일은 무엇인가요?</h3><p>기관이 그 값을 공시한 날입니다. 환율은 전 영업일, 유가는 당일, 기준금리는 최근 결정 월로 표시되며 주말·공휴일에는 직전 값이 그대로 보입니다.</p></div>
          <div class="faq-item"><h3>Q. 은행에서 실제로 바꾸는 환율과 같나요?</h3><p>아닙니다. 매매기준율은 기준값이고, 실제 환전·송금 환율에는 은행별 수수료(스프레드)가 붙습니다.</p></div>
        </div>
        <p class="bh-hint">함께 보기: <a href="/bank/business-foreign-currency-account-guide/">사업자 해외송금·외화통장</a> · <a href="/support/sbiz-loan-2026-q4-guide/">2026년 4분기 정책자금 금리</a> · <a href="/sise/">농축산물 시세</a></p>
      </section>
      ${promoBanner()}
    </div>
    <aside class="bh-side">${lookupCard()}${ddayCard()}</aside>
  </div></div>`;
  return layout({
    title: `실시간 환율 — 환율·유가·기준금리 | ${site.name}`,
    description: '오늘의 원/달러·엔·유로·위안 환율(한국은행), 휘발유·경유 전국 평균가(오피넷), 기준금리를 기준일과 함께 확인합니다. 사장님이 원자재·유류비·대출 금리를 가늠할 때 어떻게 쓰는지와 자주 묻는 질문을 정리했습니다.',
    path: '/indicators/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '실시간 환율', path: '/indicators/' }])],
  });
}

// 사업자 뉴스 모아 보기 (/news/): 분류별 네이버 뉴스를 portal.js 가 불러와 카드로 채운다. 제목을 누르면 언론사 원문으로 간다.
const NEWS_CATS = [['support', '지원금'], ['startup', '창업'], ['tax', '세금'], ['market', '폐업']];
export function newsPage() {
  const tabs = [['all', '전체'], ...NEWS_CATS, ...NEWSPIC_CATS].map(([k, l], i) => `<button type="button" class="bh-tab${i ? '' : ' on'}" data-bh-nc="${k}">${l}</button>`).join('');
  const stats = [...NEWS_CATS, ...NEWSPIC_CATS].map(([k, l]) =>`<button type="button" class="bh-nstat" data-bh-nc="${k}"><span class="l">${l}</span><span class="bar"><i data-bh-nbar="${k}"></i></span><b data-bh-ncount="${k}">-</b></button>`).join('');
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card" data-bh-newspage="${NEWS_CATS.map(([k]) => k).join(',')}" data-bh-newspic="${NEWSPIC_CATS.map(([k]) => k).join(',')}">
        <div class="bh-card-h"><span class="bh-ci">${icon('news', 17)}</span><h1>사업자 뉴스</h1></div>
        <p class="bh-sub">지원금·창업·세금·폐업 소식을 언론사 기사에서 모았습니다. 제목을 누르면 그 언론사 기사로 갑니다.</p>
        <div class="bh-tabs" role="tablist">${tabs}</div>
        <div class="bh-ngrid" data-bh-ngrid><div class="bh-skel"></div><div class="bh-skel"></div><div class="bh-skel"></div></div>
        <p class="bh-hint">기사 제목·링크만 보여 주며, 사진·글의 권리는 각 언론사에 있습니다. 경제·이슈 기사는 뉴스픽 파트너스 제휴 링크로, 이용자가 읽으면 비즈헬프가 일정 수수료를 받을 수 있습니다.</p>
      </section>
    </div>
    <aside class="bh-side">
      <section class="bh-card" data-bh-nstats>
        <div class="bh-card-h"><h2>분류별 기사</h2><span class="bh-more">모두 <b class="bh-ntotal" data-bh-ntotal>-</b>건</span></div>
        <div class="bh-nstats">${stats}</div>
        <p class="bh-hint">지금 모아 둔 기사 · 누르면 그 분류로</p>
      </section>
      ${indicatorCard()}${ddayCard()}
    </aside>
  </div></div>`;
  return layout({
    robots: 'noindex, follow',
    title: `사업자 뉴스 — 지원금·창업·세금·폐업 소식 | ${site.name}`,
    description: '소상공인·자영업자에게 필요한 지원금, 창업, 세금 신고, 폐업 관련 최신 기사를 분류별로 모아 봅니다.',
    path: '/news/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '사업자 뉴스', path: '/news/' }])],
  });
}

// 기사 읽기: 헤더·푸터는 우리 것, 가운데에 정책브리핑 원문을 iframe 으로 보여 준다 (주소는 ?u=, 제목은 ?t=)
export function readPage() {
  // 기사 원문을 액자(iframe)로 보여 주고, 공유는 이 화면 주소로 → 받은 사람도 비즈헬프로 들어온다.
  // 넓게 보기를 누르면 헤더·띠를 접고 액자를 화면 가득 펼친다(다시 누르면 원래대로).
  const ib = (attr, ic, label, tag = 'button') => tag === 'a'
    ? `<a class="bh-ib" ${attr} target="_blank" rel="noopener" title="${label}" aria-label="${label}">${icon(ic, 18)}</a>`
    : `<button type="button" class="bh-ib" ${attr} title="${label}" aria-label="${label}">${icon(ic, 18)}</button>`;
  const body = `<div class="bh-wrap bh-read" data-bh-read>
    <div class="bh-read-bar">
      <a class="bh-ib" href="/" data-bh-read-back title="돌아가기" aria-label="돌아가기">${icon('back', 20)}</a>
      <div class="bh-read-tt"><b class="bh-read-t" data-bh-read-title>기사 읽기</b><small data-bh-read-src></small></div>
      <div class="bh-read-act">
        ${ib('data-bh-share="native"', 'share', '공유')}
        ${ib('data-bh-share="copy"', 'link', '링크 복사')}
        ${ib('data-bh-share="fb"', 'fb', '페이스북에 공유', 'a')}
        ${ib('data-bh-share="x"', 'x', 'X에 공유', 'a')}
        <a class="bh-ib" data-bh-read-origin target="_blank" rel="noopener nofollow" title="원문 새 창" aria-label="원문 새 창">${icon('ext', 18)}</a>
        <button type="button" class="bh-ib" data-bh-read-wide title="넓게 보기" aria-label="넓게 보기" aria-pressed="false"><span class="i-on">${icon('expand', 18)}</span><span class="i-off">${icon('shrink', 18)}</span></button>
      </div>
    </div>
    <div class="bh-read-copied" data-bh-read-copied hidden>링크를 복사했습니다</div>
    <iframe class="bh-read-frame" title="기사 원문" data-bh-read-frame referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"></iframe>
    <div class="bh-read-blocked" data-bh-read-blocked hidden>
      <img data-bh-og="image" alt="" referrerpolicy="no-referrer" hidden />
      <div class="bh-read-pv">
        <small data-bh-read-host></small>
        <h2 data-bh-og="title"></h2>
        <p data-bh-og="desc"></p>
        <a class="bh-btn accent" data-bh-read-go target="_blank" rel="noopener nofollow">원문 이어 읽기 ${icon('ext', 16)}</a>
        <p class="bh-hint">이 언론사는 다른 사이트 안에서 기사 보기를 막아 두어 요약만 보여 드립니다. 공유 버튼은 그대로 쓸 수 있습니다.</p>
      </div>
    </div>
    <p class="bh-hint bh-read-note" data-bh-read-note>글·사진의 권리는 원 게시처에 있습니다. 화면이 비어 있으면 ${icon('ext', 13)} 원문 새 창을 눌러 주세요.</p>
  </div>`;
  return layout({
    title: `기사 읽기 | ${site.name}`,
    description: '사업자 뉴스와 정책브리핑 기사를 비즈헬프 안에서 읽고 공유하세요.',
    path: '/read/',
    body,
    robots: 'noindex, follow',
    bodyClass: 'bh-reading',
    slim: true,
  });
}

export function sitesPage() {
  const card = (g) => `<section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon('grid', 17)}</span><h2><a href="${g.root}" target="_blank" rel="noopener">${g.title}</a></h2></div>
        <p class="bh-sub">${g.badge} · ${g.desc}</p>
        <div class="bh-tiles">${g.items.map(([t, host, h, d]) => `<a class="bh-tile" href="${h}" target="_blank" rel="noopener"><b>${t}</b><span>${d}</span><span>${host} ↗</span></a>`).join('')}</div></section>`;
  const body = `<div class="bh-wrap bh-page"><div class="bh-main">
      <section class="bh-card"><div class="bh-card-h"><h1>비즈헬프 사이트 모음</h1></div><p class="bh-sub">비즈헬프와 함께 운영하는 사이트를 한곳에 모았습니다. 전체 목록은 <a href="${sitesHub.url}" target="_blank" rel="noopener">${sitesHub.url.replace('https://', '').replace(/\/$/, '')}</a>에서도 볼 수 있습니다.</p></section>
      ${siteGroups.map(card).join('')}
    </div></div>`;
  return layout({
    robots: 'noindex, follow',
    title: `사이트 모음 | ${site.name}`,
    description: '비즈헬프와 팁스피디아·애드블스·놀러가 등 함께 운영하는 사이트를 한눈에 모아 볼 수 있는 페이지입니다.',
    path: '/sites/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '사이트 모음', path: '/sites/' }])],
  });
}

// 마케팅 책 허브 (/books/): 상황별 책 카드 → book.pinda.kr 서평 페이지. 구매 버튼·제휴 링크는 넣지 않는다(북핀다 쪽에서 고지).
export function booksPage() {
  const all = new Map(bookGroups.flatMap((g) => g.books.map((b) => [b[0], b])));
  const count = all.size;
  const href = (isbn) => `${BOOK_SITE}/books/${isbn}`;
  const [y, m, d] = BOOKS_CHECKED.split('-');
  const checked = `${y}년 ${Number(m)}월 ${Number(d)}일`;
  const order = readingOrder.map(([isbn, why], i) => { const b = all.get(isbn); return `<li><a class="bk-cv" href="${href(isbn)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><img src="${BOOK_SITE}/covers/${isbn}.webp" alt="" width="46" height="64" loading="lazy" decoding="async" /></a><span><a href="${href(isbn)}" target="_blank" rel="noopener"><b>${i + 1}. ${escapeHtml(b[1])}</b></a> — ${escapeHtml(why)}</span></li>`; }).join('');
  const table = `<div class="bk-tbl"><table><thead><tr><th>상황</th><th>이런 고민이라면</th><th>읽을 책</th></tr></thead><tbody>${bookGroups.map((g) => `<tr><td><a href="#${g.id}">${escapeHtml(g.label)}</a></td><td>${escapeHtml(g.worry)}</td><td>${g.books.map((b) => escapeHtml(b[1])).join(', ')}</td></tr>`).join('')}</tbody></table></div>`;
  const card = (b) => `<a class="bk-card" href="${href(b[0])}" target="_blank" rel="noopener"><img class="bk-img" src="${BOOK_SITE}/covers/${b[0]}.webp" alt="${escapeHtml(b[1])} 표지" width="64" height="90" loading="lazy" decoding="async" /><span class="bk-tx"><b>${escapeHtml(b[1])}</b><span class="bk-au">${escapeHtml(b[2])}</span><span class="bk-sum">${escapeHtml(b[3])}</span><span class="bk-go">서평 보기 ↗</span></span></a>`;
  const groups = bookGroups.map((g) => `<section class="bh-card" id="${g.id}"><div class="bh-card-h"><span class="bh-ci">${icon('book', 17)}</span><h2>${escapeHtml(g.q)}</h2></div>
        <p class="bh-sub">${escapeHtml(g.answer)}</p>
        <div class="bk-grid">${g.books.map(card).join('')}</div></section>`).join('\n      ');
  const faq = `<div class="faq-list">${bookFaq.map((f) => `<div class="faq-item"><h3>Q. ${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}</div>`;
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon('book', 17)}</span><h1>사장님 마케팅 책 추천 ${count}권, 무엇부터 읽을까?</h1></div>
        <p class="bk-lead"><strong>처음이라면 1페이지 마케팅 플랜 → 무기가 되는 스토리 → 스토리 설계자 순서로 읽으세요.</strong> 내 마케팅의 빈칸을 찾고, 고객이 알아듣는 메시지를 정한 뒤, 그 메시지를 카피로 옮기는 순서입니다. 손님이 늘어나면 설득의 심리학과 마케팅 설계자로 넘어가면 됩니다.</p>
        <ol class="bk-order">${order}</ol>
        <h2 class="bk-h2">상황별로 고르면 어떤 책?</h2>
        ${table}
        <p class="bh-hint">책 요지는 북핀다(book.pinda.kr) 서평 기준이며 ${checked}에 확인했습니다. 카드를 누르면 북핀다 서평 페이지가 새 창으로 열립니다.</p>
      </section>
      ${groups}
      <section class="bh-card"><div class="bh-card-h"><h2>자주 묻는 질문</h2></div>${faq}
        <p class="bk-more"><a href="${BOOK_SITE}/category/marketing" target="_blank" rel="noopener">book.pinda.kr 에서 서평·가격 보기 ↗</a> · <a href="${BOOK_SITE}/guide/psychology-marketing" target="_blank" rel="noopener">심리 마케팅 책 읽는 순서 ↗</a></p>
      </section>
    </div>
    <aside class="bh-side">${lookupCard()}${ddayCard()}</aside>
  </div></div>`;
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: '사장님 마케팅·설득심리 책',
    itemListElement: [...all.values()].map((b, i) => ({ '@type': 'ListItem', position: i + 1, url: href(b[0]), name: b[1] })),
  };
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: bookFaq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  return layout({
    title: `사장님 마케팅 책 추천 ${count}권, 읽는 순서와 상황별 고르기 | ${site.name}`,
    description: `첫 손님 모으기·브랜드 메시지·카피·설득 심리 4가지 상황별로 사장님이 읽을 마케팅 책 ${count}권을 정리했습니다. 처음이라면 1페이지 마케팅 플랜부터, 읽는 순서와 책별 한 줄 요지를 확인하세요.`,
    path: '/books/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '마케팅 책', path: '/books/' }]), itemList, faqLd],
  });
}

// 농축산물 시세 (/sise/): 표는 worker-entry.js 가 KAMIS 자료로 [data-sise-ssr] 를 채운다(시세핀다와 같은 원천).
export function sisePage() {
  const faq = [
    ['이 가격은 도매가인가요, 소매가인가요?', '한국농수산식품유통공사(aT) KAMIS가 전국 주요 매장에서 조사한 소매가격(전국 평균)입니다. 식당 발주에 쓰는 도매가와는 다르니 원가 계산에는 거래처 견적과 함께 보세요.'],
    ['가격은 언제 바뀌나요?', 'KAMIS 소매가격은 평일 하루 한 번 집계되며, 이 화면은 집계가 끝난 뒤의 값을 보여 줍니다. 주말·공휴일에는 직전 평일 값이 기준입니다.'],
  ];
  const faqHtml = `<div class="faq-list">${faq.map(([q, a]) => `<div class="faq-item"><h3>Q. ${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p></div>`).join('')}</div>`;
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon('basket', 17)}</span><h1>오늘 농축산물 시세, 어떤 품목이 올랐을까?</h1></div>
        <div data-sise-ssr><p class="bh-hint">시세를 잠시 불러오지 못했습니다. 잠시 후 다시 확인해 주세요. 전체 시세는 <a href="https://sise.pinda.kr" target="_blank" rel="noopener">시세핀다(sise.pinda.kr)</a>에서도 볼 수 있습니다.</p></div>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>사장님은 시세를 어떻게 활용하면 좋을까?</h2></div>
        <ul class="sz-tips">
          <li><b>메뉴 원가 점검</b> — 전주 대비 10% 넘게 오른 재료가 주메뉴에 들어가면 1인분 원가를 다시 계산해 보세요.</li>
          <li><b>발주 시점 조절</b> — 오르는 중인 품목은 필요한 양만, 내린 품목은 저장성이 좋다면 넉넉히 들이는 식으로 나눠 봅니다.</li>
          <li><b>이번 주 메뉴·행사</b> — 값이 내린 제철 재료는 오늘의 메뉴나 행사 품목으로 쓰기 좋습니다.</li>
        </ul>
        <p class="bh-hint">품목 이름을 누르면 시세핀다의 품목 상세(평년 비교·추이)로 이동합니다.</p>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>자주 묻는 질문</h2></div>${faqHtml}</section>
    </div>
    <aside class="bh-side">${lookupCard()}${ddayCard()}</aside>
  </div></div>`;
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  return layout({
    title: `오늘 농축산물 시세, 채소·과일·고기·생선 가격 전주 대비 | ${site.name}`,
    description: '오늘 채소·과일·축산·수산 소매가격과 전일·전주·1년 전 대비 등락을 분류별 표로 확인하세요. 일주일 새 가장 많이 오른·내린 품목을 먼저 알려 드립니다. 출처 KAMIS.',
    path: '/sise/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '농축산물 시세', path: '/sise/' }]), faqLd],
  });
}

// 비즈헬프 자체 계산기 (/tools/<slug>/) — data/biz-tools.mjs. 계산은 브라우저에서만 한다.
const TOOL_HELPERS = "const $=(i)=>document.getElementById(i);const won=(n)=>Math.round(n).toLocaleString('ko-KR');const out=(a,b)=>{$('t-res').innerHTML='<b>'+a+'</b>'+(b?'<span>'+b+'</span>':'');};";
export function bizToolPage(t) {
  const tPath = t.path || `/tools/${t.slug}/`;
  const [pName, pPath] = t.parent || ['계산기 모음', '/calc/'];
  const extra = (t.extra || '') + (t.slug === 'industry-code' ? popularCodesSection() : '');
  const ckDate = t.checked || (t.path ? START_CHECKED : TOOLS_CHECKED);
  const [y, m, d] = ckDate.split('-');
  const checked = `${y}년 ${Number(m)}월 ${Number(d)}일`;
  const faqHtml = `<div class="faq-list">${t.faq.map(([q, a]) => `<div class="faq-item"><h3>Q. ${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p></div>`).join('')}</div>`;
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main${t.large ? ' bt-xl' : ''}">
      <section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon('calc', 17)}</span><h1>${escapeHtml(t.h1)}</h1></div>
        <p class="bt-lead">${t.answer}</p>
        <form class="bt-form" onsubmit="return false">${t.form}<button type="button" id="t-go" class="bt-go">${t.button || '계산하기'}</button></form>
        <div class="bt-res" id="t-res" aria-live="polite"></div>
        <p class="bh-hint">입력값은 이 브라우저 안에서만 계산하고 저장·전송하지 않습니다. 결과는 추정치이며 실제 금액은 개별 사정에 따라 다를 수 있습니다(<a href="/disclaimer/">면책 고지</a>).</p>
      </section>
      ${extra}
      <section class="bh-card"><div class="bh-card-h"><h2>어떤 기준으로 판단하나요?</h2></div>
        <div class="bk-tbl"><table><thead><tr><th>항목</th><th>기준</th><th>근거</th></tr></thead><tbody>${t.basis.map(([a, b, c]) => `<tr><td>${escapeHtml(a)}</td><td>${escapeHtml(b)}</td><td>${escapeHtml(c)}</td></tr>`).join('')}</tbody></table></div>
        <p class="bh-hint">기준일 ${checked} · ${t.sources ? `출처(${checked} 확인): ${t.sources.map(([l, u]) => `<a href="${u}" target="_blank" rel="noopener">${escapeHtml(l)}</a>`).join(', ')}` : '법령 원문: <a href="https://www.law.go.kr" target="_blank" rel="noopener">국가법령정보센터</a>'}. 제도가 바뀌면 이 화면의 기준을 고칩니다.</p>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>예를 들면 얼마일까?</h2></div>
        <ul class="sz-tips">${t.examples.map(([a, b]) => `<li><b>${escapeHtml(a)}</b> → ${escapeHtml(b)}</li>`).join('')}</ul>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>자주 묻는 질문</h2></div>${faqHtml}</section>
      <section class="bh-card"><div class="bh-card-h"><h2>함께 보면 좋은 글·도구</h2></div>
        <ul class="sz-tips">${t.related.map(([h, l]) => `<li><a href="${h}">${escapeHtml(l)}</a></li>`).join('')}<li><a href="${pPath}">${pName} 보기</a></li></ul>
      </section>
    </div>
    <aside class="bh-side">${lookupCard()}${ddayCard()}</aside>
  </div></div>
<script>(function(){${TOOL_HELPERS}${t.script}document.getElementById('t-go').addEventListener('click',f);document.querySelectorAll('.bt-form input,.bt-form select').forEach(function(i){i.addEventListener('change',f);});document.querySelector('.bt-form').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();f();}});f();})();</script>`;
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const appLd = { '@context': 'https://schema.org', '@type': 'WebApplication', name: t.name, applicationCategory: 'BusinessApplication', operatingSystem: 'Web', url: `${site.url}${tPath}`, offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' }, dateModified: ckDate };
  return layout({
    title: `${t.title} | ${site.name}`,
    description: t.description,
    path: tPath,
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: pName, path: pPath }, { name: t.name, path: tPath }]), appLd, faqLd],
  });
}

function popularCodesSection() {
  return `<section class="bh-card"><div class="bh-card-h"><h2>자주 찾는 업종코드는?</h2></div>
        <p class="bh-sub">소상공인·1인사업자가 많이 고르는 업종 24개입니다. 경비율은 2025년 귀속 소득(2026년 5월 신고)에 적용하는 값입니다.</p>
        <div class="bk-tbl"><table><thead><tr><th>업종코드</th><th>업종</th><th>단순경비율</th><th>기준경비율</th></tr></thead><tbody>${POPULAR_CODES.map(([c, n, s1, so, k]) => `<tr><td>${c}</td><td>${escapeHtml(n)}</td><td>${s1}%${so != null ? ` (4천만원 초과분 ${so}%)` : ''}</td><td>${k}%</td></tr>`).join('')}</tbody></table></div>
        <p class="bh-hint">출처: 국세청 고시 제2026-14호 「2025년 귀속 경비율 고시」(2026.3.30.). 업종코드 전체는 위 검색창이나 홈택스·손택스 업종코드 조회에서 확인할 수 있습니다.</p>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>업종코드는 어떻게 고르나요?</h2></div>
        <ol class="bt-steps">
          <li><b>실제로 파는 것 기준</b> — 간판 이름이 아니라 매출이 나오는 재화·용역으로 고릅니다. 카페에서 원두를 같이 팔아도 주매출이 음료면 커피숍입니다.</li>
          <li><b>판매 방식 확인</b> — 같은 옷이라도 매장 판매는 의류 소매, 온라인 판매는 전자상거래업처럼 코드가 다릅니다.</li>
          <li><b>인적용역(940***)과 구분</b> — 사업장 없이 혼자 용역을 제공하는 프리랜서는 940번대(예: 940909 컴퓨터프로그래머)를 쓰는 경우가 많고, 사업자등록을 하면 사업 내용에 맞는 업종(예: 722000)을 고르기도 합니다.</li>
          <li><b>허가 업종 확인</b> — 음식점·학원처럼 인허가가 필요한 업종은 허가 내용과 업종이 맞아야 합니다.</li>
        </ol>
      </section>`;
}

// 사업자등록 도우미 (/start/): 등록 전 결정 4가지 → 신청 → 등록 후 할 일
export function startHubPage() {
  const steps = [
    ['1', '개인으로 할까, 법인으로 할까?', '예상 이익별 세금과 책임·비용 차이를 비교합니다.', '/start/individual-or-corporation/', '개인·법인 비교'],
    ['2', '간이과세자가 될 수 있을까?', '연 매출 1억400만원 기준과 배제 업종, 예상 부가세를 비교합니다.', '/start/simplified-or-general/', '간이·일반 판단기'],
    ['3', '업종코드는 무엇일까?', '국세청 경비율 표 1,542개에서 내 업종을 찾습니다.', '/start/industry-code/', '업종코드 찾기'],
    ['4', '무엇을 준비해 어떻게 신청할까?', '내 상황별 서류 체크리스트와 홈택스 신청 순서를 봅니다.', '/start/apply/', '준비서류·신청 순서'],
  ];
  const after = [
    ['사업용 계좌·카드 등록', '홈택스에 사업용 계좌·신용카드를 등록하면 경비 자료가 자동으로 모입니다(복식부기의무자는 사업용 계좌 신고 의무).', '/bank/business-bank-account-opening-guide/'],
    ['부가가치세 신고', '일반과세자는 1월·7월 25일까지 6개월분, 간이과세자는 다음 해 1월 25일까지 1년분을 신고합니다.', '/tax/vat-filing-period-guide/'],
    ['직원을 뽑았다면', '4대보험 사업장 성립·취득신고와 매달 원천세(지급한 달 다음 달 10일) 신고가 시작됩니다.', '/insurance/business-4major-insurance-registration-guide/'],
    ['종합소득세', '다음 해 5월 1일~31일에 1년 소득을 신고합니다(성실신고확인 대상은 6월 30일).', '/tax/income-tax-filing-expense-guide/'],
    ['통신판매업 신고', '온라인으로 판매하면 사업자등록 후 시·군·구(정부24)에 통신판매업을 신고합니다.', '/register/business-registration-checklist/'],
  ];
  const faq = [
    ['사업을 시작하기 전에 등록해도 되나요?', '네. 신규 사업자는 사업 개시일 전에도 등록할 수 있습니다(부가가치세법 제8조 제1항 단서). 인테리어·장비를 사기 전에 등록하면 세금계산서를 사업자번호로 받아 매입세액을 공제받기 쉽습니다.'],
    ['직장인도 사업자등록을 할 수 있나요?', '세법상 제한은 없지만 회사 취업규칙의 겸업 금지 조항을 확인해야 합니다. 사업소득은 다음 해 5월 근로소득과 합쳐 종합소득세로 신고합니다.'],
    ['등록하는 데 돈이 드나요?', '개인사업자 등록 자체는 수수료가 없습니다. 허가 업종의 영업신고 수수료, 통신판매업 등록면허세 등은 업종별로 따로 듭니다.'],
  ];
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon('doc', 17)}</span><h1>사업자등록 도우미, 무엇부터 정하면 될까?</h1></div>
        <p class="bt-lead">개인사업자 등록은 <b>사업을 시작한 날부터 20일 안에</b>(시작 전에도 가능) 홈택스나 세무서에 신청하고, 등록증은 보통 <b>2일 안에</b> 나옵니다. 신청 화면에서 막히지 않으려면 아래 네 가지를 먼저 정하세요: ① 개인·법인 ② 간이·일반과세 ③ 업종코드 ④ 준비서류.</p>
        <div class="st-steps">${steps.map(([n, q, d, h, l]) => `<a class="st-step" href="${h}"><span class="n">${n}</span><b>${q}</b><span>${d}</span><em>${l} →</em></a>`).join('')}</div>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>등록한 뒤에는 무엇을 해야 하나요?</h2></div>
        <div class="bk-tbl"><table><thead><tr><th>할 일</th><th>내용</th><th>자세히</th></tr></thead><tbody>${after.map(([a, b, h]) => `<tr><td>${a}</td><td>${b}</td><td><a href="${h}">보기</a></td></tr>`).join('')}</tbody></table></div>
        <p class="bh-hint">기준일 2026년 11월 14일 · 근거: 부가가치세법 제8조·제48~49조·제67조, 소득세법 제70조·제128조, 전자상거래법 제12조. 신고 일정은 <a href="/calc/">계산기 모음</a>과 오른쪽 D-day에서도 확인할 수 있습니다.</p>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>자주 묻는 질문</h2></div><div class="faq-list">${faq.map(([q, a]) => `<div class="faq-item"><h3>Q. ${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p></div>`).join('')}</div></section>
      <section class="bh-card"><div class="bh-card-h"><h2>더 읽어 보기</h2></div>
        <ul class="sz-tips"><li><a href="/register/sole-proprietor-registration-hometax/">개인사업자 등록 절차와 필요서류</a></li><li><a href="/register/business-registration-checklist/">사업자등록 후 필수 체크리스트</a></li><li><a href="/register/business-type-code-guide/">업종코드 선택과 변경 방법</a></li><li><a href="/register/">사업자등록 가이드 전체</a></li></ul>
      </section>
    </div>
    <aside class="bh-side">${lookupCard()}${ddayCard()}</aside>
  </div></div>`;
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const howTo = { '@context': 'https://schema.org', '@type': 'HowTo', name: '개인사업자 등록 준비와 신청', step: steps.map(([n, q, d, h]) => ({ '@type': 'HowToStep', position: Number(n), name: q, text: d, url: `${site.url}${h}` })) };
  return layout({
    title: `사업자등록 도우미 — 개인·법인, 간이·일반, 업종코드, 준비서류 한 번에 | ${site.name}`,
    description: '사업자등록 전에 정할 네 가지(개인·법인, 간이·일반과세, 업종코드, 준비서류)를 도구로 차례대로 정하고 홈택스 신청 순서와 등록 후 할 일까지 확인합니다. 20일 신청 기한, 2일 발급 등 근거 법령과 기준일을 함께 적었습니다.',
    path: '/start/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '사업자등록 도우미', path: '/start/' }]), howTo, faqLd],
  });
}

// 세금 신고 일정표 (/tax-calendar/): 법정 기한 규칙 표 + 다가오는 기한(브라우저에서 오늘 기준 계산, 주말은 다음 월요일로)
const TAX_RULES = [
  ['원천세', '직원 급여·프리랜서 대가를 지급한 사업자', '지급한 달의 다음 달 10일(반기납부 승인 시 7월 10일·1월 10일)', '소득세법 제128조'],
  ['부가가치세(개인 일반과세자)', '일반과세자', '1기 확정 7월 25일, 2기 확정 다음 해 1월 25일(4월·10월은 세무서 예정고지 납부)', '부가가치세법 제48조·제49조'],
  ['부가가치세(간이과세자)', '간이과세자', '1년분을 다음 해 1월 25일까지(7월은 예정부과 고지)', '부가가치세법 제66조·제67조'],
  ['부가가치세(법인)', '법인사업자', '4월·7월·10월·다음 해 1월 25일(소규모 법인은 예정고지)', '부가가치세법 제48조·제49조'],
  ['사업장현황신고', '부가세 면세 개인사업자(학원·병의원 등)', '다음 해 2월 10일', '소득세법 제78조'],
  ['지급명세서(연간)', '근로·퇴직·사업소득 지급 사업자', '다음 해 3월 10일(이자·배당·기타소득은 2월 말일)', '소득세법 제164조'],
  ['간이지급명세서(사업소득)', '프리랜서 사업소득 지급 사업자', '지급한 달의 다음 달 말일', '소득세법 제164조의3'],
  ['종합소득세', '개인사업자·프리랜서', '다음 해 5월 31일(성실신고확인 대상 6월 30일)', '소득세법 제70조·제70조의2'],
  ['종합소득세 중간예납', '직전 연도 종합소득이 있는 개인사업자', '11월 30일(세무서 고지서 납부)', '소득세법 제65조'],
  ['법인세', '12월 결산 법인', '사업연도 종료일이 속한 달 말일부터 3개월(다음 해 3월 31일)', '법인세법 제60조'],
  ['법인세 중간예납', '12월 결산 법인', '8월 31일', '법인세법 제63조'],
];
export function taxCalendarPage() {
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon('clock', 17)}</span><h1>세금 신고 일정, 이번 달에는 무엇을 내야 할까?</h1></div>
        <p class="bt-lead">직원이 있으면 <b>매달 10일 원천세</b>, 개인 일반과세자는 <b>1월·7월 25일 부가세</b>, 개인사업자는 <b>5월 31일 종합소득세</b>가 기본입니다. 기한이 토요일·일요일·공휴일이면 그다음 날까지 내면 됩니다(국세기본법 제5조). 아래는 오늘부터 다가오는 기한입니다.</p>
        <div class="tc-list" data-tc-list><div class="bh-skel"></div><div class="bh-skel"></div><div class="bh-skel"></div></div>
        <p class="bh-hint">주말과 양력 공휴일(신정·삼일절·어린이날·현충일·광복절·개천절·한글날·성탄절)은 다음 날로 옮겨 표시합니다. 설·추석 연휴와 대체공휴일은 반영하지 않았으니 홈택스에서 확인하세요.</p>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>세목별 신고 기한은 어떻게 정해져 있나요?</h2></div>
        <div class="bk-tbl"><table><thead><tr><th>신고</th><th>대상</th><th>기한</th><th>근거</th></tr></thead><tbody>${TAX_RULES.map(([a, b, c, d]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td><td>${d}</td></tr>`).join('')}</tbody></table></div>
        <p class="bh-hint">기준일 2026년 11월 14일 · 국세청·국가법령정보센터 기준. 4대보험 보수총액신고(매년 3월 10일, 근로복지공단·국민건강보험공단)도 직원이 있으면 함께 챙기세요.</p>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>기한을 놓치면 어떻게 되나요?</h2></div>
        <ul class="sz-tips"><li><b>무신고가산세</b> — 신고하지 않은 세액의 20%(부정행위 40%), 기한 후 1개월 안에 신고하면 50% 감면(국세기본법 제47조의2·제48조).</li><li><b>납부지연가산세</b> — 미납 세액 × 하루 0.022%(국세기본법 제47조의4).</li><li><b>원천세</b>를 늦게 내면 원천징수 등 납부지연가산세(미납액의 3% + 하루 0.022%, 고지 전까지 합계 10% 한도, 국세기본법 제47조의5)가 붙습니다.</li></ul>
        <p class="bh-hint">자세히: <a href="/tax/tax-penalty-types-guide/">가산세 종류와 부과 기준</a> · <a href="/tax/vat-filing-period-guide/">부가가치세 신고기간 총정리</a> · <a href="/guide/withholding-tax-rates-deadlines/">원천세 세율·기한</a></p>
      </section>
      <section class="bh-card"><div class="bh-card-h"><h2>자주 묻는 질문</h2></div><div class="faq-list">
        <div class="faq-item"><h3>Q. 직원이 없어도 원천세를 신고하나요?</h3><p>급여·프리랜서 대가 등 원천징수 대상 소득을 지급하지 않은 달에는 신고할 것이 없습니다. 지급한 달이 있으면 그다음 달 10일까지 신고·납부합니다.</p></div>
        <div class="faq-item"><h3>Q. 간이과세자도 7월에 부가세를 내나요?</h3><p>간이과세자는 1년에 한 번 1월에 신고합니다. 다만 직전 연도 납부세액이 있으면 7월에 세무서가 그 절반을 예정부과 고지할 수 있어 고지서가 오면 납부합니다.</p></div>
      </div></section>
    </div>
    <aside class="bh-side">${lookupCard()}${ddayCard()}</aside>
  </div></div>
<script>(function(){var el=document.querySelector('[data-tc-list]');if(!el)return;var n=new Date(),t=new Date(n.getFullYear(),n.getMonth(),n.getDate()),L=[];
for(var y=t.getFullYear();y<=t.getFullYear()+1;y++){for(var m=0;m<12;m++){L.push([new Date(y,m,10),'원천세 신고·납부','직원·프리랜서에게 지급한 달의 다음 달']);L.push([new Date(y,m+1,0),'간이지급명세서(사업소득)','프리랜서 대가를 지급한 경우']);}
L.push([new Date(y,0,25),'부가세 확정신고','2기(개인 일반·법인), 간이과세자 1년분'],[new Date(y,3,25),'부가세 예정신고','1기 법인(개인은 예정고지 납부)'],[new Date(y,6,25),'부가세 확정신고','1기(개인 일반·법인)'],[new Date(y,9,25),'부가세 예정신고','2기 법인(개인은 예정고지 납부)'],[new Date(y,1,10),'사업장현황신고','면세 개인사업자'],[new Date(y,2,10),'지급명세서(근로·사업·퇴직)','연간 제출'],[new Date(y,2,31),'법인세 신고','12월 결산 법인'],[new Date(y,4,31),'종합소득세 신고','개인사업자·프리랜서'],[new Date(y,7,31),'법인세 중간예납','12월 결산 법인'],[new Date(y,10,30),'종합소득세 중간예납','고지서 납부']);}
var FX=['1-1','3-1','5-5','6-6','8-15','10-3','10-9','12-25'];var sh=function(d){d=new Date(d);while(d.getDay()===0||d.getDay()===6||FX.indexOf((d.getMonth()+1)+'-'+d.getDate())>=0)d.setDate(d.getDate()+1);return d;};
el.innerHTML='<div class="bk-tbl"><table><thead><tr><th>기한</th><th>신고</th><th>대상</th><th>남은 날</th></tr></thead><tbody>'+L.map(function(x){return [sh(x[0]),x[1],x[2]];}).filter(function(x){return x[0]>=t;}).sort(function(a,b){return a[0]-b[0];}).slice(0,10).map(function(x){var d=Math.round((x[0]-t)/864e5);return '<tr><td>'+x[0].getFullYear()+'.'+(x[0].getMonth()+1)+'.'+x[0].getDate()+'</td><td>'+x[1]+'</td><td>'+x[2]+'</td><td>'+(d===0?'오늘':'D-'+d)+'</td></tr>';}).join('')+'</tbody></table></div>';})();</script>`;
  return layout({
    title: `세금 신고 일정 2026·2027 — 원천세·부가세·종합소득세·법인세 기한 한눈에 | ${site.name}`,
    description: '오늘 기준으로 다가오는 세금 신고 기한 10개(원천세·부가세·종합소득세·법인세·지급명세서)를 D-day로 보여 주고, 세목별 신고 대상·기한·근거 법령을 표로 정리했습니다. 기한을 놓쳤을 때 가산세와 자주 묻는 질문도 함께 확인하세요.',
    path: '/tax-calendar/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '세금 신고 일정', path: '/tax-calendar/' }])],
  });
}

// 계산기 모음 (/calc/): 자체 계산기 + 기존 도구
export function calcHubPage() {
  const groups = [
    ['세금', [['세금 신고 일정', '다가오는 기한과 세목별 기한표', '/tax-calendar/'], ['부가세 계산', '매출·매입을 넣고 납부 예상액', '/tools/vat/'], ['종합소득세 계산', '과세표준으로 산출세액·지방소득세', '/tools/income-tax/'], ['세금계산서 계산', '공급가액·부가세 나누기', '/tools/bill/']]],
    ['직원·인건비', [['급여·3.3% 계산', '정규직·일용직·프리랜서 공제액', '/tools/payroll/'], ['주휴수당 계산', '시급·주 근무시간으로', '/tools/weekly-holiday-pay/'], ['연차 계산', '입사일 기준 연차 일수', '/tools/annual-leave/'], ['퇴직금 계산', '평균임금으로 법정 퇴직금', '/tools/severance-pay/']]],
    ['가게 운영·보험료', [['배달앱 주문 1건 손익', '수수료·배달비·광고비 빼고 남는 돈', '/tools/delivery-fee/'], ['국민연금 보험료(지역가입자)', '월 소득별 2026·2027 보험료', '/tools/national-pension/']]],
    ['창업·등록', [['사업자등록 도우미', '등록 전 정할 4가지', '/start/'], ['개인·법인 비교', '이익별 세금', '/start/individual-or-corporation/'], ['간이·일반 판단기', '간이과세 가능 여부·예상 부가세', '/start/simplified-or-general/'], ['업종코드 찾기', '코드·경비율 검색', '/start/industry-code/']]],
    ['장부·조회', [['간편회계시스템', '거래만 적으면 손익·부가세', '/accounting/'], ['사업자 상태 조회', '휴·폐업과 과세 유형', '/lookup/'], ['여러 사업자 한 번에 조회', '거래처 목록 일괄 확인', '/lookup/bulk/']]],
  ];
  const body = `<div class="bh-wrap bh-page"><div class="bh-cols">
    <div class="bh-main">
      <section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon('calc', 17)}</span><h1>사장님 계산기 모음, 세금·인건비를 바로 계산하려면?</h1></div>
        <p class="bt-lead">부가세·종합소득세 같은 <b>세금</b>, 급여·주휴수당·연차·퇴직금 같은 <b>직원 인건비</b>를 가입 없이 계산할 수 있습니다. 계산기마다 근거 법령·고시와 기준일, 예시, 자주 묻는 질문을 함께 적어 두었습니다.</p>
      </section>
      ${groups.map(([g, items]) => `<section class="bh-card"><div class="bh-card-h"><h2>${g} 계산기</h2></div><div class="bh-tiles">${items.map(([t, d, h]) => `<a class="bh-tile" href="${h}"><b>${t}</b><span>${d}</span></a>`).join('')}</div></section>`).join('')}
      <section class="bh-card"><div class="bh-card-h"><h2>계산 결과는 얼마나 믿어도 되나요?</h2></div>
        <p>계산기는 공개된 법령·고시의 기준(세율, 최저임금, 퇴직금 산식 등)을 입력값에 적용한 추정치입니다. 감면·공제, 개별 근로계약, 기관의 결정에 따라 실제 금액은 달라질 수 있으니 신고·지급 전에는 홈택스, 고용노동부(1350), 세무 전문가에게 확인하세요.</p>
      </section>
    </div>
    <aside class="bh-side">${lookupCard()}${ddayCard()}</aside>
  </div></div>`;
  return layout({
    title: `사장님 계산기 모음 — 부가세·종합소득세·주휴수당·연차·퇴직금 | ${site.name}`,
    description: '부가세·종합소득세·세금계산서 등 세금 계산기와 급여·주휴수당·연차·퇴직금 등 직원 인건비 계산기를 가입 없이 씁니다. 계산기마다 근거 법령과 기준일, 예시, 자주 묻는 질문을 함께 정리했습니다.',
    path: '/calc/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '계산기 모음', path: '/calc/' }])],
  });
}

export function menuPage() {
  const groups = [
    ['사업자 조회·지표', 'id', [['사업자 조회', '사업자번호·상호명·대표자로 찾기', '/lookup/'], ['실시간 환율', '환율·유가·기준금리', '/indicators/']]],
    ['창업·사업자등록', 'doc', [['사업자등록 도우미', '등록 전 정할 4가지', '/start/'], ['개인·법인 비교', '이익별 세금 비교', '/start/individual-or-corporation/'], ['간이·일반 판단기', '1억400만원·업종 기준', '/start/simplified-or-general/'], ['업종코드 찾기', '국세청 경비율 표 1,542개', '/start/industry-code/'], ['준비서류·신청 순서', '홈택스 8단계', '/start/apply/']]],
    ['세금 계산기', 'calc', [['세금 신고 일정', '다가오는 기한 D-day', '/tax-calendar/'], ['부가세 계산', '매출·매입 부가세', '/tools/vat/'], ['종합소득세 계산', '과세표준별 산출세액', '/tools/income-tax/'], ['세금계산서 계산', '공급가액·세액', '/tools/bill/'], ['계산기 모음', '세금·인건비 계산기 한곳에', '/calc/']]],
    ['직원·인건비 계산기', 'wallet', [['급여·3.3% 계산', '실수령액 계산', '/tools/payroll/'], ['주휴수당 계산', '알바·단시간 직원', '/tools/weekly-holiday-pay/'], ['연차 계산', '입사일 기준 연차 일수', '/tools/annual-leave/'], ['퇴직금 계산', '평균임금으로 법정 퇴직금', '/tools/severance-pay/']]],
    ['장부·상권 도구', 'store', [['간편회계시스템', '가입 없이 쓰는 장부', '/accounting/'], ['우리 동네 가게 찾기', '내 주변 업종·가게 조회', '/local/'], ['골목상권 분석', '동네 상권 한눈에', '/insights/'], ['농축산물 시세', '채소·과일·고기·생선 오늘 가격', '/sise/']]],
    ['읽을거리', 'pen', [['세금 블로그', '세금 실무 글', '/guide/'], ['마케팅 책', '사장님 마케팅·설득심리 책 16권', '/books/'], ['실무 계산기 30개', '퇴직·건강·생활 도구(팁스피디아)', TOOLS_URL]]],
    ['서식·파일 도구', 'folder', [['서식 자료실', `계약서·근로계약서 등 무료 서식 ${FORMS.length}종`, '/forms/'], ['파일 변환 도구', '이미지→PDF·PDF 합치기·HEIC', '/convert/'], ['영수증 정리기', '계정과목별 합계·증빙 PDF', '/convert/receipts/'], ['영수증 정리 도우미', '영수증 사진 A4 자동 배치·PDF', '/receipt/']]],
    ['분야별 실무 가이드', 'news', categories.map((c) => [c.label, c.shortDesc, `/${c.slug}/`])],
    ['서비스', 'page', [['우리 가게 홈페이지', '개발비 0원 · 서버유지비 월 29,900원(1년 계약)', LANDING_URL], [`${automationService.name}·AI 상담`, '사무 업무 대행', automationService.url]]],
    ['안내', 'grid', [['사이트 모음', '함께 운영하는 사이트', '/sites/'], ['소개', '비즈헬프는', '/about/'], ['문의', '문의 방법', '/contact/'], ['개인정보처리방침', '', '/privacy/'], ['이용약관', '', '/terms/']]],
  ];
  const card = ([title, ic, items]) => `<section class="bh-card"><div class="bh-card-h"><span class="bh-ci">${icon(ic, 17)}</span><h2>${title}</h2></div>
        <div class="bh-tiles">${items.map(([t, d, h]) => `<a class="bh-tile" href="${h}"${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}><b>${t}</b>${d ? `<span>${d}</span>` : ''}</a>`).join('')}</div></section>`;
  const body = `<div class="bh-wrap bh-page"><div class="bh-main">
      <section class="bh-card"><div class="bh-card-h"><h1>전체 메뉴</h1></div><p class="bh-sub">비즈헬프의 모든 서비스를 한곳에 모았습니다.</p></section>
      ${groups.map(card).join('')}
    </div></div>`;
  return layout({
    robots: 'noindex, follow',
    title: `전체 메뉴 | ${site.name}`,
    description: '사업자 조회, 무료 사업 도구, 분야별 실무 가이드까지 비즈헬프의 모든 메뉴를 한눈에 확인하세요.',
    path: '/menu/',
    body,
    jsonLd: [breadcrumbLd([{ name: '홈', path: '/' }, { name: '전체 메뉴', path: '/menu/' }])],
  });
}

export function categoryPage({ category, articles }) {
  const rows = articles.map((a) => articleRow(a, category.slug, category.label)).join('');
  const catImg = CATEGORY_IMAGES[category.slug] || '/assets/images/hero-business-korean.webp';
  // 허브: 이 분야에서 검색자가 가장 많이 묻는 질문 → 답이 있는 글(순서대로 읽기). site.config.mjs categories[].hubQuestions
  const bySlug = new Map(articles.map((a) => [a.slug, a]));
  const hubQs = (category.hubQuestions || []).filter(([, slug]) => bySlug.has(slug));
  const hubBlock = hubQs.length
    ? `<section class="cat-hub" aria-labelledby="hub-q">
      <h2 id="hub-q">${category.label}, 이 질문부터 확인하세요</h2>
      <ol class="cat-hub-list">${hubQs.map(([q, slug]) => `<li><a href="/${category.slug}/${slug}/"><span class="q">${escapeHtml(q)}</span><span class="to">${escapeHtml(bySlug.get(slug).title)} →</span></a></li>`).join('')}</ol>
    </section>`
    : '';
  const hubLd = hubQs.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `${category.label} 핵심 질문`,
        itemListElement: hubQs.map(([q, slug], i) => ({ '@type': 'ListItem', position: i + 1, name: q, url: `${site.url}/${category.slug}/${slug}/` })),
      }
    : null;

  const body = `<div class="wrap">
    <div class="category-banner">
      <div class="category-banner-copy">
        <div class="category-badge">카테고리 실무 가이드</div>
        <h1 class="category-h1">${category.hubTitle || category.label}</h1>
        <p>${category.hubIntro || category.shortDesc}</p>
        <div class="category-meta-info">공식 기관 검증 가이드 · 총 ${articles.length}편</div>
      </div>
      <div class="category-banner-thumb">
        <img src="${catImg}" alt="${category.label} 실무 안내" class="category-banner-img" width="280" height="175" fetchpriority="high" decoding="async" />
      </div>
    </div>
    ${hubBlock}
    <div class="section-head" style="margin-top:36px;">
      <h2>${category.label} 전체 글</h2>
      <a href="/">전체 카테고리 →</a>
    </div>
    <div class="article-list">${rows}</div>
  </div>`;

  return layout({
    title: `${category.hubTitle || category.label} | ${site.name}`,
    description: category.hubIntro ? category.hubIntro.slice(0, 150) : `${category.shortDesc} — ${site.name}`,
    path: `/${category.slug}/`,
    body,
    ogImage: `${site.url}${catImg}`,
    preloadImage: catImg,
    jsonLd: [
      breadcrumbLd([
        { name: '홈', path: '/' },
        { name: category.label, path: `/${category.slug}/` },
      ]),
      ...(hubLd ? [hubLd] : []),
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
      const sectionHtml = `<h2 id="sec-${idx + 1}">${s.heading}</h2>\n${s.bodyHtml}`;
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
    ? stepDiagram({ steps: article.sections.map((s) => s.heading), accent, hrefs: article.sections.map((_, i) => `#sec-${i + 1}`) })
    : '';
  // 자주 묻는 질문(선택 필드 faq: [{q,a}]) → 본문 블록 + FAQPage 구조화 데이터
  const faqList = Array.isArray(article.faq) ? article.faq.filter((f) => f && f.q && f.a) : [];
  const faqBlock = faqList.length
    ? `<h2 id="faq">자주 묻는 질문</h2>\n<div class="faq-list">${faqList.map((f) => `<div class="faq-item"><h3>Q. ${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}</div>`
    : '';
  const faqLd = faqList.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqList.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      }
    : null;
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
        <span>발행일 <time datetime="${isoKst(article.publishDate)}">${fmtDate(article.publishDate)}</time></span>
        ${article.updatedDate && article.updatedDate !== article.publishDate ? `<span>수정일 <time datetime="${isoKst(article.updatedDate)}">${fmtDate(article.updatedDate)}</time></span>` : ''}
        <span><a href="/about/" rel="author">비즈헬프 편집부</a></span>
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
            ? `<figure class="diagram-figure"><figcaption>한눈에 보는 절차 <span class="diagram-tip">· 누르면 해당 내용으로 이동</span></figcaption>${stepFigure}</figure>`
            : ''
        }
        ${sections}
        ${faqBlock}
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
    ${CHECK_SCRIPT}
    ${
      related.length
        ? `<div class="section-head"><h2>이어서 볼 글</h2></div><div class="article-list">${relatedRows}</div>`
        : ''
    }
  </div>`;

  return layout({
    title: `${article.title} | ${site.name}`,
    description: metaDescOf(article),
    path: `/${category.slug}/${article.slug}/`,
    body,
    ogImage: `${site.url}${ogCards[article.slug] || featuredImg}`,
    ogImageAlt: article.title,
    ogType: 'article',
    articleMeta: {
      published: article.publishDate,
      modified: article.updatedDate || article.publishDate,
      section: category.label,
      tags: articleKeywords(category, article),
    },
    preloadImage: featuredImg,
    jsonLd: [
      breadcrumbLd([
        { name: '홈', path: '/' },
        { name: category.label, path: `/${category.slug}/` },
        { name: article.title, path: `/${category.slug}/${article.slug}/` },
      ]),
      articleLd({ category, article, featuredImg }),
      ...(faqLd ? [faqLd] : []),
    ],
  });
}

// 체크리스트 항목을 누르면 체크 표시(무반응 클릭 시정, 2026-11-13). 상태는 이 기기에만 저장
const CHECK_SCRIPT = `<script>
(function () {
  var key = 'bh-check:' + location.pathname, saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
  document.querySelectorAll('.checklist-items li').forEach(function (li, i) {
    li.setAttribute('role', 'checkbox'); li.tabIndex = 0;
    var set = function (on) { li.classList.toggle('done', on); li.setAttribute('aria-checked', on ? 'true' : 'false'); };
    set(!!saved[i]);
    var flip = function () { saved[i] = !saved[i]; set(saved[i]); try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) {} };
    li.addEventListener('click', flip);
    li.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
  });
})();
</script>`;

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
