-- Printed money / logistics lines from the IAESTE internship offer form (free text, keep currency as shown).
ALTER TABLE offers ADD COLUMN stipend TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN cost_of_living TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN accommodation TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN working_hours TEXT NOT NULL DEFAULT '';
