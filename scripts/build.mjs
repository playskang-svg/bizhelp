import { mkdir, writeFile, cp, rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, categories } from '../site.config.mjs';
import { articles } from '../data/articles.mjs';
import { homePage, categoryPage, articlePage, staticPage, notFoundPage, magShellPage, magGuideItems, moneyGuideItem } from '../src/templates.mjs';
import { GUIDES as MONEY_GUIDES } from '../src/money/guides.generated.js';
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

  // 매거진(/mag/) SSR 껍데기와 가벼운 글 목록. 워커가 읽어 화면을 그린다(직접 접근은 워커가 막음)
  await writeHtml('mag/_shell', magShellPage());
  await writeFile(path.join(dist, 'mag/_shell/guides.json'), JSON.stringify([...magGuideItems(), ...MONEY_GUIDES.map(moneyGuideItem)]), 'utf8');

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
      description: `${site.name}는 사업자등록·세무·4대보험·정부지원금 절차를 공식 자료로 확인해 정리하는 사이트입니다. 글을 쓰는 순서, 출처·기준일 원칙, 광고 원칙과 오류 제보 방법을 안내합니다.`,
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
      <h2>누가, 어떻게 만드나요?</h2>
      <p>비즈헬프는 운영자가 사업 운영에 필요한 행정·세무 절차를 공식 자료로 확인해 정리하는 정보 사이트입니다. 글은 다음 순서로 씁니다.</p>
      <ol>
        <li><strong>질문 정하기</strong> — 사장님이 실제로 검색하는 질문(예: "부가세 신고 기간은 언제?")을 먼저 모읍니다.</li>
        <li><strong>공식 자료 확인</strong> — 국세청·근로복지공단·국민건강보험공단·중소벤처기업부·소상공인시장진흥공단 등 기관의 공지·법령을 확인하고, 글 하단에 출처를 적습니다.</li>
        <li><strong>숫자와 기한에는 기준일</strong> — 요율·금액·기한은 확인한 날짜와 함께 적고, 제도가 바뀌면 글을 고친 뒤 수정일을 갱신합니다.</li>
        <li><strong>도구는 설명과 함께</strong> — 계산기·조회 도구는 계산 근거와 사용 예시를 같은 화면에 둡니다.</li>
      </ol>
      <h2>광고와 제휴에 대한 원칙</h2>
      <p>사이트 운영비는 광고로 충당할 수 있습니다. 광고는 본문과 구분해 표시하며, 특정 상품·금융상품을 추천하거나 보증하지 않습니다. 대출·보험 등 민감한 주제는 공식 기관 자료만 근거로 쓰고, 상담·가입을 권유하지 않습니다.</p>
      <h2>오류 제보와 문의</h2>
      <p>글에서 틀린 내용이나 바뀐 제도를 발견하면 <a href="/contact/">문의</a> 페이지로 알려 주세요. 확인 후 고친 글에는 수정일이 갱신됩니다.</p>
      <p>함께 운영하는 다른 사이트는 <a href="/sites/">사이트 모음</a>에서 볼 수 있습니다.</p>
      `,
    })
  );

  await writeHtml(
    'contact',
    staticPage({
      title: '문의',
      description: `${site.name}에 정보 오류 제보, 다루었으면 하는 주제 제안, 제휴 문의를 보내는 방법입니다. 이메일로 받으며 확인 후 회신하고, 고친 글에는 수정일을 갱신합니다.`,
      path: '/contact/',
      heading: '문의',
      html: `
      <p>내용 오류 제보, 다루었으면 하는 주제 제안은 아래 문의폼이나 메일로 보내주세요.</p>
      <h2>문의폼으로 보내기</h2>
      <form id="bh-contact" style="display:grid;gap:12px;max-width:560px;margin:16px 0">
        <label>문의 종류
          <select name="category" required style="display:block;width:100%;padding:10px;margin-top:6px">
            <option value="correction">정보 오류 제보</option>
            <option value="topic">다루었으면 하는 주제 제안</option>
            <option value="partnership">제휴·광고 문의</option>
            <option value="etc">그 밖의 문의</option>
          </select>
        </label>
        <label>이름 (선택)<input name="name" maxlength="50" autocomplete="name" style="display:block;width:100%;padding:10px;margin-top:6px;box-sizing:border-box"></label>
        <label>답변받을 이메일<input name="email" type="email" required maxlength="120" autocomplete="email" style="display:block;width:100%;padding:10px;margin-top:6px;box-sizing:border-box"></label>
        <label>관련 글 주소 (선택)<input name="page_url" maxlength="300" placeholder="https://bizhelp.kr/..." style="display:block;width:100%;padding:10px;margin-top:6px;box-sizing:border-box"></label>
        <label>문의 내용<textarea name="message" required minlength="10" maxlength="2000" rows="7" style="display:block;width:100%;padding:10px;margin-top:6px;box-sizing:border-box"></textarea></label>
        <input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">
        <label style="font-size:14px"><input type="checkbox" name="agree" required> 문의 응대를 위해 이름·이메일·문의 내용을 수집·이용하는 데 동의합니다. 처리가 끝나면 합리적인 기간 내 삭제합니다.</label>
        <button type="submit" style="padding:12px;font-weight:700;cursor:pointer">문의 보내기</button>
        <p id="bh-contact-msg" role="status" aria-live="polite" style="margin:0"></p>
      </form>
      <script>
      document.getElementById('bh-contact').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.target, msg = document.getElementById('bh-contact-msg');
        const data = Object.fromEntries(new FormData(f).entries());
        data.site = 'bizhelp'; data.agree = f.agree.checked;
        msg.textContent = '보내는 중입니다...';
        try {
          const r = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
          const j = await r.json().catch(() => ({}));
          if (r.ok && j.ok) { f.reset(); msg.textContent = '문의가 접수됐습니다. 확인 후 이메일로 회신드립니다.'; }
          else msg.textContent = j.error || '보내지 못했습니다. 아래 메일로 보내 주세요.';
        } catch { msg.textContent = '보내지 못했습니다. 아래 메일로 보내 주세요.'; }
      });
      </script>

      <p><strong>이메일:</strong> cosmos0302@kakao.com</p>
      <p>제휴·광고 문의도 같은 주소로 받고 있으며, 검토 후 개별적으로 회신드립니다.</p>
      <h2>제보할 때 적어 주시면 좋은 것</h2>
      <ul><li>글 주소(URL)와 틀린 문장</li><li>바뀐 제도나 정확한 내용, 확인한 공식 출처</li></ul>
      <p>세무·법률 상담은 제공하지 않습니다. 개별 사안은 관할 세무서, 국세상담센터(126), 고용노동부 고객상담센터(1350) 등 공식 창구를 이용해 주세요.</p>
      <h2>우리 가게 홈페이지</h2>
      <p>사업과 서비스를 알릴 소개 페이지가 필요하다면 <a href="https://m.bizhelp.kr" target="_blank" rel="noopener noreferrer"><strong>m.bizhelp.kr</strong></a>에서 바로 제작할 수 있습니다.</p>
      `,
    })
  );

  await writeHtml(
    'privacy',
    staticPage({
      title: '개인정보처리방침',
      description: `${site.name} 개인정보처리방침: 회원가입 없이 이용하며 문의 메일만 받습니다. 접속 통계(Google 애널리틱스)와 Google 광고 쿠키 사용, 맞춤 광고 해제 방법, 보관 기간을 안내합니다.`,
      path: '/privacy/',
      heading: '개인정보처리방침',
      html: `
      <p>비즈헬프(이하 '사이트')는 별도의 회원가입이나 로그인 없이 이용할 수 있는 정보 제공 사이트입니다. 사이트는 다음과 같이 개인정보를 처리합니다.</p>
      <h2>1. 수집하는 정보</h2>
      <p>사이트는 회원가입을 받지 않으며, 이용자가 문의폼이나 문의 메일로 연락하는 경우에만 이름(적은 경우), 이메일 주소와 문의 내용이 수집됩니다. 이 정보는 문의 응대 목적으로만 사용하고, 처리가 끝나면 합리적인 기간 내 삭제합니다.</p>
      <h2>2. 자동 수집 정보</h2>
      <p>서비스 운영을 위해 접속 로그, 방문 페이지, 이용 기기·브라우저 정보 등이 자동으로 수집될 수 있으며, 이는 통계 분석과 서비스 개선 목적으로만 사용됩니다. 방문 통계에는 Google 애널리틱스를 사용하며, Google의 데이터 처리 방식은 <a href="https://policies.google.com/privacy" rel="noopener" target="_blank">Google 개인정보처리방침</a>에서 확인할 수 있습니다.</p>
      <p>사업자등록번호 조회 화면에 입력한 번호는 국세청·국민연금공단 공공데이터 조회에만 쓰고 서버에 저장하지 않습니다. 최근 조회 목록은 이용자의 브라우저에만 남습니다.</p>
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
      description: `${site.name} 이용약관: 사업자 실무 정보와 조회·계산 도구의 이용 조건, 정보의 정확성과 책임 제한, 저작권, 광고 게재 원칙, 약관 변경 고지 방법을 정리했습니다.`,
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

  await writeHtml(
    'disclaimer',
    staticPage({
      title: '면책 고지',
      description: `${site.name}의 글과 계산·조회 도구는 일반 정보 제공용이며 세무·법률 자문이 아닙니다. 계산 결과의 한계, 공공데이터 조회 결과의 기준 시점, 외부 링크에 대한 책임 범위를 안내합니다.`,
      path: '/disclaimer/',
      heading: '면책 고지',
      html: `
      <p>비즈헬프의 글과 도구는 사업자가 절차를 이해하도록 돕는 일반 정보입니다. 세무·노무·법률 자문을 대신하지 않습니다.</p>
      <h2>글의 정확성</h2>
      <p>글에 적힌 요율·금액·기한은 각 글에 표시한 기준일의 공식 자료를 따른 것입니다. 법령과 제도는 바뀔 수 있으므로 신고·신청 전에는 글 하단의 공식 출처에서 최신 기준을 확인해 주세요.</p>
      <h2>계산기 결과</h2>
      <p>계산기는 입력값과 공개된 기준(요율·공제 등)으로 낸 추정치입니다. 실제 세액·보험료는 개인 사정, 감면·공제 적용 여부, 기관의 결정에 따라 달라질 수 있습니다.</p>
      <h2>공공데이터 조회 결과</h2>
      <p>사업자 상태·국민연금 가입 사업장·시세·지표는 국세청, 국민연금공단, 한국은행, 한국석유공사, 한국농수산식품유통공사 등이 공개한 데이터를 조회 시점 그대로 보여 줍니다. 기관 자료의 갱신 시점에 따라 실제와 차이가 날 수 있습니다.</p>
      <h2>외부 링크</h2>
      <p>외부 사이트로 연결되는 링크는 이용자 편의를 위한 것이며, 연결된 사이트의 내용과 서비스에 대해서는 책임지지 않습니다.</p>
      <p>이 고지는 2026년 11월 14일부터 적용됩니다. 문의: cosmos0302@kakao.com</p>
      `,
    })
  );

  // 404
  await writeFile(path.join(dist, '404.html'), notFoundPage(), 'utf8');

  // sitemap.xml
  const lastmod = sorted[0]?.publishDate || '2026-09-12';
  const urls = [
    { path: '/', lastmod: site.homeLastModified || lastmod },
    ...['/about/', '/contact/', '/privacy/', '/terms/', '/disclaimer/'].map((path) => ({ path, lastmod: '2026-11-14' })),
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
  // 검색·답변용 크롤러는 명시적으로 허용한다(학습용 크롤러 차단은 Cloudflare 관리형 robots 가 앞부분에 붙인다)
  const searchBots = ['Googlebot', 'Bingbot', 'Yeti', 'Daumoa', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User', 'Claude-SearchBot', 'Claude-User', 'DuckAssistBot', 'Applebot'];
  const robots = `User-agent: *\nAllow: /\n\n${searchBots.map((b) => `User-agent: ${b}`).join('\n')}\nAllow: /\n\nUser-agent: Mediapartners-Google\nAllow: /\n\n# AI 답변 엔진용 사이트 안내: ${site.url}/llms.txt\nSitemap: ${site.url}/sitemap.xml\n`;
  await writeFile(path.join(dist, 'robots.txt'), robots, 'utf8');

  // assets + public
  await cp(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
  if (existsSync(path.join(root, 'public'))) {
    const files = await readdir(path.join(root, 'public'));
    for (const f of files) {
      // 폴더(예: 공개 목록에 없는 문서 폴더)도 그대로 복사한다
      await cp(path.join(root, 'public', f), path.join(dist, f), { recursive: true });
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
