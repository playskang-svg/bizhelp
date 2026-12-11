// 구 money.pinda.kr(머니핀다) 기능을 bizhelp.kr 안에 싣는다. scripts/build-portal.mjs 가 호출한다.
// - src/money/pages.js 의 화면을 그대로 그린 뒤 <main> 본문만 꺼내 비즈헬프 레이아웃(헤더·푸터)으로 감싼다.
// - 머니핀다 CSS 는 .mp 범위로 가두고 색은 비즈헬프 팔레트로 바꾼다.
// - 주소는 아래 ROUTES 로 옮긴다. money.pinda.kr 의 301 리다이렉트도 같은 표를 쓴다.
import fs from 'node:fs';
import path from 'node:path';
import { renderPage } from '../src/money/pages.js';
import { GUIDES } from '../src/money/guides.generated.js';
import { layout, breadcrumbLd } from '../src/templates.mjs';
import { site } from '../site.config.mjs';
import { keywordsOf, citationsOf, orgRef, editorRef } from '../src/seo.mjs';

// 세금 블로그(/guide/) 글의 Article 구조화 데이터: 주소는 이 사이트 주소(끝 슬래시 포함)로, 출처는 citation 으로 넣는다
// 계산기·조회 화면: 무료 웹 도구(WebApplication)로 알린다
function appLd(to, title, description) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: String(title).replace(/\s*\|\s*[^|]+$/, ''),
    url: `${site.url}${to}`,
    description,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    browserRequirements: 'Requires JavaScript',
    inLanguage: 'ko-KR',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
    publisher: { '@id': `${site.url}/#organization` },
  };
}

function guideLd(from, to, title, description) {
  const g = GUIDES.find((x) => `/guide/${x.slug}` === from);
  const url = `${site.url}${to}`;
  const cites = citationsOf(g?.sources || []);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: String(title).replace(/\s*\|\s*[^|]+$/, ''),
    description,
    inLanguage: 'ko-KR',
    articleSection: g?.category || '세금',
    keywords: keywordsOf(String(title).replace(/\s*\|\s*[^|]+$/, ''), [], [g?.category].filter(Boolean)).join(', '),
    image: [`${site.url}/assets/images/hero-business-korean.webp`],
    isAccessibleForFree: true,
    author: editorRef(),
    publisher: orgRef(),
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    isPartOf: { '@id': `${site.url}/#website` },
    ...(cites.length ? { citation: cites } : {}),
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.mp h1', '.mp .prose > p:first-of-type'] },
  };
  return ld;
}

// [money 경로, bizhelp 경로, 빵부스러기 이름]
export const ROUTES = [
  ['/lookup', '/lookup/'],
  ['/biz', '/local/', '우리 동네 가게 찾기'],
  ['/insights', '/insights/', '골목상권 분석'],
  ['/accounting', '/accounting/', '간편회계시스템'],
  ['/app', '/accounting/app/'],
  ['/cert', '/accounting/cert/', '자료 가져오기'],
  ['/help', '/accounting/help/', '이용 안내'],
  ['/terms', '/accounting/terms/', '간편회계 이용약관'],
  ['/privacy', '/accounting/privacy/', '간편회계 개인정보 처리방침'],
  ['/vat', '/tools/vat/', '부가세 계산'],
  ['/payroll', '/tools/payroll/', '급여·3.3% 계산'],
  ['/bill', '/tools/bill/', '세금계산서 계산'],
  ['/guide', '/guide/', '세금 블로그'],
  ['/blog', '/guide/'],
  ['/slip', '/slip/'],
  ['/claim', '/claim/'],
  ...GUIDES.map((g) => [`/guide/${g.slug}`, `/guide/${g.slug}/`, g.title]),
];
const MAP = new Map(ROUTES.map(([a, b]) => [a, b]));
MAP.set('/', '/');

const RETHEME = [
  ['--paper:#f7f5ee', '--paper:#f3f1ec'], ['--paper2:#efece2', '--paper2:#efece4'], ['--card:#fffefa', '--card:#ffffff'],
  ['--ink:#16211c', '--ink:#1c222b'], ['--ink2:#47544d', '--ink2:#565f6b'], ['--ink3:#67736c', '--ink3:#6b7480'], ['--line:#d9d5c7', '--line:#e6e1d7'],
  ['--green:#14503c', '--green:#16202c'], ['--green2:#0e3b2c', '--green2:#29394d'], ['--seal:#c8371f', '--seal:#b5461e'],
  // 초록 계열 틴트를 비즈헬프 웜그레이·적갈색 틴트로
  ['#dcebe2', '#efe7df'], ['#d9e6df', '#ece6dc'], ['#cfe6dd', '#f1e2d8'], ['#c8cec7', '#cfd3d8'], ['#d9dfd6', '#dde0e4'],
  ['#d7ddd6', '#d5dbe1'], ['#a4aea6', '#a3adb8'],
];
const retheme = (css) => RETHEME.reduce((c, [a, b]) => c.split(a).join(b), css);

// 최상위 규칙마다 선택자 앞에 .mp 를 붙인다(@media 안쪽까지). :root/html/body 는 .mp 자신.
function scopeCss(css, scope = '.mp') {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let out = '', i = 0;
  const readBlock = (from) => { let d = 0, j = from; for (; j < css.length; j++) { if (css[j] === '{') d++; else if (css[j] === '}' && --d === 0) break; } return j; };
  const splitSel = (sel) => { const parts = []; let d = 0, cur = ''; for (const ch of sel) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { parts.push(cur); cur = ''; } else cur += ch; } parts.push(cur); return parts; };
  const mapSel = (s) => {
    s = s.trim();
    if (!s) return s;
    if (s === ':root' || s === 'html' || s === 'body') return scope;
    if (/^body[.:\[]/.test(s)) return scope + s.slice(4);
    if (/^(html|body)\s/.test(s)) return `${scope} ${s.replace(/^(html|body)\s+/, '')}`;
    if (s === '*') return `${scope} *`;
    return `${scope} ${s}`;
  };
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open < 0) break;
    const sel = css.slice(i, open).trim();
    const close = readBlock(open);
    const inner = css.slice(open + 1, close);
    if (/^@(media|supports)/.test(sel)) out += `${sel}{${scopeCss(inner, scope)}}`;
    else if (sel.startsWith('@')) out += `${sel}{${inner}}`;
    else out += `${splitSel(sel).map(mapSel).join(',')}{${inner}}`;
    i = close + 1;
  }
  return out;
}

// 본문 HTML 의 내부 링크·이미지 주소를 새 주소로 바꾼다
export function rewriteHtml(html) {
  return html
    .replace(/(href|action)="(\/[a-z0-9\/-]*)(#[^"]*)?"/g, (m, attr, p, hash = '') => {
      const clean = p.length > 1 ? p.replace(/\/$/, '') : p;
      return MAP.has(clean) ? `${attr}="${MAP.get(clean)}${hash}"` : m;
    })
    .replace(/https:\/\/money\.pinda\.kr/g, site.url)
    .replace(/(["'(])\/guide-img\//g, '$1/m/img/guide/')
    .replace(/(["'(])\/biz-img\//g, '$1/m/img/biz/');
}
export const rebrand = (s) => s.replace(/머니핀다\(핀다머니\)\s*/g, '비즈헬프 ').replace(/핀다머니/g, '비즈헬프').replace(/머니핀다/g, '비즈헬프');

function rewriteJs(file, js) {
  js = rebrand(js)
    .replace(/'\/biz-img\//g, "'/m/img/biz/").replace(/"\/biz-img\//g, '"/m/img/biz/').replace(/src="\/biz-img\//g, 'src="/m/img/biz/')
    .replace('`/lookup#${digits.slice(0, 10)}`', '`/lookup/?b_no=${digits.slice(0, 10)}`')
    .replace('`/biz#${encodeURIComponent(q)}`', '`/local/#${encodeURIComponent(q)}`')
    .replace(/\$\{location\.origin\}\/claim#/g, '${location.origin}/claim/#')
    .replace(/\$\{location\.origin\}\/slip#/g, '${location.origin}/slip/#')
    .replace(/href="\/cert"/g, 'href="/accounting/cert/"')
    .replace(/money\.pinda\.kr/g, 'bizhelp.kr');
  if (file === 'app.js') js = js.replace('<span class="seal" aria-hidden="true">핀</span>비즈헬프', '<span class="seal" aria-hidden="true">비</span>비즈헬프');
  return js;
}

const pick = (html, re) => (html.match(re) || [])[1] || '';

export async function buildMoney({ root, dist }) {
  const write = (rel, content) => { const f = path.join(dist, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };
  const assets = path.join(root, 'assets/money');

  // 스타일·스크립트·이미지
  const siteCss = retheme(fs.readFileSync(path.join(assets, 'site.src.css'), 'utf8'));
  write('m/site.css', scopeCss(siteCss) + '.mp{display:block;min-height:40vh}');
  write('m/app-site.css', siteCss);
  write('m/app.css', retheme(fs.readFileSync(path.join(assets, 'app.src.css'), 'utf8')));
  for (const f of fs.readdirSync(path.join(assets, 'js'))) write(`m/js/${f}`, rewriteJs(f, fs.readFileSync(path.join(assets, 'js', f), 'utf8')));
  for (const dir of ['biz', 'guide']) for (const f of fs.readdirSync(path.join(assets, 'img', dir))) write(`m/img/${dir}/${f}`, fs.readFileSync(path.join(assets, 'img', dir, f)));

  const indexable = [];
  for (const [from, to, crumb] of ROUTES) {
    if (from === '/lookup' || from === '/blog') continue; // 사업자 조회는 비즈헬프 /lookup/ 사용, /blog 는 /guide/ 와 같음
    const res = renderPage(new URL(`https://money.pinda.kr${from}`));
    let html = await res.text();
    if (from === '/app') {
      // 간편회계 앱: 독립 화면(사이드바형). 저장은 브라우저(IndexedDB)라 도메인이 바뀌면 기존 자료는 백업 파일로 옮겨야 한다.
      html = rebrand(html)
        .replace('<link rel="stylesheet" href="/fonts/pretendard.css">', '<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.css">')
        .replace('href="/site.css"', 'href="/m/app-site.css"').replace('href="/app.css"', 'href="/m/app.css"').replace('src="/js/app.js"', 'src="/m/js/app.js"');
      write(path.join(to, 'index.html'), html);
      continue;
    }
    const title = rebrand(pick(html, /<title>([^<]*)<\/title>/));
    const description = rebrand(pick(html, /<meta name="description" content="([^"]*)"/));
    // 간편회계 앱 전용 약관·개인정보 화면은 사이트 약관과 겹치므로 색인하지 않는다(제목도 구분)
    const appLegal = from === '/terms' || from === '/privacy';
    const noindex = appLegal || /<meta name="robots" content="noindex/.test(html);
    const main = rewriteHtml(rebrand(pick(html, /<main id="main">([\s\S]*)<\/main>/)));
    const isGuide = from.startsWith('/guide/');
    const page = layout({
      title: appLegal ? `${crumb} | ${site.name}` : title,
      description,
      path: to,
      robots: noindex ? 'noindex, nofollow' : 'index, follow',
      extraHead: `<link rel="stylesheet" href="/m/site.css" />`,
      ...(isGuide ? { ogType: 'article' } : {}),
      jsonLd: [...(isGuide && !noindex ? [guideLd(from, to, title, description)] : []), ...(!noindex && (to.startsWith('/tools/') || to === '/lookup/') ? [appLd(to, title, description)] : []), ...(crumb ? [breadcrumbLd([{ name: '홈', path: '/' }, ...(from.startsWith('/guide/') ? [{ name: '세금 블로그', path: '/guide/' }] : []), { name: crumb, path: to }])] : [])],
      body: `<div class="mp">${main}</div>\n<script type="module" src="/m/js/site.js"></script>`,
    });
    write(path.join(to, 'index.html'), page);
    if (!noindex) indexable.push(to);
  }
  return { indexable, count: ROUTES.length };
}
