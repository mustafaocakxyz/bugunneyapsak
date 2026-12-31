import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const root = new URL("../", import.meta.url);
const read = file => readFileSync(new URL(file, root), "utf8");

test("the offline asset list matches the release and the manifest stays within the Pages path", () => {
  execFileSync(process.execPath, [fileURLToPath(new URL("scripts/offline-assets.mjs", root)), "--check"]);
  const manifest = JSON.parse(read("manifest.webmanifest"));
  const scope = "https://example.test/bugunneyapsak/";
  assert.equal(new URL(manifest.start_url, scope).href, scope);
  assert.equal(new URL(manifest.scope, scope).href, scope);
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.lang, "tr");
  const cached = runInNewContext(`${read("offline-assets.js")}\nOFFLINE_ASSETS`);
  assert.ok(cached.every(path => !path.includes("//")));
  for (const asset of ["art/apple.webp", "art/ideas/atolye.png", "fonts/pixelify-700.ttf", "js/game.js"]) {
    assert.ok(cached.includes(asset), `${asset} is available offline`);
  }
  for (const icon of manifest.icons) {
    const png = readFileSync(new URL(icon.src, root));
    const [width, height] = icon.sizes.split("x").map(Number);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
  }
});

test("a push shows a reminder, and opening it focuses the game or launches its home page", async () => {
  const scope = "https://example.test/bugunneyapsak/";
  const handlers = {};
  const opened = [];
  let windows = [];
  let notification;
  const self = {
    registration: {
      scope,
      showNotification: async (title, options) => { notification = { title, ...options }; },
    },
    clients: { matchAll: async () => windows, openWindow: async url => opened.push(url) },
    addEventListener: (event, handler) => { handlers[event] = handler; },
  };
  runInNewContext(read("offline-assets.js") + read("sw.js"), { self, URL, importScripts() {} });
  let pending;
  const waitUntil = promise => { pending = promise; };
  handlers.push({ waitUntil, data: { json: () => ({ title: "Bugün Ne Yapsam?", body: "Köye uğra." }) } });
  await pending;
  assert.equal(notification.title, "Bugün Ne Yapsam?");
  assert.equal(notification.body, "Köye uğra.");
  assert.equal(notification.icon, scope + "app-icon-192.png");
  let closed = false;
  const click = { waitUntil, notification: { close: () => { closed = true; } } };
  handlers.notificationclick(click);
  await pending;
  assert.deepEqual(opened, [scope]);
  assert.ok(closed);
  let focused = false;
  windows = [{ url: scope + "?from=safari", focus: async () => { focused = true; } }];
  handlers.notificationclick(click);
  await pending;
  assert.ok(focused);
  assert.deepEqual(opened, [scope]);

  handlers.push({ waitUntil, data: { json: () => ({ kind: "nightly", title: "Bu akşam", body: "Amenerrasûlü ve Mülk Suresi" }) } });
  await pending;
  assert.equal(notification.tag, "cicek-koyu-nightly");
  assert.ok(notification.data.nightly);
  const nightClick = { waitUntil, notification: { close() {}, data: notification.data } };
  let message;
  windows = [{ url: scope, focus: async () => {}, postMessage: value => { message = value; } }];
  handlers.notificationclick(nightClick);
  await pending;
  assert.equal(message, "open-night-checklist");
  windows = [];
  handlers.notificationclick(nightClick);
  await pending;
  assert.equal(opened.at(-1), scope + "?gece=1");
});
