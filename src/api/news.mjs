// GET /api/news?topic=biz|tax|support|startup|labor|market  (또는 ?q=검색어)
// 기사 제목·링크·언론사만 보여 준다(본문 복제 없음).
// 1순위 네이버 뉴스 검색 API(NAVER_CLIENT_ID/SECRET): 원문 링크라 앞 몇 건은 og:image(언론사 공개 대표 이미지)를 썸네일로 쓴다.
// 키가 없거나 네이버가 실패하면 구글 뉴스 RSS(키 불필요, 최근 7일). 이쪽은 news.google.com 경유 링크라 이미지가 없다.
import { json, error, fetchJson, cached, signLink } from './util.mjs';

export const NEWS_TOPICS = {
  biz: '소상공인',
  tax: '소상공인 세금 OR 부가가치세 OR 종합소득세',
  support: '소상공인 지원사업',
  startup: '창업 지원',
  labor: '최저임금 4대보험',
  market: '자영업 폐업',
};
// 네이버는 OR 문법이 달라 따로 둔다(없으면 NEWS_TOPICS 그대로)
const NAVER_TOPICS = { tax: '부가가치세 종합소득세 신고' };
const THUMBS = 4; // 썸네일을 찾는 기사 수 (Worker 하위 요청 수를 작게 유지)

export async function news({ request, env }) {
  const url = new URL(request.url);
  const topic = url.searchParams.get('topic');
  const q = (NEWS_TOPICS[topic] || url.searchParams.get('q') || NEWS_TOPICS.biz).slice(0, 50);
  if (url.searchParams.has('demo')) return json({ ok: true, demo: true, items: DEMO_NEWS });
  return cached(request, 60 * 20, async () => {
    let items = [];
    if (env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET) {
      try { items = await naver((NAVER_TOPICS[topic] || q).slice(0, 50), env); } catch { /* 구글로 넘어간다 */ }
    }
    try {
      if (!items.length) items = await google(q);
      await Promise.all(items.map(async (n) => { n.s = await signLink(env, n.link); })); // /read/ 액자용 서명
      return json({ ok: true, demo: false, topic: topic || null, items }, { maxAge: 900 });
    } catch (e) {
      return error(`뉴스 조회 실패: ${e.message}`, 502);
    }
  });
}

async function naver(q, env) {
  const r = await fetchJson(
    `https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(q)}&display=14&sort=date`,
    { headers: { 'X-Naver-Client-Id': env.NAVER_CLIENT_ID, 'X-Naver-Client-Secret': env.NAVER_CLIENT_SECRET } },
  );
  const seen = new Set();
  const items = (r.items || []).map((n) => {
    const link = n.originallink || n.link;
    let source = '';
    try { source = new URL(link).hostname.replace(/^(www|m|news)\./, ''); } catch { /* 주소 오류 */ }
    return { title: strip(n.title), link, source, pubDate: n.pubDate, image: '' };
  }).filter((n) => /^https?:\/\//.test(n.link) && (seen.has(n.title) ? false : seen.add(n.title)));
  // 앞 기사들의 대표 이미지를 동시에 찾는다. 실패하면 이미지 없이 둔다.
  await Promise.all(items.slice(0, THUMBS).map(async (n) => { n.image = await ogImage(n.link); }));
  return items;
}

async function google(q) {
  const res = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:7d`)}&hl=ko&gl=KR&ceid=KR:ko`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseRss(await res.text()).slice(0, 14);
}

/** 기사 페이지 앞부분에서 og:image 주소만 꺼낸다 (https 만, 3초 제한) */
async function ogImage(link) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 3000);
  try {
    const res = await fetch(link, { signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; bizhelp-news-card)' }, redirect: 'follow' });
    if (!res.ok || !/html/i.test(res.headers.get('content-type') || '')) return '';
    const reader = res.body.getReader();
    let html = '';
    const dec = new TextDecoder();
    while (html.length < 60000) {
      const { done, value } = await reader.read();
      if (done) break;
      html += dec.decode(value, { stream: true });
      if (/<\/head>/i.test(html)) break;
    }
    reader.cancel().catch(() => {});
    const m = html.match(/<meta[^>]+(?:property|name)=["']og:image(?::url)?["'][^>]*>/i);
    const c = m && m[0].match(/content=["']([^"']+)["']/i);
    if (!c) return '';
    const u = new URL(c[1].replace(/&amp;/g, '&').trim(), res.url || link);
    return u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  } finally {
    clearTimeout(t);
  }
}

/** 구글 뉴스 RSS → [{title, link, source, pubDate, image}] (최신순, 같은 제목 1건) */
export function parseRss(xml) {
  const tag = (s, t) => { const m = s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? strip(m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '')).trim() : ''; };
  const seen = new Set();
  return xml.split('<item>').slice(1).map((it) => {
    const source = tag(it, 'source');
    // 제목 끝의 " - 언론사" 꼬리는 언론사 칸에 따로 있으니 뗀다
    const title = tag(it, 'title').replace(new RegExp(`\\s+-\\s+${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '');
    return { title, link: tag(it, 'link'), source, pubDate: tag(it, 'pubDate'), image: '' };
  }).sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate)) // 최신순 먼저 → 같은 제목은 최신 기사가 남는다
    .filter((n) => n.title && /^https:\/\//.test(n.link) && (seen.has(n.title) ? false : seen.add(n.title)));
}

const strip = (s) => String(s)
  .replace(/<[^>]+>/g, '')
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const DEMO_NEWS = [
  '(샘플) 소상공인 정책자금 2차 접수 시작',
  '(샘플) 간이과세 기준금액 상향 논의',
  '(샘플) 지역 브랜드로 성장한 동네 가게들',
  '(샘플) 폐업 소상공인 재기 지원 확대',
  '(샘플) 전자세금계산서 의무발급 대상 확대 안내',
].map((title) => ({ title, link: '#', source: 'example.com', image: '', pubDate: new Date().toUTCString() }));
