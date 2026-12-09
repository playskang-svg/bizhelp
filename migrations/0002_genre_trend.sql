-- 비즈헬프 매거진 2단계: 장르(돈·건강·정책·라이프·사장님) + 장르별 '오늘의 트렌드'
-- 적용: npx wrangler d1 execute bizhelp-biz --remote --file migrations/0002_genre_trend.sql  (0001 다음)

ALTER TABLE research_topics ADD COLUMN genre TEXT;          -- money | health | policy | life | biz
CREATE INDEX IF NOT EXISTS idx_rt_genre ON research_topics(genre, last_seen);
ALTER TABLE mag_articles ADD COLUMN genre TEXT;

-- 하루 한 줄 = 장르·키워드 하나. 데이터랩은 하루 늦게 집계되므로 day 는 '어제' KST.
CREATE TABLE IF NOT EXISTS trend_daily (
  day TEXT NOT NULL,               -- YYYY-MM-DD
  genre TEXT NOT NULL,
  keyword TEXT NOT NULL,           -- '쇼핑:식품' 처럼 쇼핑인사이트 분야도 들어감
  ratio REAL,                      -- 데이터랩 상대값(0~100) 마지막 날
  change_day REAL,                 -- 전일 대비 %
  change_week REAL,                -- 최근 7일 평균 vs 그 전 7일 평균 %
  rise_days INTEGER DEFAULT 0,     -- 연속 상승일
  volume INTEGER,                  -- 월간 검색량(검색광고 PC+모바일)
  price_min INTEGER, price_med INTEGER,  -- 쇼핑 검색 가격대(라이프)
  note TEXT,                       -- 한 줄 메모
  detail_candidate INTEGER DEFAULT 0,    -- 3일 연속 상승 + 검색량 기준 + 기존 글과 비중복
  source TEXT,                     -- JSON ['datalab','searchad','shop','shopping-insight']
  series TEXT,                     -- JSON 최근 15일 ratio
  at TEXT,                         -- 계산 시각 KST
  PRIMARY KEY (day, genre, keyword)
);
CREATE INDEX IF NOT EXISTS idx_td_genre ON trend_daily(genre, day);
