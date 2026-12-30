CREATE TABLE reminders (
    token_hash TEXT PRIMARY KEY NOT NULL,
    endpoint TEXT NOT NULL UNIQUE,
    endpoint_hash TEXT NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    expires_at INTEGER,
    reminder_minute INTEGER NOT NULL CHECK (reminder_minute BETWEEN 0 AND 1439),
    timezone TEXT NOT NULL,
    revision TEXT NOT NULL
) STRICT;

-- This contains no usable token or push subscription. Keeping the last two
-- days of attempt hashes prevents opt-out/re-registration from bypassing dedupe.
CREATE TABLE delivery_attempts (
    id INTEGER PRIMARY KEY,
    token_hash TEXT NOT NULL,
    endpoint_hash TEXT NOT NULL,
    local_day TEXT NOT NULL,
    attempted_at INTEGER NOT NULL
) STRICT;
