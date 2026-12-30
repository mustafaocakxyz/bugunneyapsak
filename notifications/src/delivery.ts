import { buildPushPayload, type VapidKeys } from "@block65/webcrypto-web-push";
import { getVapid, validEndpoint, type Env } from "./subscription";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const CATCH_UP_MINUTES = 20;
const DEVICE_COOLDOWN = 20 * 60 * MINUTE;
const MAX_ATTEMPTS_PER_RUN = 2;
const MAX_ATTEMPTS_PER_DAY = 24;
const MESSAGE = JSON.stringify({
  title: "Bugün Ne Yapsam?",
  body: "Bugünün etkinliğini seçmeye ne dersin?",
});

interface Reminder {
  token_hash: string;
  endpoint: string;
  endpoint_hash: string;
  p256dh: string;
  auth: string;
  reminder_minute: number;
  timezone: string;
  revision: string;
  expires_at: number | null;
}

function localClock(formatter: Intl.DateTimeFormat, at: number) {
  const parts: Record<string, string> = {};
  for (const { type, value } of formatter.formatToParts(at)) parts[type] = value;
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    minute: 60 * Number(parts.hour) + Number(parts.minute),
  };
}

function dueLocalDay(reminder: Reminder, now: number, cache: Map<string, Intl.DateTimeFormat>) {
  let formatter = cache.get(reminder.timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: reminder.timezone,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
    cache.set(reminder.timezone, formatter);
  }
  const current = localClock(formatter, now);
  const delta = current.minute - reminder.reminder_minute;
  if (delta < 0) return null;
  if (delta <= CATCH_UP_MINUTES) return current.day;

  // A spring-forward gap can jump past the requested clock time in one tick.
  const earlier = localClock(formatter, now - CATCH_UP_MINUTES * MINUTE);
  return earlier.day === current.day && earlier.minute <= reminder.reminder_minute ? current.day : null;
}

async function claim(db: D1Database, reminder: Reminder, day: string, now: number) {
  // D1 serializes this statement: competing cron runs cannot both claim a
  // delivery, and a deletion or edit invalidates the selected revision.
  return db.prepare(`
    INSERT INTO delivery_attempts (token_hash, endpoint_hash, local_day, attempted_at)
    SELECT ?1, ?2, ?3, ?4
    WHERE EXISTS (SELECT 1 FROM reminders WHERE token_hash = ?1 AND revision = ?5)
      AND NOT EXISTS (
        SELECT 1 FROM delivery_attempts
        WHERE (token_hash = ?1 OR endpoint_hash = ?2)
          AND (attempted_at >= ?6 OR local_day = ?3)
      )
      AND (SELECT COUNT(*) FROM delivery_attempts WHERE attempted_at > ?7) < ?8
    RETURNING id
  `).bind(reminder.token_hash, reminder.endpoint_hash, day, now, reminder.revision,
    now - DEVICE_COOLDOWN, now - DAY, MAX_ATTEMPTS_PER_DAY).first<number>("id");
}

async function deliver(db: D1Database, reminder: Reminder, vapid: VapidKeys) {
  try {
    const payload = await buildPushPayload(
      { data: MESSAGE, options: { ttl: 30 * 60 } },
      {
        endpoint: reminder.endpoint,
        expirationTime: reminder.expires_at,
        keys: { p256dh: reminder.p256dh, auth: reminder.auth },
      },
      vapid,
    );
    // Recheck after encryption, just before sending. Once a request has been
    // handed to the push provider, the Worker cannot recall it.
    const active = await db.prepare(`
      SELECT 1 AS active FROM reminders WHERE token_hash = ?1 AND revision = ?2
    `).bind(reminder.token_hash, reminder.revision).first<number>("active");
    if (!active) return;

    const response = await fetch(reminder.endpoint, {
      ...payload, redirect: "manual", signal: AbortSignal.timeout(8000),
    });
    await response.body?.cancel().catch(() => undefined);
    if (response.status === 404 || response.status === 410) {
      await db.prepare("DELETE FROM reminders WHERE token_hash = ?1 AND revision = ?2")
        .bind(reminder.token_hash, reminder.revision).run();
    } else if (!response.ok) {
      console.warn("Push provider rejected daily reminder", response.status);
    }
  } catch {
    // Provider errors can contain the endpoint and auth data; never log them.
    console.warn("Daily reminder could not be sent");
  }
}

export async function runReminders(env: Env, now: number) {
  const vapid = getVapid(env);
  // Always clean up expired subscription data, even if sending is disabled.
  const [, , candidates] = await env.DB.batch<Reminder>([
    env.DB.prepare("DELETE FROM reminders WHERE expires_at <= ?1").bind(now),
    env.DB.prepare("DELETE FROM delivery_attempts WHERE attempted_at <= ?1").bind(now - 2 * DAY),
    env.DB.prepare(`
      SELECT r.* FROM reminders AS r
      WHERE NOT EXISTS (
        SELECT 1 FROM delivery_attempts AS d
        WHERE (d.token_hash = r.token_hash OR d.endpoint_hash = r.endpoint_hash)
          AND d.attempted_at >= ?1
      )
      ORDER BY reminder_minute, token_hash
    `).bind(now - DEVICE_COOLDOWN),
  ]);
  if (!vapid) return;

  const formatters = new Map<string, Intl.DateTimeFormat>();
  let attempts = 0;
  for (const reminder of candidates.results) {
    if (attempts >= MAX_ATTEMPTS_PER_RUN) break;
    const day = dueLocalDay(reminder, now, formatters);
    if (!day || !validEndpoint(reminder.endpoint)) continue;
    // Record the attempt before sending. An ambiguous timeout or overlapping
    // cron must not generate a duplicate notification.
    if (await claim(env.DB, reminder, day, now) !== null) {
      attempts++;
      await deliver(env.DB, reminder, vapid);
    }
  }
}
