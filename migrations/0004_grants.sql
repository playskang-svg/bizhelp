-- 정부 지원사업 공고 모음(/support/grants/): 기업마당·K-Startup·보조금24 공식 API에서 자동 수집
-- 적용: npx wrangler d1 execute bizhelp-biz --remote --file migrations/0004_grants.sql
-- (워커 수집기도 처음 실행할 때 같은 표를 만든다)

CREATE TABLE IF NOT EXISTS grants (
  id TEXT PRIMARY KEY,             -- 출처 접두어 + 원본 ID (bz-PBLN_..., ks-123456, gv-000000000)
  source TEXT NOT NULL,            -- bizinfo | kstartup | gov24
  title TEXT NOT NULL,
  org TEXT,                        -- 소관기관
  exec_org TEXT,                   -- 수행·접수기관
  field TEXT,                      -- 분야(금융·기술·인력·수출·내수·창업·경영·기타·생활)
  region TEXT,                     -- 지역(전국·서울·…)
  target TEXT,                     -- 지원 대상
  summary TEXT,                    -- 사업 개요·지원 내용(텍스트)
  how_to TEXT,                     -- 신청 방법·서류
  contact TEXT,                    -- 문의처
  period_text TEXT,                -- 원문 신청기간 표기
  start_date TEXT,                 -- YYYY-MM-DD (없으면 NULL)
  end_date TEXT,                   -- YYYY-MM-DD (상시·예산 소진 시 NULL)
  apply_url TEXT,                  -- 온라인 신청 주소
  source_url TEXT,                 -- 원문 공고 주소
  tags TEXT,                       -- JSON 배열
  hash TEXT,                       -- 내용 바뀜 감지
  first_seen TEXT,                 -- KST 'YYYY-MM-DD HH:mm'
  updated_at TEXT,
  posted_at TEXT                   -- 원문 등록일
);
CREATE INDEX IF NOT EXISTS idx_grants_end ON grants(end_date);
CREATE INDEX IF NOT EXISTS idx_grants_seen ON grants(first_seen);
CREATE INDEX IF NOT EXISTS idx_grants_src ON grants(source, field);

CREATE TABLE IF NOT EXISTS grants_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT, source TEXT, fetched INTEGER, written INTEGER, note TEXT
);
