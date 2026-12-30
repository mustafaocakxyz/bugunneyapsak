import { reminderApi } from "./reminder-config.js";

const byId = id => document.getElementById(id);
const info = byId("appInfo");
const settings = byId("appSettings");
const offline = byId("appOffline");
const update = byId("appUpdate");
const form = byId("reminderForm");
const time = byId("reminderTime");
const save = byId("reminderSave");
const off = byId("reminderOff");
const status = byId("reminderStatus");
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const key = "cicek-koyu-reminder";
const api = reminderApi.replace(/\/$/, "");
let registration;
let subscription;
let applicationServerKey;
let reloading = false;
let reminder = {};

try {
  reminder = JSON.parse(localStorage.getItem(key)) || {};
  if (/^\d{2}:\d{2}$/.test(reminder.time)) time.value = reminder.time;
} catch { /* The game remains available without saved preferences. */ }

if (standalone) {
  settings.textContent = "Hatırlatmalar";
  byId("installHelp").hidden = true;
}

function showReminderControls() {
  const enabled = reminder.enabled === true && !!subscription;
  off.hidden = !reminder.token;
  save.textContent = enabled ? "Saati kaydet" : "Hatırlatmayı aç";
  status.textContent = enabled
    ? `Hatırlatma her gün ${reminder.time} civarında gelir.`
    : "İstersen her gün bir köy hatırlatması alabilirsin.";
}

async function reminderRequest(method, payload) {
  const response = await fetch(`${api}/reminder`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Reminder service unavailable");
}

async function loadReminderControls() {
  if (!api) {
    status.textContent = "Günlük hatırlatmalar henüz kullanıma açık değil.";
    return;
  }
  if (!standalone) return;
  if (!("PushManager" in window) || !("Notification" in window)) {
    status.textContent = "Bu cihaz web bildirimlerini desteklemiyor.";
    return;
  }
  if (Notification.permission === "denied") {
    status.textContent = "Bildirimlere izin vermek için cihazının bildirim ayarlarından oyunu seç.";
    form.hidden = true;
    return;
  }
  if (!registration?.active) {
    status.textContent = "Hatırlatmalar hazırlanıyor…";
    return;
  }
  if (!form.hidden) return;
  status.textContent = "Hatırlatmalar hazırlanıyor…";
  try {
    const response = await fetch(`${api}/config`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Reminder configuration unavailable");
    const { publicKey } = await response.json();
    if (!/^[\w-]{87}$/.test(publicKey)) throw new Error("Invalid Web Push public key");
    applicationServerKey = Uint8Array.from(atob(
      `${publicKey.replace(/-/g, "+").replace(/_/g, "/")}=`
    ), char => char.charCodeAt(0));
    subscription = await registration.pushManager.getSubscription();
    form.hidden = false;
    showReminderControls();
  } catch {
    status.textContent = "Hatırlatmalara bağlanılamadı. İnternet bağlantını kontrol edip tekrar aç.";
  }
}

settings.onclick = () => {
  info.showModal();
  if (registration?.waiting && navigator.serviceWorker.controller) update.hidden = false;
  loadReminderControls();
};
byId("appInfoClose").onclick = () => info.close();

form.onsubmit = async event => {
  event.preventDefault();
  if (save.disabled || !applicationServerKey) return;
  save.disabled = off.disabled = true;
  try {
    const token = reminder.token ?? crypto.randomUUID();
    // Keep the same token when retrying, even if a save reached the server but its response did not.
    reminder = { ...reminder, token };
    localStorage.setItem(key, JSON.stringify(reminder));
    // Subscribe from the button gesture; iOS won't prompt on page load.
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
    const newTime = time.value;
    await reminderRequest("PUT", {
      token,
      subscription: subscription.toJSON(),
      time: newTime,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    reminder = { token, time: newTime, enabled: true };
    localStorage.setItem(key, JSON.stringify(reminder));
    showReminderControls();
  } catch {
    showReminderControls();
    status.textContent = Notification.permission === "denied"
      ? "Bildirimler kapalı. Cihazının bildirim ayarlarından oyunu seç."
      : "Hatırlatma kaydedilemedi. İnternet bağlantını kontrol edip tekrar dene.";
  } finally {
    save.disabled = off.disabled = false;
  }
};

off.onclick = async () => {
  if (off.disabled) return;
  save.disabled = off.disabled = true;
  try {
    await reminderRequest("DELETE", { token: reminder.token });
    // The server stopped scheduling the reminder even if the browser cannot unsubscribe.
    if (await subscription?.unsubscribe().catch(() => false)) subscription = null;
    reminder = { time: time.value };
    localStorage.setItem(key, JSON.stringify(reminder));
    showReminderControls();
    status.textContent = "Hatırlatma kapatıldı.";
  } catch {
    status.textContent = "Hatırlatma kapatılamadı. İnternet bağlantını kontrol edip tekrar dene.";
  } finally {
    save.disabled = off.disabled = false;
  }
};

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) location.reload();
  });
  update.onclick = () => {
    if (!registration?.waiting) return;
    reloading = true;
    registration.waiting.postMessage("activate-update");
  };
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(reg => {
    registration = reg;
    update.hidden = !(reg.waiting && navigator.serviceWorker.controller);
    const watchInstall = () => {
      reg.installing?.addEventListener("statechange", event => {
        if (event.target.state === "installed" && navigator.serviceWorker.controller) update.hidden = false;
        if (event.target.state === "redundant" && !reg.active) {
          offline.textContent = "Çevrimdışı oyun hazırlanamadı. İnternet bağlantınla yeniden aç.";
        }
      });
    };
    watchInstall();
    reg.addEventListener("updatefound", watchInstall);
    return navigator.serviceWorker.ready;
  }).then(() => {
    offline.textContent = "Oyun çevrimdışı oynamaya hazır.";
    if (info.open) loadReminderControls();
  }).catch(() => {
    offline.textContent = "Çevrimdışı oyun hazırlanamadı. İnternet bağlantınla yeniden aç.";
  });
} else {
  offline.textContent = "Bu tarayıcı çevrimdışı oynamayı desteklemiyor.";
}
