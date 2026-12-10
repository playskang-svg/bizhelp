// 장르별 '오늘의 트렌드' — 네이버 공식 API만 쓴다(데이터랩 화면은 robots 전체 차단이라 긁지 않는다).
//   데이터랩 검색어트렌드 API(/v1/datalab/search): 키워드별 최근 15일 상대 검색 추이 → 전일·전주 대비, 연속 상승일
//   데이터랩 쇼핑인사이트 API(/v1/datalab/shopping/categories): 경제(소비 흐름) 장르에 분야별 쇼핑 클릭 추이
//   검색광고 keywordstool: 월간 검색량(PC+모바일)
//   쇼핑 검색 API(/v1/search/shop.json): 라이프 키워드 가격대(최저·중간)
// 하위 요청: 장르 6개 × (데이터랩 2 + 검색량 2) + 쇼핑인사이트 2 = 26 (워커 한도 50). AI 호출 없음.
import { GENRES, GENRE_IDS, tokens, matchExisting, kstDay } from './collect-core.mjs';

// 장르별 기본 관찰 키워드(검색어트렌드 그룹 1개 = 키워드 1개). 수집 후보 키워드가 앞에 붙는다.
export const TREND_SEEDS = {
  tax: ['부가세신고', '종합소득세', '간이과세자', '세금계산서', '경정청구', '현금영수증', '간편장부', '원천세', '노란우산공제 소득공제', '세무조사'],
  law: ['상가임대차보호법', '권리금', '계약갱신요구권', '내용증명', '주휴수당', '퇴직금', '근로계약서', '개인정보보호법', '노쇼', '영업정지'],
  marketing: ['스마트플레이스', '네이버 리뷰', '배달앱 광고', '인스타 마케팅', '체험단', '숏폼', '검색광고', '당근 광고', '상세페이지', '단골 관리'],
  policy: ['소상공인 지원금', '정책자금', '특례보증', '희망리턴패키지', '폐업지원금', '배달비 지원', '스마트상점', '두루누리', '온누리상품권 가맹', '소상공인24'],
  economy: ['기준금리', '환율', '소비자물가', '외식물가', '자영업자 폐업', '공실률', '카드승인액', '최저임금', '가계대출', '프랜차이즈 창업'],
  life: ['노란우산공제', '국민연금 지역가입자', '건강보험료 지역가입자', '자영업자 실업급여', '연금저축', 'IRP', '건강검진', '실손보험', '가업승계', '자영업자 노후'],
};
// 쇼핑인사이트 분야(네이버 쇼핑 카테고리 코드)
const SHOP_CATS = [
  { name: '식품', param: ['50000006'] }, { name: '생활/건강', param: ['50000008'] },
  { name: '디지털/가전', param: ['50000003'] }, { name: '여가/생활편의', param: ['50000009'] },
];

const ymd = (d) => kstDay(d);
const pct = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null);

/** ratio 배열(오래된→최근) → 변화 지표 */
export function trendStats(series) {
  const v = series.map((x) => Number(x) || 0);
  const n = v.length;
  if (n < 2) return { ratio: v[n - 1] || 0, change_day: null, change_week: null, rise_days: 0 };
  const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  let rise = 0;
  for (let i = n - 1; i > 0 && v[i] > v[i - 1]; i--) rise++;
  return { ratio: v[n - 1], change_day: pct(v[n - 1], v[n - 2]), change_week: n >= 14 ? pct(avg(v.slice(-7)), avg(v.slice(-14, -7))) : null, rise_days: rise };
}

const fmtN = (n) => (n >= 10000 ? `${Math.round(n / 1000) / 10}만` : n.toLocaleString('ko-KR'));
export function trendNote(r) {
  const p = [];
  if (r.change_week != null) p.push(`전주 대비 ${r.change_week > 0 ? '+' : ''}${r.change_week}%`);
  else if (r.change_day != null) p.push(`전일 대비 ${r.change_day > 0 ? '+' : ''}${r.change_day}%`);
  if (r.rise_days >= 2) p.push(`${r.rise_days}일 연속 상승`);
  if (r.volume) p.push(`월 ${fmtN(r.volume)}회 검색`);
  if (r.price_min) p.push(`가격 ${fmtN(r.price_min)}~${fmtN(r.price_med || r.price_min)}원`);
  return p.join(' · ') || '추이 집계 중';
}

async function hmacB64(secret, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)))));
}

/** 키워드 선정: 그 장르의 최근 후보 키워드(앞 2개 붙여 쓰지 않고 가장 특징적인 낱말) + 기본 키워드, 최대 10개 */
export function pickKeywords(genre, topics = []) {
  const fromTopics = topics.filter((t) => t.genre === genre && t.status !== 'skip').sort((a, b) => (b.best_score || 0) - (a.best_score || 0))
    .map((t) => (t.keywords || []).find((k) => k.length >= 3 && !/^\d/.test(k)) || (t.keywords || [])[0]).filter(Boolean);
  return [...new Set([...fromTopics.slice(0, 3), ...TREND_SEEDS[genre]])].slice(0, 10);
}

/**
 * 트렌드 한 번 계산. get(url, init) → Response 와 같은 {ok, status, json()}(워커는 fetch 그대로).
 * existing: 매거진 발행 기사 [{kind,title,url,tok,keywords}] — 상세 기사 중복 판단용.
 * 결과 rows: trend_daily 행 배열(day 는 어제 KST, 데이터랩은 하루 늦게 집계).
 */
export async function computeTrends(env, { get = fetch, topics = [], existing = [], now = new Date() } = {}) {
  const day = ymd(new Date(+now - 864e5));
  const start = ymd(new Date(+now - 15 * 864e5));
  const minVol = Number(env.TREND_MIN_VOLUME || 1000);
  const nv = env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET ? { 'X-Naver-Client-Id': env.NAVER_CLIENT_ID, 'X-Naver-Client-Secret': env.NAVER_CLIENT_SECRET } : null;
  const ad = env.NAVER_AD_API_KEY && env.NAVER_AD_SECRET && env.NAVER_AD_CUSTOMER;
  const errors = [];
  const rows = [];
  const safe = async (label, fn) => { try { return await fn(); } catch (e) { errors.push(`${label}: ${e.message || e}`); return null; } };

  for (const genre of GENRE_IDS) {
    const kws = pickKeywords(genre, topics);
    const map = new Map(kws.map((k) => [k, { day, genre, keyword: k, source: [] }]));
    // 1) 검색어트렌드: 그룹 5개씩 2번
    if (nv) {
      for (let i = 0; i < kws.length; i += 5) {
        const part = kws.slice(i, i + 5);
        const j = await safe(`데이터랩 ${genre}`, async () => {
          const r = await get('https://openapi.naver.com/v1/datalab/search', { method: 'POST', headers: { ...nv, 'content-type': 'application/json' },
            body: JSON.stringify({ startDate: start, endDate: day, timeUnit: 'date', keywordGroups: part.map((k) => ({ groupName: k, keywords: [k] })) }) });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        });
        for (const res of (j && j.results) || []) {
          const row = map.get(res.title); if (!row) continue;
          const series = (res.data || []).map((d) => d.ratio);
          Object.assign(row, trendStats(series), { series: series.slice(-15) });
          row.source.push('datalab');
        }
      }
    }
    // 2) 검색량: 5개씩 2번
    if (ad) {
      for (let i = 0; i < kws.length; i += 5) {
        const hints = kws.slice(i, i + 5).map((k) => k.replace(/\s+/g, ''));
        const j = await safe(`검색량 ${genre}`, async () => {
          const ts = String(Date.now()); const uri = '/keywordstool';
          const r = await get(`https://api.searchad.naver.com${uri}?hintKeywords=${encodeURIComponent(hints.join(','))}&showDetail=1`, {
            headers: { 'X-Timestamp': ts, 'X-API-KEY': env.NAVER_AD_API_KEY, 'X-Customer': String(env.NAVER_AD_CUSTOMER), 'X-Signature': await hmacB64(env.NAVER_AD_SECRET, `${ts}.GET.${uri}`) } });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        });
        const num = (v) => (typeof v === 'number' ? v : 5);
        for (const x of (j && j.keywordList) || []) {
          const k = kws.find((kw) => kw.replace(/\s+/g, '') === x.relKeyword); if (!k) continue;
          const row = map.get(k); row.volume = num(x.monthlyPcQcCnt) + num(x.monthlyMobileQcCnt); row.source.push('searchad');
        }
      }
    }
    // 3) 쇼핑 검색 가격대: 사업자 장르 개편(2026-12) 뒤로는 쓰지 않음(하위 요청 절약). 필요하면 장르를 지정해 켠다
    if (nv && genre === env.TREND_PRICE_GENRE) {
      for (const k of kws.slice(0, 5)) {
        const j = await safe(`쇼핑 ${k}`, async () => {
          const r = await get(`https://openapi.naver.com/v1/search/shop.json?query=${encodeURIComponent(k)}&display=20&sort=sim`, { headers: nv });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        });
        const prices = ((j && j.items) || []).map((x) => Number(x.lprice)).filter((p) => p > 0).sort((a, b) => a - b);
        if (prices.length) { const row = map.get(k); row.price_min = prices[0]; row.price_med = prices[Math.floor(prices.length / 2)]; row.source.push('shop'); }
      }
    }
    for (const row of map.values()) {
      if (!row.source.length) continue;
      const ex = matchExisting(tokens(row.keyword).concat([row.keyword]), existing);
      const inMag = existing.some((e) => (e.keywords || []).includes(row.keyword) || String(e.title || '').includes(row.keyword));
      row.detail_candidate = row.rise_days >= 3 && (row.volume || 0) >= minVol && !ex && !inMag ? 1 : 0;
      row.note = trendNote(row);
      rows.push(row);
    }
  }
  // 4) 쇼핑인사이트: 라이프 분야 클릭 추이(분야명을 키워드 칸에)
  // 네이버 API 는 한 번에 분야 3개까지만 받는다(4개면 HTTP 400). 3개씩 나눠 부른다.
  const shopResults = [];
  for (let i = 0; nv && i < SHOP_CATS.length; i += 3) {
    const j = await safe('쇼핑인사이트', async () => {
      const r = await get('https://openapi.naver.com/v1/datalab/shopping/categories', { method: 'POST', headers: { ...nv, 'content-type': 'application/json' },
        body: JSON.stringify({ startDate: start, endDate: day, timeUnit: 'date', category: SHOP_CATS.slice(i, i + 3) }) });
      if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text().catch(() => '')).slice(0, 120)}`);
      return r.json();
    });
    shopResults.push(...((j && j.results) || []));
  }
  {
    for (const res of shopResults) {
      const series = (res.data || []).map((d) => d.ratio);
      const row = { day, genre: 'economy', keyword: `쇼핑:${res.title}`, ...trendStats(series), series: series.slice(-15), source: ['shopping-insight'], detail_candidate: 0 };
      row.note = `쇼핑 클릭 ${trendNote(row)}`;
      rows.push(row);
    }
  }
  return { day, rows, errors };
}

/** 정렬: 상세 기사 후보 → 전주 변화 → 검색량 */
export const rankTrends = (rows) => [...rows].sort((a, b) => (b.detail_candidate - a.detail_candidate) || ((b.change_week ?? -999) - (a.change_week ?? -999)) || ((b.volume || 0) - (a.volume || 0)));

export const GENRE_LABELS = Object.fromEntries(GENRE_IDS.map((g) => [g, GENRES[g].label]));
