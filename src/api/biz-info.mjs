// GET /api/biz/info?b_no=1234567890         — 사업자 기본 정보(상호·대표자·주소·업태) 1건
// GET /api/biz/search?by=name|ceo&q=비즈헬프 — 상호 앞부분 / 법인 대표자 이름으로 찾기 (최대 30건)
// 자료: D1 bizhelp-biz — biz(공정위 통신판매사업자 공개 파일, 매주 갱신), ins(근로복지공단 고용·산재보험 가입 사업장, 연 1회).
// 개인사업자 대표자·주소는 적재 단계에서 가렸다.
import { json, error, cached, onlyDigits } from './util.mjs';

const COLS = 'bno, corp, name, ceo, addr, office, reported, state, sale, items, src';
const normName = (s) => String(s || '').replace(/주식회사|유한회사|유한책임회사|합자회사|합명회사|\(주\)|\(유\)|㈜|\s+/g, '').toLowerCase();

export async function bizInfo({ request, env }) {
  const bno = onlyDigits(new URL(request.url).searchParams.get('b_no'));
  if (bno.length !== 10) return error('사업자등록번호 10자리를 입력하세요');
  if (!env.BIZDB) return error('사업자 정보 연결을 준비하고 있습니다.', 503);
  return cached(request, 60 * 60 * 6, async () => { // 주 1회 갱신 자료라 6시간이면 충분
    const [row, ins] = await Promise.all([
      env.BIZDB.prepare(`SELECT ${COLS} FROM biz WHERE bno = ?`).bind(bno).first(),
      // 근로복지공단 고용·산재보험 가입 사업장(연 1회 갱신, scripts/build-ins-db.mjs). 테이블이 아직 없어도 통신판매 정보는 내보낸다
      env.BIZDB.prepare('SELECT corp, name, addr, ind, est, workers, sites, active FROM ins WHERE bno = ?').bind(bno).first().catch(() => null),
    ]);
    return json({ ok: true, found: !!row, info: row || null, ins: ins || null }, { maxAge: 3600 });
  });
}

export async function bizSearch({ request, env }) {
  const url = new URL(request.url);
  const by = url.searchParams.get('by') === 'ceo' ? 'ceo' : 'name';
  const q = (url.searchParams.get('q') || '').trim().slice(0, 40);
  if ([...q].length < 2) return error('두 글자 이상 입력하세요');
  if (!env.BIZDB) return error('사업자 검색 연결을 준비하고 있습니다.', 503);
  return cached(request, 60 * 60 * 6, async () => {
    // 앞부분 일치만 쓴다: 색인을 타서 읽는 행 수가 결과 수만큼만 든다 (전체 훑기 금지)
    const stmt = by === 'ceo'
      ? env.BIZDB.prepare(`SELECT ${COLS} FROM biz WHERE corp = 1 AND ceo >= ?1 AND ceo < ?1 || char(1114111) ORDER BY state = '정상영업' DESC, reported DESC LIMIT 30`).bind(q)
      : env.BIZDB.prepare(`SELECT ${COLS} FROM biz WHERE nname >= ?1 AND nname < ?1 || char(1114111) ORDER BY state = '정상영업' DESC, reported DESC LIMIT 30`).bind(normName(q));
    const { results } = await stmt.all();
    return json({ ok: true, by, q, results }, { maxAge: 3600 });
  });
}
