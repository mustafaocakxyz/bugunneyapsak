import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const app = await readFile(new URL("../../js/app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");

async function fixture({ saved = null, standalone = true } = {}) {
  const elements = Object.fromEntries([...html.matchAll(/<[\w-]+[^>]* id="([^"]+)"[^>]*>/g)].map(([tag, id]) => [
    id, { hidden: /\shidden[\s>]/.test(tag), value: tag.match(/\svalue="([^"]+)"/)?.[1] },
  ]));
  elements.appInfo.showModal = () => { elements.appInfo.open = true; };
  const calls = [];
  const subscription = { endpoint: "https://web.push.apple.com/settings-test", keys: {} };
  const delay = { failNextPut: false };
  const permission = { permission: saved?.enabled ? "granted" : "default" };
  let promptCount = 0;
  let current = saved?.enabled ? { toJSON: () => subscription } : null;
  const serviceWorker = {
    addEventListener() {},
    async register() {
      return {
        active: true,
        addEventListener() {},
        pushManager: {
          async getSubscription() { return current; },
          async subscribe(options) {
            assert.equal(options.userVisibleOnly, true);
            assert.equal(options.applicationServerKey.length, 65);
            promptCount++;
            permission.permission = "granted";
            current ??= { toJSON: () => subscription };
            return current;
          },
        },
      };
    },
    ready: Promise.resolve(),
  };
  runInNewContext(app.replace(/^import [^\n]+\n/, ""), {
    reminderApi: "https://worker.test",
    document: { getElementById: id => elements[id] },
    window: { PushManager: {}, Notification: permission },
    navigator: { serviceWorker },
    Notification: permission,
    localStorage: {
      getItem: () => JSON.stringify(saved),
      setItem: (_, value) => { saved = JSON.parse(value); },
    },
    matchMedia: () => ({ matches: standalone }),
    async fetch(url, { method = "GET", body }) {
      const { pathname: path } = new URL(url);
      if (path === "/config") {
        return Response.json({ publicKey: Buffer.alloc(65, 4).toString("base64url") });
      }
      calls.push({ path, method, data: JSON.parse(body) });
      if (method === "PUT" && delay.failNextPut) {
        delay.failNextPut = false;
        throw new Error("Response lost");
      }
      return new Response(null, { status: 204 });
    },
    atob, AbortSignal, crypto: { randomUUID },
  });
  await Promise.resolve();
  await elements.appSettings.onclick();
  return { elements, calls, delay, permission, subscription, saved: () => saved, prompts: () => promptCount };
}

test("the installed app prompts only from an explicit opt-in and shares one subscription", async () => {
  const app = await fixture();
  assert.equal(app.elements.nightlySave.hidden, false);
  assert.equal(app.elements.nightlyOff.hidden, true);
  assert.equal(app.prompts(), 0);
  assert.deepEqual(app.calls, []);

  await app.elements.nightlySave.onclick();
  const token = app.saved().token;
  assert.equal(app.prompts(), 1);
  assert.deepEqual(app.calls[0], {
    path: "/nightly-reminder", method: "PUT", data: { token, subscription: app.subscription },
  });
  assert.equal(app.elements.reminderOff.hidden, true);
  assert.equal(app.elements.nightlyOff.hidden, false);
  await app.elements.reminderForm.onsubmit({ preventDefault() {} });
  assert.equal(app.prompts(), 1);
  assert.equal(app.calls[1].path, "/reminder");
  assert.equal(app.calls[1].data.time, "17:00");
  assert.equal(app.calls[1].data.token, token);
  assert.deepEqual(app.calls[1].data.subscription, app.subscription);

  await app.elements.reminderOff.onclick();
  assert.deepEqual(app.calls[2], { path: "/reminder", method: "DELETE", data: { token } });
  assert.equal(app.elements.nightlySave.hidden, true);
  assert.equal(app.elements.nightlyOff.hidden, false);
  await app.elements.nightlyOff.onclick();
  assert.deepEqual(app.calls[3], { path: "/nightly-reminder", method: "DELETE", data: { token } });
  assert.equal(app.elements.nightlyOff.hidden, true);
  assert.equal(app.prompts(), 1);
});

test("legacy generic settings are preserved and an uncertain nightly save can still be stopped", async () => {
  const token = randomUUID();
  const app = await fixture({ saved: { token, enabled: true, time: "09:30" } });
  assert.equal(app.elements.reminderTime.value, "09:30");
  assert.equal(app.elements.nightlyOff.hidden, true);
  app.delay.failNextPut = true;
  await app.elements.nightlySave.onclick();
  assert.equal(app.calls[0].data.token, token);
  assert.equal(app.elements.nightlyOff.hidden, false);
  assert.equal(app.prompts(), 0);

  app.permission.permission = "denied";
  await app.elements.appSettings.onclick();
  assert.equal(app.elements.nightlySave.hidden, true);
  assert.equal(app.elements.nightlyOff.hidden, false);
  await app.elements.nightlyOff.onclick();
  assert.deepEqual(app.calls[1], { path: "/nightly-reminder", method: "DELETE", data: { token } });
  assert.equal(app.elements.nightlyOff.hidden, true);
  assert.equal(app.elements.reminderOff.hidden, false);
  assert.equal(app.saved().enabled, true);
});

test("the browser tab never enables push outside the installed app", async () => {
  const app = await fixture({ standalone: false });
  assert.equal(app.elements.reminderForm.hidden, true);
  assert.equal(app.elements.nightlySave.hidden, true);
  await app.elements.nightlySave.onclick();
  assert.equal(app.prompts(), 0);
  assert.deepEqual(app.calls, []);
});
