// GET /api/policy?dept=all|mss|moel|moef — 정책브리핑(korea.kr) 정책뉴스 목록의 제목·대표 사진·출처·링크
// 정책브리핑 RSS 는 2026-07 중단되어 목록 화면(robots 허용)을 30분 캐시로 읽는다. 본문은 가져오지 않고 원문으로 보낸다.
// 사진 설명에 '연합뉴스'·'무단 전재'가 있는 기사는 사진 권리가 공공누리가 아니라서 사진 없이 제목만 쓴다.
import { json, error, cached } from './util.mjs';

export const POLICY_DEPTS = {
  all: '',
  mss: 'A00032', // 중소벤처기업부
  moel: 'A00001', // 고용노동부
  moef: 'A00041', // 재정경제부
  mohw: 'A00012', // 보건복지부
  motie: 'A00015', // 산업통상부
  data: 'A00038', // 국가데이터처
};
const BASE = 'https://www.korea.kr';

export async function policy({ request }) {
  const dept = new URL(request.url).searchParams.get('dept') || 'all';
  if (!(dept in POLICY_DEPTS)) return error('없는 분류입니다');
  return cached(request, 60 * 30, async () => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    try {
      const q = POLICY_DEPTS[dept] ? `?repCodeType=A&repCode=${POLICY_DEPTS[dept]}` : '';
      const res = await fetch(`${BASE}/news/policyNewsList.do${q}`, { signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; bizhelp-policy-card)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = parsePolicyList(await res.text());
      if (!items.length) throw new Error('목록을 읽지 못했습니다');
      return json({ ok: true, dept, items }, { maxAge: 900 });
    } catch (e) {
      return error(`정책브리핑 조회 실패: ${e.message}`, 502);
    } finally {
      clearTimeout(t);
    }
  });
}

const text = (s) => String(s || '').replace(/<[^>]+>/g, ' ')
  .replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&middot;/g, '·')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export function parsePolicyList(html) {
  const start = html.indexOf('class="list_type"');
  const body = start >= 0 ? html.slice(start) : html;
  const out = [];
  for (const m of body.matchAll(/<li>\s*<a href="(\/news\/policyNewsView\.do\?newsId=\d+)"[\s\S]*?<\/li>/g)) {
    const b = m[0];
    const title = text((b.match(/<strong>([\s\S]*?)<\/strong>/) || [])[1]);
    if (!title) continue;
    const img = (b.match(/<img src="(https:\/\/www\.korea\.kr\/[^"]+)"/) || [])[1] || '';
    const src = text((b.match(/<span class="source">([\s\S]*?)<\/span>\s*<\/span>/) || [])[1]);
    out.push({
      title,
      link: BASE + m[1],
      image: /연합뉴스|무단\s*전재|뉴시스|뉴스1/.test(b) ? '' : img,
      source: src ? `${src.split(' ').slice(1).join(' ') || '정책브리핑'}` : '정책브리핑',
      date: src.split(' ')[0] || '',
    });
    if (out.length >= 14) break;
  }
  return out;
}
