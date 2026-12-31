import { runReminders, type ReminderKind } from "./delivery";
import {
  getVapid, hash, hashToken, isObject, parseMinute, parseSubscription, parseTimezone, type Env,
} from "./subscription";

const MAX_DEVICES = 12;
const MAX_BODY_BYTES = 4096;

class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function readJson(request: Request) {
  const mediaType = request.headers.get("Content-Type")?.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json") throw new RequestError(415, "Expected application/json.");
  if (Number(request.headers.get("Content-Length")) > MAX_BODY_BYTES) {
    throw new RequestError(413, "Request body is too large.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, "A JSON object is required.");
  const bytes = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.byteLength > MAX_BODY_BYTES) {
      void reader.cancel().catch(() => undefined);
      throw new RequestError(413, "Request body is too large.");
    }
    bytes.set(value, length);
    length += value.byteLength;
  }
  try {
    const body: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length)));
    if (isObject(body)) return body;
  } catch {
    // Both malformed JSON and valid non-object JSON get the same response.
  }
  throw new RequestError(400, "A JSON object is required.");
}

async function mutate(request: Request, env: Env, kind: ReminderKind) {
  const body = await readJson(request);
  const tokenHash = await hashToken(body.token);
  if (!tokenHash) throw new RequestError(400, "A browser-generated UUIDv4 token is required.");

  if (request.method === "DELETE") {
    // Both statements run in one transaction. Keep the shared subscription
    // only if the other schedule is still enabled.
    await env.DB.batch((kind === "generic" ? [
      "DELETE FROM reminders WHERE token_hash = ?1 AND nightly_revision IS NULL",
      "UPDATE reminders SET revision = NULL, reminder_minute = NULL, timezone = NULL WHERE token_hash = ?1",
    ] : [
      "DELETE FROM reminders WHERE token_hash = ?1 AND revision IS NULL",
      "UPDATE reminders SET nightly_revision = NULL WHERE token_hash = ?1",
    ]).map(sql => env.DB.prepare(sql).bind(tokenHash)));
    return;
  }
  if (!getVapid(env)) throw new RequestError(503, "Notifications are not configured.");

  let minute: number | null = null;
  let timezone: string | null = null;
  if (kind === "generic") {
    minute = parseMinute(body.time);
    if (minute === null) throw new RequestError(400, "Time must be HH:MM.");
    timezone = parseTimezone(body.timezone);
    if (!timezone) throw new RequestError(400, "An IANA time zone is required.");
  }
  const now = Date.now();
  const subscription = await parseSubscription(body.subscription, now);
  if (!subscription) throw new RequestError(400, "An unexpired, supported browser push subscription is required.");

  // Enforce endpoint ownership and capacity within the same atomic statement
  // as the insert/update, so concurrent registrations cannot overbook storage.
  // Only bump the other schedule's revision if the push credentials changed.
  const credentialsChanged = `reminders.endpoint <> excluded.endpoint
    OR reminders.p256dh <> excluded.p256dh OR reminders.auth <> excluded.auth
    OR reminders.expires_at IS NOT excluded.expires_at`;
  const saved = await env.DB.prepare(`
    INSERT INTO reminders
      (token_hash, endpoint, endpoint_hash, p256dh, auth, expires_at,
       reminder_minute, timezone, revision, nightly_revision)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8,
      CASE WHEN ?9 = 'generic' THEN ?10 END, CASE WHEN ?9 = 'nightly' THEN ?10 END
    WHERE NOT EXISTS (SELECT 1 FROM reminders WHERE endpoint = ?2 AND token_hash <> ?1)
      AND (
        EXISTS (SELECT 1 FROM reminders WHERE token_hash = ?1)
        OR (SELECT COUNT(*) FROM reminders) < ?11
      )
    ON CONFLICT(token_hash) DO UPDATE SET
      endpoint = excluded.endpoint, endpoint_hash = excluded.endpoint_hash,
      p256dh = excluded.p256dh, auth = excluded.auth, expires_at = excluded.expires_at,
      reminder_minute = COALESCE(excluded.reminder_minute, reminders.reminder_minute),
      timezone = COALESCE(excluded.timezone, reminders.timezone),
      revision = COALESCE(excluded.revision, CASE
        WHEN reminders.revision IS NOT NULL AND (${credentialsChanged}) THEN ?10
        ELSE reminders.revision END),
      nightly_revision = COALESCE(excluded.nightly_revision, CASE
        WHEN reminders.nightly_revision IS NOT NULL AND (${credentialsChanged}) THEN ?10
        ELSE reminders.nightly_revision END)
    RETURNING 1 AS saved
  `).bind(tokenHash, subscription.endpoint, await hash(subscription.endpoint), subscription.keys.p256dh,
    subscription.keys.auth, subscription.expirationTime, minute, timezone, kind, crypto.randomUUID(), MAX_DEVICES)
    .first<number>("saved");
  if (saved) return;

  const taken = await env.DB.prepare("SELECT 1 AS taken FROM reminders WHERE endpoint = ?1")
    .bind(subscription.endpoint).first<number>("taken");
  if (taken) throw new RequestError(409, "This push subscription belongs to a different device token.");
  throw new RequestError(503, "Reminder capacity is full.");
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const allowed = !!env.ALLOWED_ORIGIN && origin === env.ALLOWED_ORIGIN;
    const path = new URL(request.url).pathname;
    const headers = new Headers({ "Cache-Control": "no-store", Vary: "Origin" });
    if (allowed) headers.set("Access-Control-Allow-Origin", env.ALLOWED_ORIGIN);
    const respond = (status: number, body?: { error: string } | { publicKey: string }) =>
      body ? Response.json(body, { status, headers }) : new Response(null, { status, headers });
    const error = (status: number, text: string) => respond(status, { error: text });

    if (origin !== null && !allowed) return error(403, "Origin not allowed.");
    if (path === "/config") {
      if (request.method !== "GET") {
        headers.set("Allow", "GET");
        return error(405, "Method not allowed.");
      }
      const vapid = getVapid(env);
      return vapid ? respond(200, { publicKey: vapid.publicKey }) : error(503, "Notifications are not configured.");
    }
    const kind = path === "/reminder" ? "generic" : path === "/nightly-reminder" ? "nightly" : null;
    if (!kind) return error(404, "Not found.");
    if (!allowed) return error(403, "Origin not allowed.");

    if (request.method === "OPTIONS") {
      const method = request.headers.get("Access-Control-Request-Method");
      if (method !== "PUT" && method !== "DELETE") return error(405, "Method not allowed.");
      headers.set("Access-Control-Allow-Methods", "PUT, DELETE");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      return respond(204);
    }
    if (request.method !== "PUT" && request.method !== "DELETE") {
      headers.set("Allow", "PUT, DELETE, OPTIONS");
      return error(405, "Method not allowed.");
    }

    try {
      // Separate buckets leave opt-outs available during registration bursts.
      if (!(await env.MUTATION_LIMIT.limit({ key: request.method })).success) {
        headers.set("Retry-After", "60");
        return error(429, "Too many reminder requests. Try again shortly.");
      }
      await mutate(request, env, kind);
      return respond(204);
    } catch (issue) {
      if (issue instanceof RequestError) return error(issue.status, issue.message);
      console.error("Could not save or remove reminder");
      return error(503, "Could not update the reminder. Try again shortly.");
    }
  },

  scheduled(_controller, env, ctx) {
    // Use the time the invocation actually starts, so overdue jobs cannot
    // replay yesterday's clock time after an outage.
    ctx.waitUntil(runReminders(env, Date.now()));
  },
} satisfies ExportedHandler<Env>;
