import { buildPushPayload, type VapidKeys } from "@block65/webcrypto-web-push";
import { getVapid, validEndpoint, type Env } from "./subscription";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const CATCH_UP_MINUTES = 20;
const DEVICE_COOLDOWN = 20 * 60 * MINUTE;
const MAX_ATTEMPTS_PER_RUN = 2;
const MAX_ATTEMPTS_PER_DAY = 24;
const NIGHTLY_MINUTE = 20 * 60 + 45;
const NIGHTLY_ZONE = "Europe/Istanbul";
const MESSAGES = {
  generic: JSON.stringify({
    title: "Bugün Ne Yapsam?",
    body: "Bugünün etkinliğini seçmeye ne dersin?",
  }),
  nightly: JSON.stringify({
    kind: "nightly",
    title: "Gece hatırlatması",
    body: "Amenerrasûlü ve Mülk Suresi’ni okumayı unutma.",
  }),
};

export type ReminderKind = keyof typeof MESSAGES;

interface Reminder {
  token_hash: string;
  endpoint: string;
  endpoint_hash: string;
  p256dh: string;
  auth: string;
  reminder_minute: number | null;
  timezone: string | null;
  revision: string | null;
  nightly_revision: string | null;
  expires_at: number | null;
}

interface Schedule {
  kind: ReminderKind;
  minute: number;
  timezone: string;
  revision: string;
  device: Reminder;
}

const revisionColumn = { generic: "revision", nightly: "nightly_revision" } as const;

function localClock(formatter: Intl.DateTimeFormat, at: number) {
  const parts: Record<string, string> = {};
  for (const { type, value } of formatter.formatToParts(at)) parts[type] = value;
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    minute: 60 * Number(parts.hour) + Number(parts.minute),
  };
}

function dueLocalDay(schedule: Schedule, now: number, cache: Map<string, Intl.DateTimeFormat>) {
  let formatter = cache.get(schedule.timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: schedule.timezone,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
    cache.set(schedule.timezone, formatter);
  }
  const current = localClock(formatter, now);
  const delta = current.minute - schedule.minute;
  if (delta < 0) return null;
  if (delta <= CATCH_UP_MINUTES) return current.day;

  // A spring-forward gap can jump past the requested clock time in one tick.
  const earlier = localClock(formatter, now - CATCH_UP_MINUTES * MINUTE);
  return earlier.day === current.day && earlier.minute <= schedule.minute ? current.day : null;
}

async function claim(db: D1Database, { kind, revision, device }: Schedule, day: string, now: number) {
  // D1 serializes this statement: competing cron runs cannot both claim a
  // delivery, and a deletion or edit invalidates the selected revision.
  return db.prepare(`
    INSERT INTO delivery_attempts (token_hash, endpoint_hash, local_day, attempted_at, kind)
    SELECT ?1, ?2, ?3, ?4, ?5
    WHERE EXISTS (SELECT 1 FROM reminders WHERE token_hash = ?1 AND ${revisionColumn[kind]} = ?6)
      AND NOT EXISTS (
        SELECT 1 FROM delivery_attempts
        WHERE kind = ?5 AND (token_hash = ?1 OR endpoint_hash = ?2)
          AND (attempted_at >= ?7 OR local_day = ?3)
      )
      AND (SELECT COUNT(*) FROM delivery_attempts WHERE attempted_at > ?8) < ?9
    RETURNING id
  `).bind(device.token_hash, device.endpoint_hash, day, now, kind, revision,
    now - DEVICE_COOLDOWN, now - DAY, MAX_ATTEMPTS_PER_DAY).first<number>("id");
}

async function deliver(db: D1Database, { kind, revision, device }: Schedule, vapid: VapidKeys) {
  try {
    const payload = await buildPushPayload(
      { data: MESSAGES[kind], options: { ttl: 30 * 60 } },
      {
        endpoint: device.endpoint,
        expirationTime: device.expires_at,
        keys: { p256dh: device.p256dh, auth: device.auth },
      },
      vapid,
    );
    // Recheck after encryption, just before sending. Once a request has been
    // handed to the push provider, the Worker cannot recall it.
    const active = await db.prepare(`
      SELECT 1 AS active FROM reminders WHERE token_hash = ?1 AND ${revisionColumn[kind]} = ?2
    `).bind(device.token_hash, revision).first<number>("active");
    if (!active) return;

    const response = await fetch(device.endpoint, {
      ...payload, redirect: "manual", signal: AbortSignal.timeout(8000),
    });
    await response.body?.cancel().catch(() => undefined);
    if (response.status === 404 || response.status === 410) {
      // The endpoint is shared, so drop both schedules if its credentials
      // still match. Don't delete a subscription that rotated during the send.
      await db.prepare(`
        DELETE FROM reminders WHERE token_hash = ?1 AND endpoint = ?2 AND p256dh = ?3 AND auth = ?4
      `).bind(device.token_hash, device.endpoint, device.p256dh, device.auth).run();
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
    env.DB.prepare("SELECT * FROM reminders ORDER BY reminder_minute, token_hash"),
  ]);
  if (!vapid) return;

  const schedules: Schedule[] = [];
  // Give the fixed-time nightly reminder first use of each tick's budget.
  for (const device of candidates.results) {
    if (device.nightly_revision !== null) {
      schedules.push({ device, kind: "nightly", minute: NIGHTLY_MINUTE, timezone: NIGHTLY_ZONE,
        revision: device.nightly_revision });
    }
  }
  for (const device of candidates.results) {
    if (device.revision !== null && device.reminder_minute !== null && device.timezone !== null) {
      schedules.push({ device, kind: "generic", minute: device.reminder_minute, timezone: device.timezone,
        revision: device.revision });
    }
  }

  const formatters = new Map<string, Intl.DateTimeFormat>();
  let attempts = 0;
  for (const schedule of schedules) {
    if (attempts >= MAX_ATTEMPTS_PER_RUN) break;
    const day = dueLocalDay(schedule, now, formatters);
    if (!day || !validEndpoint(schedule.device.endpoint)) continue;
    // Record the attempt before sending. An ambiguous timeout or overlapping
    // cron must not generate a duplicate notification.
    if (await claim(env.DB, schedule, day, now) !== null) {
      attempts++;
      await deliver(env.DB, schedule, vapid);
    }
  }
}
