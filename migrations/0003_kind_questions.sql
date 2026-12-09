-- 비즈헬프 매거진 3단계: 사업자 중심 개편(세무·법률·마케팅·정책·경제·사장님 생활) + 글 형식(kind) + 독자 고민(mag_questions)
-- 적용: npx wrangler d1 execute bizhelp-biz --remote --file migrations/0003_kind_questions.sql  (0001, 0002 다음)

-- 글 형식: solve 문제 해결 노트(기본) | analysis 분석 | issue 이슈·화제 | review 제품·업종 리뷰
ALTER TABLE mag_articles ADD COLUMN kind TEXT DEFAULT 'solve';

-- 옛 장르(돈·건강·사장님)를 새 장르로 옮긴다(정책은 그대로)
UPDATE research_topics SET genre = 'life' WHERE genre IN ('money', 'health');
UPDATE research_topics SET genre = 'tax' WHERE genre = 'biz';
UPDATE mag_articles SET genre = 'life' WHERE genre IN ('money', 'health');
UPDATE mag_articles SET genre = 'tax' WHERE genre = 'biz';
UPDATE mag_articles SET category = 'life' WHERE category IN ('money', 'health');
UPDATE mag_articles SET category = 'tax' WHERE category = 'biz';

-- 독자 고민: 이름·연락처는 받지 않는다. ip_hash = SHA-256(날짜 솔트 + IP) 앞 24자리(원 IP 저장 안 함)
CREATE TABLE IF NOT EXISTS mag_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,                -- KST 'YYYY-MM-DD HH:mm'
  industry TEXT,                   -- INDUSTRIES slug | etc
  genre TEXT,                      -- tax | law | marketing | policy | economy | life
  problem TEXT NOT NULL,           -- 20~1000자
  tried TEXT,                      -- 이미 해 본 것(선택)
  status TEXT DEFAULT 'new',       -- new | picked | answered | skip
  topic_id TEXT,                   -- 리서치 후보로 넘긴 경우 research_topics.id
  article_slug TEXT,               -- 답한 글
  ip_hash TEXT
);
CREATE INDEX IF NOT EXISTS idx_mq_status ON mag_questions(status, at);
CREATE INDEX IF NOT EXISTS idx_mq_ip ON mag_questions(ip_hash, at);
