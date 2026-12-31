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
const nightlySave = byId("nightlySave");
const nightlyOff = byId("nightlyOff");
const nightlyStatus = byId("nightlyStatus");
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const key = "cicek-koyu-reminder";
const api = reminderApi.replace(/\/$/, "");
let registration;
let subscription;
let applicationServerKey;
let reloading = false;
let loading = false;
let mutating = false;

function readReminder() {
  const raw = localStorage.getItem(key);
  let saved;
  try { saved = JSON.parse(raw); } catch { /* A malformed preference can be replaced. */ }
  const record = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  // An older version stored just the token before its first generic save.
  if (record.token && record.enabled === undefined) record.genericPending = true;
  return record;
}

let reminder = {};
try {
  reminder = readReminder();
  if (/^\d{2}:\d{2}$/.test(reminder.time)) time.value = reminder.time;
} catch { /* The game remains available without saved preferences. */ }

if (standalone) {
  settings.textContent = "Hatırlatmalar";
  byId("installHelp").hidden = true;
}

function showReminderControls(unavailable) {
  const canEnable = !!applicationServerKey && !unavailable;
  const genericActive = reminder.enabled === true && !!subscription;
  const nightlyActive = reminder.nightlyEnabled === true && !!subscription;
  form.hidden = !canEnable;
  nightlySave.hidden = !canEnable || (nightlyActive && !reminder.nightlyPending);
  off.hidden = !api || !reminder.token || !(reminder.enabled || reminder.genericPending);
  nightlyOff.hidden = !api || !reminder.token || !(reminder.nightlyEnabled || reminder.nightlyPending);
  save.textContent = genericActive ? "Saati kaydet" : "Hatırlatmayı aç";
  status.textContent = unavailable || (reminder.genericPending
    ? "Hatırlatma kaydı doğrulanamadı. Tekrar kaydedebilir veya kapatabilirsin."
    : genericActive ? `Hatırlatma her gün ${reminder.time} civarında gelir.`
    : "İstersen her gün bir köy hatırlatması alabilirsin.");
  nightlyStatus.textContent = unavailable || (reminder.nightlyPending
    ? "Gece hatırlatması doğrulanamadı. Tekrar açabilir veya kapatabilirsin."
    : nightlyActive ? "Gece hatırlatması açık."
    : "Gece hatırlatması kapalı.");
}

async function reminderRequest(path, method, payload) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const error = new Error("Reminder service unavailable");
    error.status = response.status;
    throw error;
  }
}

async function loadReminderControls() {
  if (!api) {
    showReminderControls("Hatırlatmalar henüz kullanıma açık değil.");
    return;
  }
  if (!standalone) {
    showReminderControls("Hatırlatmaları açmak için oyunu ana ekranındaki simgeden başlat.");
    return;
  }
  if (!("PushManager" in window) || !("Notification" in window)) {
    showReminderControls("Bu cihaz web bildirimlerini desteklemiyor.");
    return;
  }
  if (Notification.permission === "denied") {
    showReminderControls("Bildirimlere izin vermek için cihazının bildirim ayarlarından oyunu seç.");
    return;
  }
  if (!registration?.active || loading) {
    showReminderControls("Hatırlatmalar hazırlanıyor…");
    return;
  }
  if (applicationServerKey) {
    showReminderControls();
    return;
  }
  loading = true;
  showReminderControls("Hatırlatmalar hazırlanıyor…");
  try {
    const response = await fetch(`${api}/config`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Reminder configuration unavailable");
    const { publicKey } = await response.json();
    if (!/^[\w-]{87}$/.test(publicKey)) throw new Error("Invalid Web Push public key");
    const serverKey = Uint8Array.from(atob(
      `${publicKey.replace(/-/g, "+").replace(/_/g, "/")}=`
    ), char => char.charCodeAt(0));
    subscription = await registration.pushManager.getSubscription();
    applicationServerKey = serverKey;
    showReminderControls();
  } catch {
    showReminderControls("Hatırlatmalara bağlanılamadı. İnternet bağlantını kontrol edip tekrar aç.");
  } finally {
    loading = false;
  }
}

settings.onclick = () => {
  info.showModal();
  try { reminder = readReminder(); } catch { /* Keep the last known state. */ }
  if (registration?.waiting && navigator.serviceWorker.controller) update.hidden = false;
  return loadReminderControls();
};
byId("appInfoClose").onclick = () => info.close();

const schedules = {
  generic: { path: "/reminder", enabled: "enabled", pending: "genericPending", status },
  nightly: { path: "/nightly-reminder", enabled: "nightlyEnabled", pending: "nightlyPending", status: nightlyStatus },
};

function setMutating(value) {
  mutating = save.disabled = off.disabled = nightlySave.disabled = nightlyOff.disabled = value;
}

function storeReminder(patch) {
  const next = { enabled: false, ...readReminder(), ...patch };
  localStorage.setItem(key, JSON.stringify(next));
  reminder = next;
}

async function enableReminder(kind) {
  if (mutating || !applicationServerKey || !standalone || Notification.permission === "denied") return;
  const schedule = schedules[kind];
  setMutating(true);
  try {
    reminder = readReminder();
    const token = reminder.token ?? crypto.randomUUID();
    if (!reminder.token) storeReminder({ token });
    // Subscribe from the button gesture; iOS won't prompt on page load.
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
    const timing = kind === "generic" ? { time: time.value, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } : {};
    // Keep the token and allow opt-out even if the request reached the server
    // but its response did not.
    storeReminder({ [schedule.pending]: true });
    await reminderRequest(schedule.path, "PUT", { token, subscription: subscription.toJSON(), ...timing });
    storeReminder({ ...(timing.time ? { time: timing.time } : {}),
      [schedule.enabled]: true, [schedule.pending]: false });
    showReminderControls();
  } catch (error) {
    if (Notification.permission === "denied") {
      showReminderControls("Bildirimler kapalı. Cihazının bildirim ayarlarından oyunu seç.");
    } else {
      showReminderControls();
      schedule.status.textContent = error?.status === 409
        ? "Bu cihazın bildirimi başka bir kayıtla eşleşiyor."
        : "Hatırlatma kaydedilemedi. İnternet bağlantını kontrol edip tekrar dene.";
    }
  } finally {
    setMutating(false);
  }
}

async function disableReminder(kind) {
  if (mutating) return;
  const schedule = schedules[kind];
  setMutating(true);
  try {
    reminder = readReminder();
    if (!reminder.token) return;
    await reminderRequest(schedule.path, "DELETE", { token: reminder.token });
    // Keep the browser subscription: the other schedule may still use it
    // (including after a lost response or a change in another window).
    storeReminder({ [schedule.enabled]: false, [schedule.pending]: false });
    await loadReminderControls();
    schedule.status.textContent = kind === "nightly" ? "Gece hatırlatması kapatıldı." : "Hatırlatma kapatıldı.";
  } catch {
    schedule.status.textContent = "Hatırlatma kapatılamadı. İnternet bağlantını kontrol edip tekrar dene.";
  } finally {
    setMutating(false);
  }
}

form.onsubmit = event => {
  event.preventDefault();
  return enableReminder("generic");
};
off.onclick = () => disableReminder("generic");
nightlySave.onclick = () => enableReminder("nightly");
nightlyOff.onclick = () => disableReminder("nightly");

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
