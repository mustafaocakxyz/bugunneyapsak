CREATE TABLE reminders_with_nightly (
    token_hash TEXT PRIMARY KEY NOT NULL,
    endpoint TEXT NOT NULL UNIQUE,
    endpoint_hash TEXT NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    expires_at INTEGER,
    reminder_minute INTEGER CHECK (reminder_minute BETWEEN 0 AND 1439),
    timezone TEXT,
    revision TEXT,
    nightly_revision TEXT,
    CHECK ((revision IS NULL) = (reminder_minute IS NULL)),
    CHECK ((revision IS NULL) = (timezone IS NULL)),
    CHECK (revision IS NOT NULL OR nightly_revision IS NOT NULL)
) STRICT;

-- Existing devices keep only the generic reminder they explicitly enabled.
INSERT INTO reminders_with_nightly
    (token_hash, endpoint, endpoint_hash, p256dh, auth, expires_at, reminder_minute, timezone, revision)
SELECT token_hash, endpoint, endpoint_hash, p256dh, auth, expires_at, reminder_minute, timezone, revision
FROM reminders;

DROP TABLE reminders;
ALTER TABLE reminders_with_nightly RENAME TO reminders;

-- Pre-upgrade attempts still deduplicate the generic reminder.
ALTER TABLE delivery_attempts ADD COLUMN kind TEXT NOT NULL DEFAULT 'generic'
    CHECK (kind IN ('generic', 'nightly'));
