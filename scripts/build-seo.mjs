// build-portal.mjs 마지막에 실행: 검색·AI 검색용 보조 파일을 dist/ 에 만든다.
// 1) /llms.txt : AI 답변 엔진(ChatGPT·Perplexity·Claude 등)이 사이트 구조와 대표 문서를 빠르게 파악하도록 정리한 목록(llmstxt.org 형식)
// (구조화 데이터 로고는 assets/logo-512.png 에 커밋해 두었다. favicon.svg 를 512px PNG 로 바꾼 것)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, categories } from '../site.config.mjs';
import { articles } from '../data/articles.mjs';
import { GUIDES } from '../src/money/guides.generated.js';
import { forms } from '../data/forms.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const short = (s, n = 110) => { const t = strip(s); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
// 빌드된 화면에서 제목·설명을 읽는다(도구 화면은 템플릿 곳곳에 흩어져 있어 결과물이 가장 정확하다)
function metaOf(rel) {
  const f = path.join(dist, rel, 'index.html');
  if (!fs.existsSync(f)) return null;
  const h = fs.readFileSync(f, 'utf8');
  if (/<meta name="robots" content="noindex/.test(h)) return null;
  const title = strip((h.match(/<title>([^<]*)<\/title>/) || [])[1]).replace(/\s*\|\s*비즈헬프$/, '');
  const desc = strip((h.match(/<meta name="description" content="([^"]*)"/) || [])[1]);
  return title ? { title, desc } : null;
}
const line = (url, title, desc) => `- [${title}](${site.url}${url})${desc ? `: ${short(desc)}` : ''}`;

export function buildSeo() {
  const out = [];
  out.push(`# ${site.name} (bizhelp.kr)`);
  out.push('');
  out.push(`> ${strip(site.description)}`);
  out.push('');
  out.push('한국 소상공인·1인 사업자를 위한 실무 정보 사이트입니다. 모든 글은 국세청·고용노동부·4대보험 공단 등 공식 자료를 근거로 쓰고, 글마다 출처와 발행·수정일을 밝힙니다. 세율·기한·금액은 바뀔 수 있으니 인용할 때는 글의 기준일과 출처를 함께 적어 주세요.');
  out.push('');
  out.push('- 언어: 한국어(ko-KR) / 대상: 대한민국 개인사업자·법인 사장님, 프리랜서, 예비 창업자');
  out.push(`- 사이트맵: ${site.url}/sitemap.xml / RSS: ${site.url}/rss.xml`);
  out.push(`- 운영·편집 원칙: ${site.url}/about/ / 문의: ${site.url}/contact/`);
  out.push('');

  // 도구·허브: 질문에 바로 답이 되는 계산기·조회 화면
  const toolPaths = ['/lookup/', '/lookup/bulk/', '/tax-calendar/', '/calc/', '/start/', '/forms/', '/mag/', '/guide/'];
  if (fs.existsSync(path.join(dist, 'tools'))) for (const d of fs.readdirSync(path.join(dist, 'tools'))) toolPaths.push(`/tools/${d}/`);
  const tools = toolPaths.map((p) => [p, metaOf(p)]).filter(([, m]) => m);
  if (tools.length) {
    out.push('## 계산기·조회·자료실');
    out.push('- [정부 지원사업 공고 모음](https://bizhelp.kr/support/grants/): 기업마당·K-Startup·보조금24 공식 API로 매시간 모은 정부 지원사업 공고(마감 임박순, 공고별 신청 기간·대상·방법·원문 링크)');
    out.push('- [2027 소상공인·중소기업 정책자금 공고](https://bizhelp.kr/support/grants/policy-fund/)');
    out.push('- [2027 창업지원사업 공고(청년창업지원금·예비창업패키지)](https://bizhelp.kr/support/grants/startup/)');
    out.push('- [기술·R&D 지원사업 공고(스마트공장·혁신바우처)](https://bizhelp.kr/support/grants/tech/)');
    out.push('- [고용·인건비 지원사업 공고](https://bizhelp.kr/support/grants/hiring/)');
    out.push('- [수출지원사업 공고(수출바우처·해외전시회)](https://bizhelp.kr/support/grants/export/)');
    out.push('- [소상공인 지원사업 공고(경영개선·스마트상점)](https://bizhelp.kr/support/grants/management/)');
    out.push('- [경기도 소상공인 지원금·지원사업 공고](https://bizhelp.kr/support/grants/region/gyeonggi/)');
    out.push('');
    for (const [p, m] of tools) out.push(line(p, m.title, m.desc));
    out.push('');
  }

  // 분야별 가이드 글(최근 수정 순)
  const byDate = [...articles].sort((a, b) => String(b.updatedDate || b.publishDate).localeCompare(String(a.updatedDate || a.publishDate)));
  for (const c of categories) {
    const list = byDate.filter((a) => a.category === c.slug);
    if (!list.length) continue;
    out.push(`## ${c.label}`);
    out.push('');
    for (const a of list) out.push(`${line(`/${c.slug}/${a.slug}/`, a.title, a.metaDescription || a.summary)} (기준일 ${a.updatedDate || a.publishDate})`);
    out.push('');
  }

  if (GUIDES.length) {
    out.push('## 세금 블로그');
    out.push('');
    for (const g of GUIDES) out.push(line(`/guide/${g.slug}/`, g.title, g.desc));
    out.push('');
  }

  out.push('## Optional');
  out.push('');
  out.push(`- [서식 자료실 전체(${forms.length}종)](${site.url}/forms/): 근로계약서·견적서·거래명세서 등 무료 양식과 작성 가이드`);
  out.push(`- [비즈헬프 매거진](${site.url}/mag/): 세무·노무·정책 이슈를 공식 원자료로 다시 취재한 기사`);
  out.push('');
  fs.writeFileSync(path.join(dist, 'llms.txt'), out.join('\n'), 'utf8');

  return { llmsLines: out.length, tools: tools.length };
}
