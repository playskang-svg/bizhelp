// 글마다 최소 3개(썸네일 1 + 다이어그램 2) 들어가는 인라인 SVG 생성기.
// 전부 그 글의 실제 데이터(카테고리·제목·섹션 제목·체크리스트)로만 그려서
// 문맥과 어긋나는 스톡 이미지 문제([[stock-photo-breed-mismatch]])가 생기지 않는다.

const FONT = "'Pretendard', -apple-system, 'Malgun Gothic', sans-serif";

export const CATEGORY_STYLE = {
  register: { accent: '#b5461e', icon: 'document' },
  tax: { accent: '#1d6f5c', icon: 'calculator' },
  insurance: { accent: '#2f5fa8', icon: 'shield' },
  support: { accent: '#b8860b', icon: 'coins' },
  bank: { accent: '#5b4b8a', icon: 'card' },
};

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 한글은 폭이 일정해서 글자 수 기준으로만 끊어도 크게 어긋나지 않는다.
function wrapLines(text, maxChars, maxLines = 2) {
  const clean = String(text)
    .replace(/^\d+[.)]\s*/, '')
    .trim();
  if (clean.length <= maxChars) return [clean];
  const lines = [];
  let rest = clean;
  while (rest.length > maxChars && lines.length < maxLines - 1) {
    lines.push(rest.slice(0, maxChars));
    rest = rest.slice(maxChars);
  }
  if (rest.length > maxChars) rest = rest.slice(0, maxChars - 1) + '…';
  lines.push(rest);
  return lines;
}

function hashSlug(slug) {
  let h = 0;
  for (let i = 0; i < slug.length; i += 1) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  return h;
}

function iconMarkup(name) {
  switch (name) {
    case 'document':
      return '<rect x="5" y="2" width="14" height="20" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 7h8M8 11h8M8 15h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>';
    case 'calculator':
      return '<rect x="4" y="3" width="16" height="18" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 7h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="7.5" cy="12" r="1.1" fill="currentColor"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/><circle cx="16.5" cy="12" r="1.1" fill="currentColor"/><circle cx="7.5" cy="16.5" r="1.1" fill="currentColor"/><circle cx="12" cy="16.5" r="1.1" fill="currentColor"/><circle cx="16.5" cy="16.5" r="1.1" fill="currentColor"/>';
    case 'shield':
      return '<path d="M12 2.5 L19.5 5.5 V11 C19.5 16 16 20 12 21.5 C8 20 4.5 16 4.5 11 V5.5 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 8.5v6M9 11.5h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>';
    case 'coins':
      return '<ellipse cx="9" cy="15.5" rx="6.5" ry="3.1" fill="none" stroke="currentColor" stroke-width="1.6"/><ellipse cx="9" cy="12" rx="6.5" ry="3.1" fill="none" stroke="currentColor" stroke-width="1.6"/><ellipse cx="9" cy="8.5" rx="6.5" ry="3.1" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="9" y="9.8" font-size="4.6" text-anchor="middle" fill="currentColor" font-weight="700">₩</text>';
    case 'card':
      return '<rect x="3" y="6" width="18" height="13" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 10.5h18" stroke="currentColor" stroke-width="1.6"/><rect x="5.5" y="13.5" width="5" height="2.2" rx="0.4" fill="currentColor"/>';
    default:
      return '';
  }
}

/** 목록·상세 공통으로 쓰는 카테고리 색 배경 썸네일. slug로 장식 위치를 살짝 흔들어 같은 카테고리 안에서도 티가 나게 한다. */
export function articleThumbnail({ category, categoryLabel, title, slug }) {
  const style = CATEGORY_STYLE[category] || CATEGORY_STYLE.register;
  const h = hashSlug(slug);
  const decoX = 340 + (h % 90);
  const decoY = 30 + ((h >> 4) % 60);
  const decoR = 60 + ((h >> 8) % 50);
  const decoR2 = 30 + ((h >> 12) % 30);
  const titleLines = wrapLines(title, 14, 2);
  const W = 480;
  const H = 270;
  const titleTspans = titleLines.map((l, i) => `<tspan x="28" dy="${i === 0 ? 0 : 28}">${escapeXml(l)}</tspan>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="aspect-ratio:${W}/${H};font-family:${FONT}" role="img" aria-label="${escapeXml(categoryLabel)} · ${escapeXml(title)}" class="thumb-svg">
<rect width="${W}" height="${H}" rx="14" fill="${style.accent}"/>
<circle cx="${decoX}" cy="${decoY}" r="${decoR}" fill="#ffffff" opacity="0.09"/>
<circle cx="${(decoX + 130) % W}" cy="${H - 26}" r="${decoR2}" fill="#ffffff" opacity="0.07"/>
<g transform="translate(28,24) scale(1.7)" style="color:#ffffff" opacity="0.95">${iconMarkup(style.icon)}</g>
<text x="28" y="118" font-size="13" font-weight="700" fill="#ffffff" opacity="0.85" letter-spacing="0.02em">${escapeXml(categoryLabel)}</text>
<text x="28" y="150" font-size="23" font-weight="800" fill="#ffffff">${titleTspans}</text>
</svg>`;
}

/** 목록 줄에 쓰는 작은 아이콘 칩 — 텍스트 없이 카테고리 색·아이콘만. */
export function categoryChip({ category, categoryLabel }) {
  const style = CATEGORY_STYLE[category] || CATEGORY_STYLE.register;
  return `<svg viewBox="0 0 40 40" width="100%" style="aspect-ratio:1/1" role="img" aria-label="${escapeXml(categoryLabel)}" class="chip-svg">
<rect width="40" height="40" rx="10" fill="${style.accent}"/>
<g transform="translate(8,8)" style="color:#ffffff">${iconMarkup(style.icon)}</g>
</svg>`;
}

/** 글의 섹션 제목을 그대로 세로 절차 다이어그램으로 그린다 — 본문과 다른 내용을 지어내지 않는다.
 *  제목 텍스트는 HTML figcaption 쪽에서 담당하므로 SVG 안에는 넣지 않는다(크롤러가 읽는 텍스트를 이미지 안에 가두지 않기 위함). */
export function stepDiagram({ steps, accent, hrefs = [] }) {
  const items = steps.slice(0, 6).map((s) => wrapLines(s, 22, 2));
  const W = 480;
  const lineH = 19;
  const gap = 22;
  let y = 19;
  const blocks = [];
  items.forEach((lines, i) => {
    const cy = y;
    const tspans = lines.map((l, li) => `<tspan x="54" dy="${li === 0 ? 0 : lineH}">${escapeXml(l)}</tspan>`).join('');
    const step =
      `<circle cx="27" cy="${cy}" r="15" fill="${accent}"/>` +
      `<text x="27" y="${cy + 5}" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">${i + 1}</text>` +
      `<text x="54" y="${cy + 5}" font-size="14.5" font-weight="600" fill="#1c222b">${tspans}</text>`;
    // 단계를 누르면 본문 해당 소제목으로 이동(무반응 클릭 시정, 2026-11-13)
    const href = hrefs[i];
    blocks.push(
      href
        ? `<a href="${escapeXml(href)}" class="diagram-step"><rect x="0" y="${cy - 17}" width="${W}" height="${(lines.length - 1) * lineH + 34}" fill="transparent"/>${step}</a>`
        : step
    );
    const blockHeight = lines.length === 1 ? lineH + gap : lines.length * lineH + gap;
    const nextY = y + blockHeight;
    if (i < items.length - 1) {
      blocks.push(`<line x1="27" y1="${cy + 15}" x2="27" y2="${nextY - 15}" stroke="${accent}" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" opacity="0.55"/>`);
    }
    y = nextY;
  });
  const H = y + 8;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="aspect-ratio:${W}/${H};font-family:${FONT}" ${hrefs.length ? 'role="navigation" aria-label="본문 목차"' : 'role="img" aria-label="핵심 절차 다이어그램"'} class="diagram-svg">
${blocks.join('')}
</svg>`;
}

/** 글의 checklist 배열을 체크마크 카드 이미지로 그린다. 제목은 HTML box-title이 담당한다. */
export function checklistDiagram({ items, accent }) {
  const rows = items.slice(0, 6).map((s) => wrapLines(s, 26, 2));
  const W = 480;
  const lineH = 18;
  const gap = 18;
  let y = 15;
  const blocks = [];
  rows.forEach((lines) => {
    const cy = y;
    const tspans = lines.map((l, li) => `<tspan x="46" dy="${li === 0 ? 0 : lineH}">${escapeXml(l)}</tspan>`).join('');
    blocks.push(
      `<circle cx="20" cy="${cy - 4}" r="11" fill="none" stroke="${accent}" stroke-width="1.8"/>` +
        `<path d="M15.5 ${cy - 4} l3 3 l6 -6.5" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<text x="46" y="${cy}" font-size="13.5" font-weight="500" fill="#1c222b">${tspans}</text>`
    );
    const blockHeight = lines.length === 1 ? lineH + gap : lines.length * lineH + gap;
    y += blockHeight;
  });
  const H = y + 6;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="aspect-ratio:${W}/${H};font-family:${FONT}" role="img" aria-label="체크리스트" class="diagram-svg">
${blocks.join('')}
</svg>`;
}
