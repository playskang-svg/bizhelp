// GET /api/news?q=소상공인 — 네이버 뉴스 검색 API (제목·링크만 노출, 본문 복제 없음)
import { json, error, fetchJson, cached } from './util.mjs';

const DEFAULT_Q = '소상공인';

export async function news({ request, env }) {
  const q = (new URL(request.url).searchParams.get('q') || DEFAULT_Q).slice(0, 50);
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) {
    if (!new URL(request.url).searchParams.has('demo')) return error('뉴스 연결을 준비하고 있습니다.', 503);
    return json({ ok: true, demo: true, items: DEMO_NEWS });
  }
  return cached(request, 60 * 10, async () => {
    try {
      const r = await fetchJson(
        `https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(q)}&display=12&sort=date`,
        { headers: { 'X-Naver-Client-Id': env.NAVER_CLIENT_ID, 'X-Naver-Client-Secret': env.NAVER_CLIENT_SECRET } },
      );
      const items = (r.items || []).map((n) => ({
        title: strip(n.title),
        link: n.originallink || n.link,
        pubDate: n.pubDate,
      }));
      return json({ ok: true, demo: false, items }, { maxAge: 600 });
    } catch (e) {
      return error(`뉴스 조회 실패: ${e.message}`, 502);
    }
  });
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
].map((title) => ({ title, link: '#', pubDate: new Date().toUTCString() }));
