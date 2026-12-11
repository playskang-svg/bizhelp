#!/usr/bin/env node
// 비즈헬프 매거진 시드: content/mag/*.json(데스크가 조사해 쓴 '문제 해결 노트')을 검사한 뒤 D1 에 넣을 SQL 을 만든다.
//   npm run mag:seed                       # 검사 + content/mag/seed.sql 생성
//   node scripts/mag-seed.mjs && npx wrangler d1 execute bizhelp-biz --remote --file content/mag/seed.sql
//   node scripts/mag-seed.mjs --dir <폴더> --out <파일>   # 다른 폴더(시험용)
// 규칙: 필수 필드, 공식 출처 URL 3개 이상, 본문 2000자 이상(태그 포함, 글자만 1500자 이상), 해결 노트(kind=solve)는 H2 5개 순서,
//       과장 낱말 금지. 하나라도 어기면 SQL 을 만들지 않고 종료 코드 1.
// 같은 slug 가 있으면 내용을 바꾸되 published_at(처음 발행 시각)은 그대로 두고, 내용이 달라졌을 때만 updated_at 을 올린다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const argOf = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const DIR = path.resolve(argOf('--dir') || path.join(ROOT, 'content/mag'));
const OUT = path.resolve(argOf('--out') || path.join(DIR, 'seed.sql'));

export const CATS = ['tax', 'finance', 'law', 'labor', 'startup', 'marketing', 'industry', 'product', 'policy', 'support', 'economy', 'life'];
export const GENRES = ['tax', 'law', 'marketing', 'policy', 'economy', 'life'];
export const KINDS = ['solve', 'analysis', 'issue', 'review'];
export const SOLVE_H2 = ['어떤 문제인가', '왜 생기나', '이렇게 해결합니다', '실제 사례', '체크리스트'];
// 과장·낚시 낱말(본문·제목·dek). '최고 5억 원'처럼 법정 상한을 말하는 '최고'는 허용하고 '최고의·최고로'만 막는다.
export const BANNED = ['무조건', '100%', '최고의', '최고로', '역대급', '대박', '완벽하게', '확실하게 돈', '누구나 받', '절대 손해'];
// 공식 출처: 정부·공공기관 도메인
const OFFICIAL_OR = ['nhis.or.kr', 'nps.or.kr', 'semas.or.kr', 'kosmes.or.kr', 'kodit.co.kr', 'koreg.or.kr', 'klac.or.kr', 'kca.go.kr', 'kofair.or.kr', 'comwel.or.kr', '4insure.or.kr', 'kbiz.or.kr', 'sbiz.or.kr', 'noranumbrella.kr', 'kibo.or.kr', 'kosbi.re.kr', 'energy.or.kr', 'energyv.or.kr'];
export function isOfficial(u) {
  let h = '';
  try { h = new URL(String(u)).hostname.toLowerCase(); } catch { return false; }
  return h.endsWith('.go.kr') || h === 'korea.kr' || h.endsWith('.korea.kr') || h.endsWith('.re.kr') || OFFICIAL_OR.some((d) => h === d || h.endsWith(`.${d}`));
}

const text = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

/** 글 하나 검사 → 문제 목록(빈 배열이면 통과) */
export function check(a, file = '') {
  const err = [];
  for (const k of ['slug', 'title', 'dek', 'category', 'genre', 'kind', 'body_html']) if (!a[k] || typeof a[k] !== 'string') err.push(`${k} 없음`);
  if (a.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug)) err.push('slug 는 영문 소문자·숫자·하이픈만');
  if (file && a.slug && path.basename(file, '.json') !== a.slug) err.push(`파일명(${path.basename(file)})과 slug 가 다름`);
  if (a.category && !CATS.includes(a.category)) err.push(`category '${a.category}' 는 ${CATS.join('|')} 중 하나`);
  if (a.genre && !GENRES.includes(a.genre)) err.push(`genre '${a.genre}' 는 ${GENRES.join('|')} 중 하나`);
  if (a.kind && !KINDS.includes(a.kind)) err.push(`kind '${a.kind}' 는 ${KINDS.join('|')} 중 하나`);
  if (!Array.isArray(a.keywords) || !a.keywords.length) err.push('keywords 배열 없음');
  if (!Array.isArray(a.faq) || a.faq.length < 2 || a.faq.some((f) => !f || !f.q || !f.a)) err.push('faq 2개 이상({q,a})');
  const src = Array.isArray(a.sources) ? a.sources : [];
  const off = src.filter((s) => s && isOfficial(s.url));
  if (off.length < 3) err.push(`공식 출처 URL 3개 이상 필요(지금 ${off.length}개)`);
  if (src.some((s) => !s || !s.name || !s.checked)) err.push('sources 마다 name·checked(확인일) 필요');
  const body = String(a.body_html || '');
  if (body.length < 2000) err.push(`본문 ${body.length}자(태그 포함) — 2000자 이상`);
  if (text(body).length < 1500) err.push(`본문 글자 ${text(body).length}자 — 1500자 이상`);
  if (/<h1[\s>]/i.test(body)) err.push('본문에 h1 금지(제목은 title)');
  if (/<script|on\w+=/i.test(body)) err.push('본문에 script·이벤트 속성 금지');
  if (a.kind === 'solve') {
    const h2 = [...body.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => text(m[1]).replace(/\s+/g, ''));
    let i = 0;
    for (const want of SOLVE_H2) {
      const w = want.replace(/\s+/g, '');
      const at = h2.findIndex((h, j) => j >= i && h.startsWith(w));
      if (at < 0) { err.push(`H2 '${want}' 이 없거나 순서가 다름(지금: ${h2.join(' / ')})`); break; }
      i = at + 1;
    }
  }
  const all = `${a.title} ${a.dek} ${text(body)} ${(a.faq || []).map((f) => `${f.q} ${f.a}`).join(' ')}`;
  const bad = BANNED.filter((w) => all.includes(w));
  if (bad.length) err.push(`과장 낱말: ${bad.join(', ')}`);
  return err;
}

const q = (v) => (v === null || v === undefined || v === '' ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
export const kstNow = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }).format(new Date());

/** 글 하나 → UPSERT 문 */
export function upsert(a, now = kstNow()) {
  const cols = {
    slug: a.slug, title: a.title, dek: a.dek, category: a.category, genre: a.genre, kind: a.kind || 'solve',
    keywords: JSON.stringify(a.keywords || []), body_html: a.body_html, faq: JSON.stringify(a.faq || []), sources: JSON.stringify(a.sources || []),
    hero_image: a.hero_image || null, hero_alt: a.hero_alt || null, hero_credit: a.hero_credit || null,
    status: 'published', topic_id: a.topic_id || null, created_at: now, updated_at: now, published_at: now,
  };
  const names = Object.keys(cols);
  const changed = ['title', 'dek', 'body_html', 'faq', 'sources', 'keywords', 'category', 'kind'].map((c) => `mag_articles.${c} IS NOT excluded.${c}`).join(' OR ');
  const set = names.filter((c) => !['slug', 'created_at', 'updated_at', 'published_at'].includes(c)).map((c) => `${c} = excluded.${c}`);
  set.push(`updated_at = CASE WHEN ${changed} THEN excluded.updated_at ELSE mag_articles.updated_at END`);
  set.push('published_at = COALESCE(mag_articles.published_at, excluded.published_at)');
  set.push('created_at = COALESCE(mag_articles.created_at, excluded.created_at)');
  return `INSERT INTO mag_articles (${names.join(', ')}) VALUES (${names.map((c) => q(cols[c])).join(', ')})\n  ON CONFLICT(slug) DO UPDATE SET ${set.join(', ')};`;
}

export function build(dir = DIR) {
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const ok = []; const bad = [];
  const seen = new Set();
  for (const f of files) {
    let a;
    try { a = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { bad.push([f, [`JSON 읽기 실패: ${e.message}`]]); continue; }
    const e = check(a, f);
    if (a.slug && seen.has(a.slug)) e.push('slug 중복');
    seen.add(a.slug);
    (e.length ? bad : ok).push(e.length ? [f, e] : a);
  }
  return { files, ok, bad };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { files, ok, bad } = build();
  if (!files.length) { console.log(`글 없음: ${DIR} 에 *.json 이 없습니다. SQL 을 만들지 않았습니다.`); process.exit(0); }
  for (const [f, e] of bad) console.error(`✗ ${f}\n  - ${e.join('\n  - ')}`);
  if (bad.length) { console.error(`\n검사 실패 ${bad.length}건. 고친 뒤 다시 실행하세요(SQL 생성 안 함).`); process.exit(1); }
  const now = kstNow();
  const sql = [`-- 비즈헬프 매거진 시드 (${now} KST, ${ok.length}편). 생성: node scripts/mag-seed.mjs`, `-- 적용: npx wrangler d1 execute bizhelp-biz --remote --file ${path.relative(ROOT, OUT).replace(/\\/g, '/')}  (migrations 0001~0003 다음)`, ...ok.map((a) => upsert(a, now))].join('\n\n') + '\n';
  fs.writeFileSync(OUT, sql);
  for (const a of ok) console.log(`✓ ${a.slug} [${a.genre}/${a.kind}] ${a.title}`);
  console.log(`\n${ok.length}편 통과 → ${path.relative(ROOT, OUT)}`);
}
