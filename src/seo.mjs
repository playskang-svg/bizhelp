// 검색(SEO)·답변 엔진(AEO)·생성형 AI 검색(GEO) 공통 도우미.
// 빌드(templates.mjs)와 워커(mag/render.mjs)가 함께 쓰므로 다른 모듈을 불러오지 않는다.

export const SEO_SITE = 'https://bizhelp.kr';
export const ORG_ID = `${SEO_SITE}/#organization`;
export const LOGO_URL = `${SEO_SITE}/assets/logo-512.png`;
export const EDITOR = '비즈헬프 편집부';

// 'YYYY-MM-DD' 또는 'YYYY-MM-DD HH:MM(:SS)' (한국 시각으로 저장된 값) → ISO 8601 (+09:00)
export function isoKst(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (m) return `${m[1]}T00:00:00+09:00`;
  m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(:\d{2})?$/);
  if (m) return `${m[1]}T${m[2]}${m[3] || ':00'}+09:00`;
  return s; // 이미 ISO(시간대 포함)이거나 비어 있으면 그대로
}

// 색인 허용 페이지는 큰 이미지 미리보기·긴 스니펫을 허용한다(구글 Discover·AI 개요 인용에 유리)
export function robotsFull(robots = 'index, follow') {
  const r = String(robots || '').trim();
  if (!/^index\b/.test(r) || /max-snippet/.test(r)) return r;
  return `${r}, max-image-preview:large, max-snippet:-1, max-video-preview:-1`;
}

// 제목에서 검색어 덩어리를 뽑는다: '면세사업자 사업장현황신고 2027, 2월 10일까지 …?' → ['면세사업자 사업장현황신고 2027', …]
export function keywordsOf(title, extra = [], tail = []) {
  const parts = String(title || '')
    .replace(/<[^>]+>/g, '')
    .split(/[,?!|()\[\]{}…:]+|\s[-–—]\s/)
    .map((x) => x.replace(/\s+/g, ' ').trim())
    .filter((x) => x.length >= 2 && x.length <= 22 && !/^\d+$/.test(x))
    // 문장형 질문 조각('…가산세는', '…해야 할까')은 검색어가 아니라서 뚜다
    .filter((x) => !/(은|는|까|요|나|다|니|죠|로|에서|할|될|받을|얼마|언제|뭘|어디|왜|누가)$/.test(x) || x.split(' ').length <= 2);
  // 첫 덩어리에 연도가 붙어 있으면 연도 없는 형태도 함께 둔다('종합소득세 세율표 2026' → '종합소득세 세율표')
  const base = parts[0] ? parts[0].replace(/\s*\d{4}(·\d{4})?년?$/, '').trim() : '';
  if (base && base !== parts[0] && base.length >= 2) parts.splice(1, 0, base);
  const out = [];
  for (const k of [...extra, ...parts, ...tail]) {
    const v = String(k || '').trim();
    if (v && !out.includes(v)) out.push(v);
  }
  return out.slice(0, 10);
}

// 출처 HTML('<a href="...">이름</a>') 또는 {name,url} → schema.org CreativeWork 목록
export function citationsOf(sources = []) {
  const out = [];
  for (const s of sources) {
    if (s && typeof s === 'object') {
      if (s.url) out.push({ '@type': 'CreativeWork', name: String(s.name || s.url), url: s.url });
      else if (s.name) out.push({ '@type': 'CreativeWork', name: String(s.name) });
      continue;
    }
    const str = String(s || '');
    const href = (str.match(/href="([^"]+)"/) || [])[1];
    const name = str.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (href && /^https?:/.test(href)) out.push({ '@type': 'CreativeWork', name: name || href, url: href.replace(/&amp;/g, '&') });
    else if (name) out.push({ '@type': 'CreativeWork', name }); // 주소 없는 법령·기관 안내도 근거로 밝힌다
  }
  return out;
}

export const textLen = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, '').length;

export const orgRef = () => ({ '@type': 'Organization', '@id': ORG_ID, name: '비즈헬프', url: SEO_SITE, logo: { '@type': 'ImageObject', url: LOGO_URL, width: 512, height: 512 } });
export const editorRef = () => ({ '@type': 'Organization', name: EDITOR, url: `${SEO_SITE}/about/` });
