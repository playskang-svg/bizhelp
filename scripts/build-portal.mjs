// scripts/build.mjs 다음에 실행: 사업자 조회·일괄 조회·오늘의 지표 페이지와 포털 스크립트를 dist/ 에 추가하고
// sitemap.xml 에 새 주소를 넣는다. (npm run build / npm run check 에 연결됨)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bizPage, searchPage, lookupPage, bulkPage, indicatorsPage, newsPage, menuPage, sitesPage, readPage, booksPage, sisePage, bizToolPage, calcHubPage, startHubPage, taxCalendarPage } from '../src/templates.mjs';
import { site } from '../site.config.mjs';
import { bizTools } from '../data/biz-tools.mjs';
import { startTools } from '../data/start-tools.mjs';
import { buildMoney } from './build-money.mjs';
import { buildForms } from './build-forms.mjs';
import { buildConvert } from './build-convert.mjs';
import { buildSeo } from './build-seo.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/index.html 이 없습니다. scripts/build.mjs 를 먼저 실행하세요.');
  process.exit(1);
}

const write = (rel, content) => {
  const file = path.join(dist, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};

const pages = [
  ['/lookup/', lookupPage()],
  ['/lookup/bulk/', bulkPage()],
  ['/indicators/', indicatorsPage()],
  ['/news/', newsPage()],
  ['/menu/', menuPage()],
  ['/sites/', sitesPage()],
  ['/books/', booksPage()],
  ['/sise/', sisePage()],
  ['/calc/', calcHubPage()],
  ...bizTools.map((t) => [`/tools/${t.slug}/`, bizToolPage(t)]),
  ['/start/', startHubPage()],
  ['/tax-calendar/', taxCalendarPage()],
  ...startTools.map((t) => [t.path, bizToolPage(t)]),
];
for (const [url, html] of pages) write(path.join(url, 'index.html'), html);
write('biz/index.html', bizPage());
write('read/index.html', readPage()); // noindex
write('search/index.html', searchPage()); // noindex 라 sitemap 에는 넣지 않는다
write('js/portal.js', fs.readFileSync(path.join(root, 'assets/portal.js')));
// 뉴스픽 제휴 기사 (홈 소식·/news/ 에 섞는다)
const { newspic } = await import('../data/newspic.mjs');
write('newspic.json', JSON.stringify(newspic));

// 구 money.pinda.kr 기능 (가게 찾기·상권 분석·간편회계·계산기·세금 블로그)
const money = await buildMoney({ root, dist });
for (const url of money.indexable) pages.push([url]);

// 서식 자료실 (목록 + 서식별 상세 + .docx/.xlsx 파일)
for (const url of buildForms({ dist })) pages.push([url]);

// 파일 변환 도구 + 영수증 정리기 (브라우저 안에서만 처리)
for (const url of buildConvert({ root, dist })) pages.push([url]);

// 영수증 정리 도우미 (별도 React 앱, scripts/sync-receipt-app.mjs 로 apps/receipt/ 에 빌드해 둔 결과)
if (fs.existsSync(path.join(root, 'apps/receipt/index.html'))) {
  fs.cpSync(path.join(root, 'apps/receipt'), path.join(dist, 'receipt'), { recursive: true });
  pages.push(['/receipt/']);
}

// sitemap 에 새 페이지 추가 (이미 있으면 건너뜀)
// 외부 기사 모음·사이트 모음은 noindex 라 사이트맵에서 뺀다
const NOINDEX = new Set(['/news/', '/sites/', '/menu/']);
const smPath = path.join(dist, 'sitemap.xml');
if (fs.existsSync(smPath)) {
  let sm = fs.readFileSync(smPath, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  const add = pages
    .filter(([url]) => !NOINDEX.has(url))
    .map(([url]) => `${site.url}${url}`)
    .filter((loc) => !sm.includes(`<loc>${loc}</loc>`))
    .map((loc) => `  <url><loc>${loc}</loc><lastmod>${today}</lastmod></url>\n`)
    .join('');
  if (add) fs.writeFileSync(smPath, sm.replace('</urlset>', `${add}</urlset>`));
}

const seo = buildSeo();
console.log(`llms.txt ${seo.llmsLines}줄(도구 ${seo.tools}개) 생성`);
console.log(`포털·간편회계 페이지 ${pages.length}개(색인 대상) + js/portal.js·m/ 자원 생성`);
