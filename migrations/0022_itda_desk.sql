-- ITDA portfolio role + per-offer interactive template checklist (ADMIN SOP / ITDA).

CREATE TABLE members_new (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  register_number TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN (
    'member', 'admin', 'outgoing', 'hr', 'cma', 'incoming', 'faculty',
    'president', 'pr', 'finance', 'itda', 'super'
  )),
  division TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
INSERT INTO members_new (email, name, register_number, role, division, created_at)
  SELECT email, name, register_number, role, division, created_at FROM members;
DROP TABLE members;
ALTER TABLE members_new RENAME TO members;

ALTER TABLE offers ADD COLUMN itda_template_status TEXT NOT NULL DEFAULT 'pending';
