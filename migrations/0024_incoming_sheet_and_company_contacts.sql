-- Host department on incoming interns (Karunya division tag for the sheet).
ALTER TABLE inbound_candidates ADD COLUMN host_division TEXT NOT NULL DEFAULT '';

-- Corporate & CMA: companies contacted.
CREATE TABLE company_contacts (
  id TEXT PRIMARY KEY,
  company TEXT NOT NULL,
  contact_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'mail_sent' CHECK (status IN (
    'mail_sent',
    'awaiting_callback',
    'followed_up',
    'meeting_set',
    'interested',
    'declined',
    'no_response'
  )),
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX company_contacts_status ON company_contacts (status);
CREATE INDEX company_contacts_company ON company_contacts (company);
