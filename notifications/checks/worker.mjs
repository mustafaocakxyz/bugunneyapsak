import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createHash, hkdfSync, randomBytes, randomUUID, webcrypto } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { Miniflare, Response } from "miniflare";

const origin = "https://mustafaocakxyz.github.io";
const cron = "* * * * *";
const address = (id) => `https://fcm.googleapis.com/fcm/send/device:${id}`;
const now = new Date("2030-01-15T06:30:00Z");
const nextDay = new Date("2030-01-16T06:30:00Z");
const subsequentDay = new Date("2030-01-17T06:30:00Z");
const nightly = new Date("2030-01-15T17:45:00Z");
const nextNight = new Date("2030-01-16T17:45:00Z");
const nightPayload = {
  kind: "nightly",
  title: "Gece hatırlatması",
  body: "Amenerrasûlü ve Mülk Suresi’ni okumayı unutma.",
};
const genericPayload = { title: "Bugün Ne Yapsam?", body: "Bugünün etkinliğini seçmeye ne dersin?" };
let mf, db, worker, workerScript, vapid, recipientKey, migrations;
let outbound = [];
let provider = () => new Response(null, { status: 201 });

async function keys(algorithm, usages) {
  const pair = await webcrypto.subtle.generateKey({ name: algorithm, namedCurve: "P-256" }, true, usages);
  return {
    publicKey: Buffer.from(await webcrypto.subtle.exportKey("raw", pair.publicKey)).toString("base64url"),
    privateKey: (await webcrypto.subtle.exportKey("jwk", pair.privateKey)).d,
  };
}

function device(endpoint, time = "09:30", timezone = "Europe/Istanbul") {
  return {
    token: randomUUID(), time, timezone,
    subscription: {
      endpoint, expirationTime: null,
      keys: { p256dh: recipientKey.publicKey, auth: randomBytes(16).toString("base64url") },
    },
  };
}

function decodePush(body, device) {
  // Decode the single RFC 8291 record as the recipient, using test-only keys.
  const serverKey = body.subarray(21, 21 + body[20]);
  const encrypted = body.subarray(21 + body[20]);
  const peer = createECDH("prime256v1");
  peer.setPrivateKey(Buffer.from(recipientKey.privateKey, "base64url"));
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), peer.getPublicKey(), serverKey]);
  const ikm = hkdfSync("sha256", peer.computeSecret(serverKey),
    Buffer.from(device.subscription.keys.auth, "base64url"), info, 32);
  const salt = body.subarray(0, 16);
  const key = Buffer.from(hkdfSync("sha256", ikm, salt, "Content-Encoding: aes128gcm\0", 16));
  const iv = Buffer.from(hkdfSync("sha256", ikm, salt, "Content-Encoding: nonce\0", 12));
  const decipher = createDecipheriv("aes-128-gcm", key, iv);
  decipher.setAuthTag(encrypted.subarray(-16));
  const decoded = Buffer.concat([decipher.update(encrypted.subarray(0, -16)), decipher.final()]);
  const end = decoded.findLastIndex(byte => byte !== 0);
  assert.equal(decoded[end], 2);
  return JSON.parse(decoded.subarray(0, end).toString("utf8"));
}

async function fixture({ secrets = vapid, rate = 1000, seedLegacy } = {}) {
  const instance = new Miniflare({
    cf: false,
    telemetry: { enabled: false },
    workers: [{
      config: {
        name: "reminders",
        compatibilityDate: "2026-12-17",
        manifest: {
          mainModule: "test.js", modules: { "test.js": { type: "esm", contents: workerScript } },
        },
        env: {
          ...Object.fromEntries(Object.entries({ ALLOWED_ORIGIN: origin, VAPID_SUBJECT: origin, ...secrets })
            .map(([name, value]) => [name, { type: "json", value }])),
          DB: { type: "d1", id: "00000000-0000-0000-0000-000000000000" },
          MUTATION_LIMIT: { type: "rate-limit", namespace: "1", simple: { limit: rate, period: 60 } },
        },
      },
      dev: {
        outboundService: {
          type: "fetcher",
          async handler(request) {
            outbound.push({
              url: request.url, method: request.method, headers: request.headers,
              body: Buffer.from(await request.arrayBuffer()),
            });
            return provider(request);
          },
        },
      },
    }],
  });
  const database = await instance.getD1Database("DB");
  for (const [i, migration] of migrations.entries()) {
    await database.batch(migration.split(";").filter((sql) => sql.trim()).map((sql) => database.prepare(sql)));
    if (i === 0) await seedLegacy?.(database);
  }
  return { instance, database };
}

async function request(path, method = "GET", data, { requestOrigin = origin, instance = mf, contentType } = {}) {
  const headers = {};
  if (requestOrigin !== null) headers.Origin = requestOrigin;
  if (data !== undefined) headers["Content-Type"] = contentType ?? "application/json";
  const body = typeof data === "string" || data === undefined ? data : JSON.stringify(data);
  return instance.dispatchFetch(`https://worker.test${path}`, { method, headers, body });
}

async function save(value, options, path = "/reminder") {
  const res = await request(path, "PUT", value, options);
  assert.equal(res.status, 204, await res.text());
}

async function remove(value, options, path = "/reminder") {
  const res = await request(path, "DELETE", { token: value.token }, options);
  assert.equal(res.status, 204, await res.text());
}

const nightlyPath = "/nightly-reminder";
const saveNight = ({ token, subscription }, options) => save({ token, subscription }, options, nightlyPath);
const removeNight = (record, options) => remove(record, options, nightlyPath);

async function tick(at = now, cronExpression = "test-clock") {
  const result = await worker.scheduled({ scheduledTime: at, cron: cronExpression });
  assert.equal(result.outcome, "ok");
}

before(async () => {
  const compiled = await build({
    stdin: {
      contents: `
        import worker from './src/index.ts';
        export default {
          fetch: worker.fetch,
          scheduled(controller, env, ctx) {
            if (controller.cron !== 'test-clock') return worker.scheduled(controller, env, ctx);
            const realNow = Date.now;
            Date.now = () => controller.scheduledTime;
            try { return worker.scheduled(controller, env, ctx); }
            finally { Date.now = realNow; }
          }
        };
      `,
      resolveDir: fileURLToPath(new URL("../", import.meta.url)),
    },
    bundle: true, write: false, format: "esm", target: "es2022",
  });
  workerScript = compiled.outputFiles[0].text;
  migrations = await Promise.all(["0001_reminders.sql", "0002_nightly_reminder.sql"].map(name =>
    readFile(new URL(`../migrations/${name}`, import.meta.url), "utf8")));
  const generated = await keys("ECDSA", ["sign", "verify"]);
  vapid = { VAPID_PUBLIC_KEY: generated.publicKey, VAPID_PRIVATE_KEY: generated.privateKey };
  recipientKey = await keys("ECDH", ["deriveBits"]);
  ({ instance: mf, database: db } = await fixture());
  worker = await mf.getWorker();
});

after(async () => {
  await mf?.dispose();
});

beforeEach(async () => {
  outbound = [];
  provider = () => new Response(null, { status: 201 });
  await db.batch([db.prepare("DELETE FROM reminders"), db.prepare("DELETE FROM delivery_attempts")]);
});

test("CORS is exact and config returns only the public key", async () => {
  const config = await request("/config");
  assert.equal(config.status, 200);
  assert.equal(config.headers.get("access-control-allow-origin"), origin);
  assert.equal(config.headers.get("cache-control"), "no-store");
  assert.deepEqual(await config.json(), { publicKey: vapid.VAPID_PUBLIC_KEY });
  assert.equal((await request("/config", "GET", undefined, { requestOrigin: null })).status, 200);

  const denied = await request("/config", "GET", undefined, { requestOrigin: `${origin}.attacker.test` });
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get("access-control-allow-origin"), null);
  assert.equal((await request("/reminder", "PUT", device(address("denied")), { requestOrigin: null })).status, 403);
  assert.equal((await request("/reminder", "POST", {})).status, 405);
  assert.equal((await request("/missing")).status, 404);
  for (const path of ["/reminder", nightlyPath]) {
    for (const method of ["PUT", "DELETE"]) {
      const res = await mf.dispatchFetch(`https://worker.test${path}`, {
        method: "OPTIONS",
        headers: { Origin: origin, "Access-Control-Request-Method": method, "Access-Control-Request-Headers": "content-type" },
      });
      assert.equal(res.status, 204);
      assert.equal(res.headers.get("access-control-allow-origin"), origin);
      assert.equal(res.headers.get("access-control-allow-methods"), "PUT, DELETE");
      assert.equal(res.headers.get("access-control-allow-headers"), "Content-Type");
    }
  }
});

test("unconfigured registration fails closed, opt-out works, and mutation traffic is throttled", async () => {
  const { instance } = await fixture({ secrets: { VAPID_PUBLIC_KEY: vapid.VAPID_PUBLIC_KEY }, rate: 1 });
  try {
    const config = await request("/config", "GET", undefined, { instance });
    assert.equal(config.status, 503);
    assert.deepEqual(await config.json(), { error: "Notifications are not configured." });
    const record = device(address("unconfigured"));
    assert.equal((await request("/reminder", "PUT", record, { instance })).status, 503);
    const throttled = await request("/reminder", "PUT", record, { instance });
    assert.equal(throttled.status, 429);
    assert.equal(throttled.headers.get("retry-after"), "60");
    await removeNight(record, { instance });
  } finally {
    await instance.dispose();
  }
});

test("rejects malformed or oversized bodies, invalid schedules, expired subscriptions, and relays", async () => {
  const record = device(address("validation"));
  const send = (body, options) => request("/reminder", "PUT", body, options);
  assert.equal((await send(record, { contentType: "text/plain" })).status, 415);
  assert.equal((await send("{broken")).status, 400);
  assert.equal((await send("[]")).status, 400);
  assert.equal((await send(" ".repeat(4097))).status, 413);
  const streaming = await mf.dispatchFetch("https://worker.test/reminder", {
    method: "PUT", headers: { Origin: origin, "Content-Type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(3000));
        controller.enqueue(new Uint8Array(3000));
        controller.close();
      },
    }),
    duplex: "half",
  });
  assert.equal(streaming.status, 413);
  for (const patch of [
    { token: "not-a-token" }, { time: "8:15" }, { time: "24:00" }, { time: "12:60" },
    { timezone: "+03:00" }, { timezone: "Europe/Unknown" },
    { subscription: { ...record.subscription, expirationTime: Date.now() - 10_000 } },
    { subscription: { ...record.subscription, keys: { ...record.subscription.keys, auth: "invalid" } } },
    { subscription: { ...record.subscription, keys: { ...record.subscription.keys,
      p256dh: Buffer.concat([Buffer.of(4), Buffer.alloc(64)]).toString("base64url") } } },
  ]) assert.equal((await send({ ...record, ...patch })).status, 400);

  for (const endpoint of [
    "https://web.push.apple.com.attacker.test/token", "https://evilpush.apple.com/token",
    "https://push.apple.com/token", "https://fcm.googleapis.com.attacker.test/fcm/send/token",
    "https://fcm.googleapis.com@attacker.test/fcm/send/token",
    "https://user@fcm.googleapis.com/fcm/send/token", "https://fcm.googleapis.com:444/fcm/send/token",
    "http://fcm.googleapis.com/fcm/send/token", "https://fcm.googleapis.com/v1/projects/project/messages:send",
    "https://web.push.apple.com/token?redirect=localhost", "https://web.push.apple.com/token#fragment",
    "https://web.push.apple.com/one/two", "https://127.0.0.1/push",
  ]) {
    assert.equal((await send(device(endpoint))).status, 400, endpoint);
  }
  assert.equal(await db.prepare("SELECT COUNT(*) AS count FROM reminders").first("count"), 0);
  assert.equal(outbound.length, 0);
});

test("a token owns changes and deletion; registration is capped atomically", async () => {
  const record = device(address("owner"));
  await save(record);
  assert.equal((await request("/reminder", "PUT", { ...record, token: randomUUID() })).status, 409);
  await remove({ token: randomUUID() });
  await save({ ...record, time: "10:45" });
  const row = await db.prepare("SELECT token_hash, reminder_minute FROM reminders").first();
  assert.notEqual(row.token_hash, record.token);
  assert.equal(row.reminder_minute, 645);
  const statuses = await Promise.all(Array.from({ length: 14 }, (_, i) =>
    request("/reminder", "PUT", device(address(`slot${i}`))).then((res) => res.status)));
  assert.equal(statuses.filter((status) => status === 204).length, 11);
  assert.equal(statuses.filter((status) => status === 503).length, 3);
  await save({ ...record, time: "11:00" }); // Editing still works at capacity.
  await remove(record);
  await remove(record); // Idempotent opt-out.
  await save({ ...record, token: randomUUID() });
});

test("sends encrypted Web Push at each device's local time and claims once with overlapping cron runs", async () => {
  const apple = device("https://web.push.apple.com/safari_token");
  const chrome = device(address("chrome"), "12:30", "Asia/Kathmandu");
  const firefox = device("https://updates.push.services.mozilla.com/wpush/v2/subscriber", "06:30", "UTC");
  await save({ ...apple, title: "Ignored", body: "Ignored" });
  await save(chrome);
  await save(firefox);

  await tick(new Date("2030-01-15T06:29:00Z"));
  assert.equal(outbound.length, 0);
  await Promise.all([tick(), tick()]);
  assert.deepEqual(outbound.map((call) => call.url).sort(), [apple.subscription.endpoint, firefox.subscription.endpoint].sort());
  for (const call of outbound) {
    assert.equal(call.method, "POST");
    assert.equal(call.headers.get("content-encoding"), "aes128gcm");
    assert.equal(call.headers.get("ttl"), "1800");
    assert.ok(call.headers.get("authorization").startsWith("vapid t="));
    assert.equal(call.body.length, 4096);
  }
  await tick();
  assert.equal(outbound.length, 2);
  await tick(new Date("2030-01-15T06:45:00Z")); // 12:30 in Nepal.
  assert.equal(outbound[2].url, chrome.subscription.endpoint);
  await tick(nextDay);
  assert.equal(outbound.length, 5);
});

test("uses a bounded catch-up window and handles both DST transitions", async () => {
  const record = device(address("dst"), "02:30", "America/New_York");
  await save(record);
  await tick(new Date("2030-03-10T06:59:00Z")); // 01:59, before the spring gap.
  assert.equal(outbound.length, 0);
  await tick(new Date("2030-03-10T07:00:00Z")); // 03:00, just after the missing 02:30.
  assert.equal(outbound.length, 1);
  await tick(new Date("2030-03-11T06:51:00Z")); // More than 20 minutes late.
  assert.equal(outbound.length, 1);
  await save({ ...record, time: "01:30" });
  await tick(new Date("2030-11-03T05:30:00Z")); // 01:30 EDT.
  await tick(new Date("2030-11-03T06:30:00Z")); // 01:30 EST.
  assert.equal(outbound.length, 2);
});

test("bounds deliveries per tick, never follows redirects, and prunes dead subscriptions", async () => {
  const dead = device(address("gone"), "09:28");
  const redirect = device(address("redirect"), "09:29");
  const healthy = device(address("healthy"));
  const expired = device(address("expired"));
  expired.subscription.expirationTime = now.getTime() - 1;
  provider = (request) => {
    if (request.url === dead.subscription.endpoint) return new Response(null, { status: 410 });
    if (request.url === redirect.subscription.endpoint) {
      return new Response(null, { status: 302, headers: { Location: "https://attacker.test" } });
    }
    return new Response(null, { status: 201 });
  };
  for (const record of [dead, redirect, healthy, expired]) await save(record);
  await tick();
  assert.deepEqual(outbound.map((call) => call.url), [dead.subscription.endpoint, redirect.subscription.endpoint]);
  await tick();
  assert.deepEqual(outbound.map((call) => call.url), [dead.subscription.endpoint, redirect.subscription.endpoint, healthy.subscription.endpoint]);
  assert.deepEqual((await db.prepare("SELECT endpoint FROM reminders ORDER BY endpoint").all()).results,
    [healthy, redirect].map((record) => ({ endpoint: record.subscription.endpoint })));
});

test("opt-out prevents future attempts and re-registering cannot duplicate today's send", async () => {
  const keep = device(address("restore"));
  const optOut = device(address("optout"));
  await save(keep);
  await save(optOut);
  await remove(optOut);
  await tick();
  await remove(keep);
  const replacement = { ...keep, token: randomUUID() };
  await save(replacement);
  await tick();
  await remove(replacement);
  await save({ ...keep, subscription: { ...keep.subscription, endpoint: address("different") } });
  await tick();
  assert.deepEqual(outbound.map((call) => call.url), [keep.subscription.endpoint]);
  await tick(nextDay);
  assert.equal(outbound[1].url, address("different"));
  await tick(subsequentDay);
  assert.equal(await db.prepare("SELECT COUNT(*) AS count FROM delivery_attempts").first("count"), 2);
});

test("daily global attempt budget cannot be bypassed with new devices", async () => {
  await db.batch(Array.from({ length: 24 }, (_, i) => db.prepare(`
    INSERT INTO delivery_attempts (token_hash, endpoint_hash, local_day, attempted_at)
    VALUES (?1, ?1, '2030-01-15', ?2)
  `).bind(`prior${i}`, now.getTime())));
  await save(device(address("over-budget")));
  await tick();
  assert.equal(outbound.length, 0);
  await tick(nextDay);
  assert.equal(outbound.length, 1);
});

test("upgrading preserves legacy generic consent and dedupe without enrolling devices in nightly", async () => {
  const record = device(address("legacy"), "17:45", "UTC");
  const { endpoint, keys } = record.subscription;
  const digest = value => createHash("sha256").update(value).digest("base64");
  const { instance, database } = await fixture({
    seedLegacy: async database => {
      await database.batch([
        database.prepare("INSERT INTO reminders VALUES (?1, ?2, ?3, ?4, ?5, NULL, 1065, 'UTC', 'old')")
          .bind(digest(record.token), endpoint, digest(endpoint), keys.p256dh, keys.auth),
        database.prepare("INSERT INTO delivery_attempts VALUES (1, ?1, ?2, '2030-01-15', ?3)")
          .bind(digest(record.token), digest(endpoint), +nightly),
      ]);
    },
  });
  try {
    assert.deepEqual(await database.prepare("SELECT revision, nightly_revision FROM reminders").first(),
      { revision: "old", nightly_revision: null });
    const handler = await instance.getWorker();
    await handler.scheduled({ scheduledTime: nightly, cron: "test-clock" });
    assert.equal(outbound.length, 0);
    await handler.scheduled({ scheduledTime: nextNight, cron: "test-clock" });
    assert.equal(outbound.length, 1);
    assert.deepEqual(decodePush(outbound[0].body, record), genericPayload);
  } finally {
    await instance.dispose();
  }
});

test("nightly uses only explicit consent, the fixed Istanbul time, and the nightly push payload", async () => {
  const record = device(address("nightly-only"), "01:25", "America/Los_Angeles");
  const genericOnly = device(address("generic-morning"));
  await save(genericOnly);
  await tick(now);
  assert.deepEqual(outbound.map(call => call.url), [genericOnly.subscription.endpoint]);
  outbound = [];
  await tick(nightly);
  assert.equal(outbound.length, 0);

  // Client timing is irrelevant to nightly scheduling. Only the server knows the schedule.
  await save(record, undefined, nightlyPath);
  await tick(new Date("2030-01-15T17:44:00Z"));
  assert.equal(outbound.length, 0);
  await Promise.all([tick(nightly), tick(nightly)]);
  assert.equal(outbound.length, 1);
  assert.equal(outbound[0].url, record.subscription.endpoint);
  assert.deepEqual(decodePush(outbound[0].body, record), nightPayload);
  await tick(new Date("2030-01-15T17:46:00Z"));
  assert.equal(outbound.length, 1);
  await tick(nextNight);
  assert.equal(outbound.length, 2);
  assert.deepEqual((await db.prepare("SELECT kind, local_day FROM delivery_attempts WHERE kind = 'nightly' ORDER BY id")
    .all()).results, [{ kind: "nightly", local_day: "2030-01-15" }, { kind: "nightly", local_day: "2030-01-16" }]);
});

test("one subscription can enable both schedules and opt out of either independently", async () => {
  const record = device(address("shared"), "20:45");
  await Promise.all([save(record), saveNight(record)]);
  assert.equal(await db.prepare("SELECT COUNT(*) AS count FROM reminders").first("count"), 1);
  assert.equal((await request(nightlyPath, "PUT", { ...record, token: randomUUID() })).status, 409);

  await tick(nightly);
  assert.deepEqual(outbound.map(call => decodePush(call.body, record)), [nightPayload, genericPayload]);
  await removeNight(record);
  await removeNight(record);
  await tick(nextNight);
  assert.equal(outbound.length, 3);
  assert.deepEqual(decodePush(outbound.at(-1).body, record), genericPayload);

  await saveNight(record);
  await remove(record);
  await remove(record);
  await tick(new Date("2030-01-17T17:45:00Z"));
  assert.equal(outbound.length, 4);
  assert.deepEqual(decodePush(outbound.at(-1).body, record), nightPayload);
  await removeNight(record);
  assert.equal(await db.prepare("SELECT COUNT(*) AS count FROM reminders").first("count"), 0);
  await tick(new Date("2030-01-18T17:45:00Z"));
  assert.equal(outbound.length, 4);
});

test("nightly dedupes retries, token replacement and endpoint rotation on the same local date", async () => {
  const record = device(address("night-dedupe"));
  await saveNight(record);
  await tick(nightly);
  await removeNight(record);
  const otherToken = { ...record, token: randomUUID() };
  await saveNight(otherToken);
  await tick(nightly);
  await removeNight(otherToken);
  const newEndpoint = { ...record, subscription: { ...record.subscription, endpoint: address("rotated") } };
  await saveNight(newEndpoint);
  await tick(nightly);
  assert.equal(outbound.length, 1);
  await tick(new Date("2030-01-16T18:06:00Z"));
  assert.equal(outbound.length, 1); // Outside the 20-minute catch-up window.
  await tick(new Date("2030-01-17T18:00:00Z"));
  assert.equal(outbound.length, 2);
  assert.equal(outbound.at(-1).url, newEndpoint.subscription.endpoint);
});

test("an expired push endpoint is removed for both schedules", async () => {
  const record = device(address("gone-for-both"), "20:45");
  await save(record);
  await saveNight(record);
  provider = () => new Response(null, { status: 410 });
  await tick(nightly);
  assert.equal(outbound.length, 1);
  assert.equal(await db.prepare("SELECT COUNT(*) AS count FROM reminders").first("count"), 0);
  await tick(nextNight);
  assert.equal(outbound.length, 1);
});

test("production scheduled handler dispatches using the current clock", async () => {
  const time = new Date().toISOString().slice(11, 16);
  const record = device(address("production-cron"), time, "UTC");
  await save(record);
  await tick(new Date(), cron);
  assert.equal(outbound[0]?.url, record.subscription.endpoint);
});
