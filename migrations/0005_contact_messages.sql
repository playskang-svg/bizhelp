-- 문의폼(bizhelp.kr·tipspedia.kr 공용): POST /api/contact → contact_messages
-- 적용: npx wrangler d1 execute bizhelp-biz --remote --file migrations/0005_contact_messages.sql
-- (핸들러도 같은 스키마로 CREATE TABLE IF NOT EXISTS 를 실행하므로 적용 전에도 폼은 동작한다)
-- ip_hash = SHA-256(날짜 솔트 + IP) 앞 24자리(원 IP 저장 안 함)

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,                -- KST 'YYYY-MM-DD HH:mm'
  site TEXT NOT NULL,              -- bizhelp | tipspedia
  category TEXT NOT NULL,          -- correction | topic | partnership | etc
  name TEXT,                       -- 선택
  email TEXT NOT NULL,             -- 답변용
  message TEXT NOT NULL,           -- 10~2000자
  page_url TEXT,                   -- 관련 글 주소(선택)
  status TEXT DEFAULT 'new',       -- new | done
  ip_hash TEXT
);
CREATE INDEX IF NOT EXISTS idx_cm_status ON contact_messages(status, at);
CREATE INDEX IF NOT EXISTS idx_cm_ip ON contact_messages(ip_hash, at);
