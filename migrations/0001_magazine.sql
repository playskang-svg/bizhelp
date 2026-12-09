-- 비즈헬프 매거진: 이슈 조사(/research) + 자체 기사 발행(/mag/) + 이미지 저장
-- 적용: npx wrangler d1 execute bizhelp-biz --remote --file migrations/0001_magazine.sql

CREATE TABLE IF NOT EXISTS research_topics (
  id TEXT PRIMARY KEY,
  keywords TEXT NOT NULL,          -- JSON 배열
  title TEXT,                      -- 대표 신호 제목
  first_seen TEXT, last_seen TEXT, -- KST 'YYYY-MM-DD HH:mm'
  seen INTEGER DEFAULT 0,
  best_score REAL DEFAULT 0,
  status TEXT DEFAULT 'candidate', -- candidate | researching | drafted | published | skip
  article_slug TEXT,
  existing TEXT,                   -- JSON {kind,title,url} 보강 대상 기존 글
  signals TEXT                     -- JSON 최근 신호 [{title,source,via,link}]
);
CREATE INDEX IF NOT EXISTS idx_rt_status ON research_topics(status, last_seen);

CREATE TABLE IF NOT EXISTS research_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT, stat TEXT, total INTEGER, candidates INTEGER
);

CREATE TABLE IF NOT EXISTS research_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  topic_id TEXT NOT NULL,
  kind TEXT NOT NULL,              -- volume | brief | draft | memo
  body TEXT NOT NULL,              -- JSON
  at TEXT
);
CREATE INDEX IF NOT EXISTS idx_rn_topic ON research_notes(topic_id, kind);

CREATE TABLE IF NOT EXISTS mag_articles (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  dek TEXT,                        -- 한 줄 결론(답 먼저)
  category TEXT,                   -- tax | support | labor | startup | economy | life
  keywords TEXT,                   -- JSON 배열
  body_html TEXT NOT NULL,
  faq TEXT,                        -- JSON [{q,a}]
  sources TEXT,                    -- JSON [{name,url,checked}]
  hero_image TEXT, hero_alt TEXT, hero_credit TEXT,
  status TEXT DEFAULT 'draft',     -- draft | published
  topic_id TEXT,
  created_at TEXT, updated_at TEXT, published_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_ma_pub ON mag_articles(status, published_at);

CREATE TABLE IF NOT EXISTS mag_images (
  id TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  alt TEXT, credit TEXT,           -- credit: 'AI 생성' | '공공누리 1유형 ○○부' 등
  created_at TEXT
);
