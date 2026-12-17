-- Invalidate ITDA Super unlock cookies when a member's role changes.
ALTER TABLE members ADD COLUMN elevate_epoch INTEGER NOT NULL DEFAULT 0;
