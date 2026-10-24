import { mkdir, writeFile, cp, rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, categories } from '../site.config.mjs';
import { articles } from '../data/articles.mjs';
import { homePage, categoryPage, articlePage, staticPage, notFoundPage } from '../src/templates.mjs';
import { pickRelated } from '../src/lib/related.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const isCheck = process.argv.includes('--check');

async function writeHtml(relDir, html) {
  const dir = path.join(dist, relDir);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), html, 'utf8');
}

function byDateDesc(a, b) {
  return a.publishDate < b.publishDate ? 1 : -1;
}

async function build() {
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });

  const sorted = [...articles].sort(byDateDesc);

  // Home
  await writeHtml('.', homePage({ latest: sorted.slice(0, 8) }));

  // Category pages + article pages
  for (const category of categories) {
    const inCat = sorted.filter((a) => a.category === category.slug);
    await writeHtml(category.slug, categoryPage({ category, articles: inCat }));

    for (const article of inCat) {
      // 같은 카테고리로만 좁히지 않고 제목·요약이 실제로 겹치는 글을 고른다 — 다른
      // 카테고리라도 맥락이 이어지면(예: 창업 지원금 ↔ 청년창업) 자연스럽게 뽑힌다.
      const related = pickRelated(article, sorted, 3);
      await writeHtml(`${category.slug}/${article.slug}`, articlePage({ category, article, related }));
    }
  }

  // Static pages
  await writeHtml(
    'about',
    staticPage({
      title: '소개',
      description: `${site.name} 소개 — 무엇을 다루는 사이트인지, 정보를 어떻게 확인하는지 안내합니다.`,
      path: '/about/',
      heading: '비즈헬프 소개',
      html: `
      <p>비즈헬프는 이제 막 사업을 시작했거나 준비 중인 소상공인·1인사업자를 위해 사업자등록, 세무회계, 4대보험, 정부지원금, 사업자통장·카드 절차를 정리하는 사이트입니다.</p>
      <h2>다루는 범위</h2>
      <ul>
        <li>사업자등록 신청부터 등록 직후 챙길 일까지</li>
        <li>부가가치세·종합소득세 등 기본 세무 신고 절차</li>
        <li>사업장·직원 4대보험 가입과 신고 기한</li>
        <li>소상공인 정책자금과 창업지원사업 확인 방법</li>
        <li>사업자통장·카드 개설과 활용</li>
      </ul>
      <h2>정보를 다루는 원칙</h2>
      <p>본문의 금액·기한·요율은 작성 시점 기준의 일반적인 안내이며, 법령과 제도는 수시로 바뀔 수 있습니다. 실제 신청·신고 전에는 각 글 하단에 표기한 공식 출처(국세청 홈택스, 정부24, 4대사회보험정보연계센터 등)에서 최신 기준을 다시 확인해 주세요. 이 사이트의 내용은 법률·세무 자문을 대신하지 않습니다.</p>
      <h2>패밀리 네트워크 및 서브 서비스</h2>
      <p>비즈헬프는 생활·비즈니스 플랫폼 <strong><a href="https://adbles.com" target="_blank" rel="noopener noreferrer">애드블스(adbles.com)</a></strong> 네트워크의 일원입니다. 실생활과 사업 운영에 필요한 정보를 분야별 전문 서비스와 연결하여 제공합니다.</p>
      <div class="family-directory">
        <div class="family-card">
          <div class="family-card-head">
            <h3><a href="https://adbles.com" target="_blank" rel="noopener noreferrer">애드블스 (adbles.com) ↗</a></h3>
            <span class="family-badge">비즈니스 & 도구</span>
          </div>
          <p class="family-desc">비즈니스 도구, 세무·퇴직 정보, 실생활 가이드를 제공하는 허브 플랫폼</p>
          <ul class="subsite-list">
            <li><a href="https://isatips.adbles.com" target="_blank" rel="noopener noreferrer">이사팁스 (isatips.adbles.com)</a> — 이사 견적 비교, 입주 후 수리 및 인테리어 실무 정보</li>
            <li><a href="https://vpn.adbles.com" target="_blank" rel="noopener noreferrer">VPN Good Choice (vpn.adbles.com)</a> — 유료 VPN 속도·보안 스펙 비교 및 할인 프로모션</li>
            <li><a href="https://myreceipt.adbles.com" target="_blank" rel="noopener noreferrer">영수증 도우미 (myreceipt.adbles.com)</a> — 간편 영수증 관리 및 지출 정리 도구</li>
            <li><a href="https://proshot.adbles.com" target="_blank" rel="noopener noreferrer">ProShot (proshot.adbles.com)</a> — 비즈니스 맞춤 AI 프로필 사진 제작 서비스</li>
          </ul>
        </div>
        <div class="family-card">
          <div class="family-card-head">
            <h3><a href="https://tipspedia.kr" target="_blank" rel="noopener noreferrer">팁스피디아 (tipspedia.kr) ↗</a></h3>
            <span class="family-badge">생활정보 백과</span>
          </div>
          <p class="family-desc">일상생활의 지혜와 유용한 정보를 큐레이션하는 생활 꿀팁 뉴스룸</p>
          <ul class="subsite-list">
            <li><a href="https://pet.tipspedia.kr" target="_blank" rel="noopener noreferrer">펫피디아 (pet.tipspedia.kr)</a> — 강아지·고양이 품종 백과 및 건강·양육 가이드</li>
            <li><a href="https://present.tipspedia.kr" target="_blank" rel="noopener noreferrer">선물저널 (present.tipspedia.kr)</a> — 관계·연령·예산·기념일별 맞춤 선물 추천</li>
            <li><a href="https://travelcoupon.tipspedia.kr" target="_blank" rel="noopener noreferrer">여행할인쿠폰북 (travelcoupon.tipspedia.kr)</a> — 최신 여행 할인코드 및 제휴 프로모션 모음</li>
            <li><a href="https://notebook.tipspedia.kr" target="_blank" rel="noopener noreferrer">노트북 추천 (notebook.tipspedia.kr)</a> — 사무용·작업용·게이밍 용도별 노트북 구매 가이드</li>
          </ul>
        </div>
        <div class="family-card">
          <div class="family-card-head">
            <h3><a href="https://noluga.com" target="_blank" rel="noopener noreferrer">놀러가 (noluga.com) ↗</a></h3>
            <span class="family-badge">여행 & 로컬</span>
          </div>
          <p class="family-desc">여행, 주말 나들이, 로컬 명소 및 여가 정보를 소개하는 여행 가이드</p>
          <ul class="subsite-list">
            <li><a href="https://japan.noluga.com" target="_blank" rel="noopener noreferrer">일본 놀러가 (japan.noluga.com)</a> — 일본여행 체크리스트 및 도시별 핵심 여행 가이드</li>
            <li><a href="https://cheonan.noluga.com" target="_blank" rel="noopener noreferrer">천안 놀러가 (cheonan.noluga.com)</a> — 천안 로컬 숙소와 주말 놀거리 가이드</li>
            <li><a href="https://chonan-dongnamgu.noluga.com" target="_blank" rel="noopener noreferrer">천안 동남구 놀러가 (chonan-dongnamgu.noluga.com)</a> — 천안 동남구 숙소, 맛집, 카페 명소</li>
            <li><a href="https://funny.noluga.com" target="_blank" rel="noopener noreferrer">간단한 재미 테스트 (funny.noluga.com)</a> — 심리테스트 및 전생 테스트 모음</li>
          </ul>
        </div>
        <div class="family-card">
          <div class="family-card-head">
            <h3><a href="https://bizhelp.kr">비즈헬프 (bizhelp.kr)</a></h3>
            <span class="family-badge">사업자 실무</span>
          </div>
          <p class="family-desc">소상공인·1인사업자를 위한 행정, 세무, 정부지원 실무 가이드</p>
          <ul class="subsite-list">
            <li><a href="/">비즈헬프 실무 가이드</a> — 사업자등록, 4대보험, 세무회계, 정책자금 절차 안내</li>
            <li><a href="https://landing.bizhelp.kr" target="_blank" rel="noopener noreferrer">사업소개페이지 제작 (landing.bizhelp.kr) ↗</a> — 우리 사업다운 신뢰감 있는 랜딩페이지 맞춤 제작</li>
          </ul>
        </div>
      </div>
      `,
    })
  );

  await writeHtml(
    'contact',
    staticPage({
      title: '문의',
      description: `${site.name}에 오탈자·정보 오류 제보나 콘텐츠 제안을 남기는 방법을 안내합니다.`,
      path: '/contact/',
      heading: '문의',
      html: `
      <p>내용 오류 제보, 다루었으면 하는 주제 제안은 아래 메일로 보내주세요.</p>
      <p><strong>이메일:</strong> cosmos0302@kakao.com</p>
      <p>제휴·광고 문의도 같은 주소로 받고 있으며, 검토 후 개별적으로 회신드립니다.</p>
      <h2>사업소개페이지 제작</h2>
      <p>사업과 서비스를 알릴 소개 페이지가 필요하다면 <a href="https://landing.bizhelp.kr" target="_blank" rel="noopener noreferrer"><strong>landing.bizhelp.kr</strong></a>에서 바로 제작할 수 있습니다.</p>
      `,
    })
  );

  await writeHtml(
    'privacy',
    staticPage({
      title: '개인정보처리방침',
      description: `${site.name}의 개인정보처리방침입니다.`,
      path: '/privacy/',
      heading: '개인정보처리방침',
      html: `
      <p>비즈헬프(이하 '사이트')는 별도의 회원가입이나 로그인 없이 이용할 수 있는 정보 제공 사이트입니다. 사이트는 다음과 같이 개인정보를 처리합니다.</p>
      <h2>1. 수집하는 정보</h2>
      <p>사이트는 회원가입을 받지 않으며, 이용자가 문의 메일을 보내는 경우에만 이메일 주소와 문의 내용이 수집됩니다. 이 정보는 문의 응대 목적으로만 사용하고, 처리가 끝나면 합리적인 기간 내 삭제합니다.</p>
      <h2>2. 자동 수집 정보</h2>
      <p>서비스 운영을 위해 접속 로그, 방문 페이지, 이용 기기·브라우저 정보 등이 자동으로 수집될 수 있으며, 이는 통계 분석과 서비스 개선 목적으로만 사용됩니다.</p>
      <h2>3. 쿠키 및 제3자 광고</h2>
      <p>사이트는 이용자 경험 개선과 광고 게재를 위해 쿠키를 사용할 수 있습니다. 이용자는 브라우저 설정에서 쿠키 저장을 거부할 수 있으며, 이 경우 일부 기능 이용에 제한이 있을 수 있습니다.</p>
      <p>Google을 포함한 제3자 광고 사업자는 이 사이트와 다른 사이트 방문 기록을 바탕으로 광고를 게재하기 위해 DART 쿠키 등 자체 쿠키를 사용할 수 있습니다. Google의 광고 쿠키 사용에 대해서는 <a href="https://policies.google.com/technologies/ads" rel="noopener" target="_blank">Google 광고 정책 고지</a>에서 확인할 수 있습니다.</p>
      <p>맞춤 광고를 원하지 않는 경우 <a href="https://adssettings.google.com/" rel="noopener" target="_blank">Google 광고 설정</a> 또는 <a href="https://www.aboutads.info/choices/" rel="noopener" target="_blank">aboutads.info</a>에서 옵트아웃할 수 있습니다.</p>
      <h2>4. 제3자 제공</h2>
      <p>사이트는 법령에 따른 경우를 제외하고 수집한 정보를 외부에 제공하지 않습니다.</p>
      <h2>5. 문의</h2>
      <p>개인정보 관련 문의는 cosmos0302@kakao.com로 연락해 주세요.</p>
      <p>본 방침은 2026년 9월 12일부터 적용되며, 내용 변경 시 이 페이지를 통해 고지합니다.</p>
      `,
    })
  );

  await writeHtml(
    'terms',
    staticPage({
      title: '이용약관',
      description: `${site.name} 이용약관입니다.`,
      path: '/terms/',
      heading: '이용약관',
      html: `
      <h2>1. 목적</h2>
      <p>이 약관은 비즈헬프(이하 '사이트')가 제공하는 정보와 서비스 이용과 관련하여 사이트와 이용자의 권리·의무를 정하는 것을 목적으로 합니다.</p>
      <h2>2. 서비스의 내용</h2>
      <p>사이트는 사업자등록, 세무회계, 4대보험, 정부지원금, 사업자통장·카드 등 소상공인 실무 정보를 요약해 제공합니다. 콘텐츠는 일반적인 정보 제공을 목적으로 하며, 법률·세무 자문을 대체하지 않습니다.</p>
      <h2>3. 정보의 정확성과 책임 제한</h2>
      <p>사이트는 공식 출처를 확인해 콘텐츠를 작성하지만, 법령·제도는 수시로 바뀔 수 있어 게시 시점 이후 변경된 내용을 반영하지 못할 수 있습니다. 이용자는 실제 신청·신고 전 관련 공식 기관을 통해 최신 기준을 다시 확인해야 하며, 콘텐츠를 근거로 한 판단과 그 결과에 대한 책임은 이용자 본인에게 있습니다.</p>
      <h2>4. 저작권</h2>
      <p>사이트에 게시된 콘텐츠의 저작권은 비즈헬프에 있으며, 사전 동의 없이 무단으로 복제·배포·전송할 수 없습니다.</p>
      <h2>5. 광고</h2>
      <p>사이트는 운영 재원 마련을 위해 제3자 광고를 게재할 수 있습니다. 광고 게재가 특정 상품·서비스에 대한 사이트의 추천이나 보증을 의미하지 않습니다.</p>
      <h2>6. 약관의 변경</h2>
      <p>이 약관은 필요 시 개정될 수 있으며, 개정 시 이 페이지를 통해 고지합니다.</p>
      <p>본 약관은 2026년 9월 12일부터 적용됩니다. 문의: cosmos0302@kakao.com</p>
      `,
    })
  );

  // 404
  await writeFile(path.join(dist, '404.html'), notFoundPage(), 'utf8');

  // sitemap.xml
  const lastmod = sorted[0]?.publishDate || '2026-09-12';
  const urls = [
    { path: '/', lastmod: site.homeLastModified || lastmod },
    ...['/about/', '/contact/', '/privacy/', '/terms/'].map((path) => ({ path, lastmod })),
    ...categories.map((category) => ({
      path: `/${category.slug}/`,
      lastmod: sorted.find((article) => article.category === category.slug)?.publishDate || lastmod,
    })),
    ...sorted.map((article) => ({
      path: `/${article.category}/${article.slug}/`,
      lastmod: article.updatedDate || article.publishDate,
    })),
  ];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((entry) => `<url><loc>${site.url}${entry.path}</loc><lastmod>${entry.lastmod}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`;
  await writeFile(path.join(dist, 'sitemap.xml'), sitemap, 'utf8');

  // rss.xml
  const escapeXml = (s) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/'/g, '&#39;')
      .replace(/"/g, '&quot;');
  const toRfc822 = (iso) => new Date(`${iso}T00:00:00Z`).toUTCString();
  const rssItems = sorted
    .map((a) => {
      const url = `${site.url}/${a.category}/${a.slug}/`;
      return `<item><title>${escapeXml(a.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${toRfc822(
        a.publishDate
      )}</pubDate><category>${escapeXml(a.categoryLabel)}</category><description>${escapeXml(
        a.metaDescription
      )}</description></item>`;
    })
    .join('\n');
  const rss = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n<title>${escapeXml(
    site.name
  )}</title>\n<link>${site.url}</link>\n<atom:link href="${site.url}/rss.xml" rel="self" type="application/rss+xml"/>\n<description>${escapeXml(
    site.description
  )}</description>\n<language>ko</language>\n<lastBuildDate>${toRfc822(lastmod)}</lastBuildDate>\n${rssItems}\n</channel>\n</rss>\n`;
  await writeFile(path.join(dist, 'rss.xml'), rss, 'utf8');

  // robots.txt
  const robots = `User-agent: *\nAllow: /\n\nUser-agent: Mediapartners-Google\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`;
  await writeFile(path.join(dist, 'robots.txt'), robots, 'utf8');

  // assets + public
  await cp(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
  if (existsSync(path.join(root, 'public'))) {
    const files = await readdir(path.join(root, 'public'));
    for (const f of files) {
      await cp(path.join(root, 'public', f), path.join(dist, f));
    }
  }

  console.log(`빌드 완료: 글 ${articles.length}개, 페이지 ${urls.length}개 → dist/`);

  if (isCheck) {
    const missing = articles.filter(
      (a) => !a.title || !a.slug || !a.sections?.length || !a.disclaimer || !a.sources?.length
    );
    if (missing.length) {
      console.error(`검증 실패: 필수 필드 누락 글 ${missing.length}개`);
      console.error(missing.map((m) => m.slug || m.title));
      process.exit(1);
    }

    // 애드센스 심사 최소선: 본문(태그·공백 제외) 2,000자
    const MIN_CHARS = 2000;
    const short = articles
      .map((a) => {
        const text = a.sections.map((s) => s.bodyHtml).join(' ').replace(/<[^>]+>/g, '');
        return { slug: a.slug, chars: text.replace(/\s/g, '').length };
      })
      .filter((a) => a.chars < MIN_CHARS);
    if (short.length) {
      console.error(`검증 실패: 본문 ${MIN_CHARS}자 미달 글 ${short.length}개`);
      for (const s of short) console.error(`  - ${s.slug}: ${s.chars}자`);
      process.exit(1);
    }

    console.log(`검증 통과: 글 ${articles.length}개 모두 필수 필드·최소 분량(${MIN_CHARS}자)을 갖췄습니다.`);
  }
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
