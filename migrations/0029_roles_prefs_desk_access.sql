-- coordinator / probationer / super_ro + desk_access; preference drive for HR publish.

CREATE TABLE members_new (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  register_number TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN (
    'member', 'admin', 'outgoing', 'hr', 'cma', 'incoming', 'faculty',
    'president', 'pr', 'finance', 'itda', 'super',
    'coordinator', 'probationer', 'super_ro'
  )),
  division TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  graduation_year TEXT NOT NULL DEFAULT '',
  elevate_epoch INTEGER NOT NULL DEFAULT 0,
  desk_access TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
INSERT INTO members_new (email, name, register_number, role, division, phone, graduation_year, elevate_epoch, desk_access, created_at)
  SELECT email, name, register_number, role, division,
         COALESCE(phone, ''), COALESCE(graduation_year, ''), COALESCE(elevate_epoch, 0), '', created_at
  FROM members;
DROP TABLE members;
ALTER TABLE members_new RENAME TO members;

CREATE TABLE IF NOT EXISTS preference_drive (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  introduction TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
