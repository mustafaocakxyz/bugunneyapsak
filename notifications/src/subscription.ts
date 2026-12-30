import type { PushSubscription, VapidKeys } from "@block65/webcrypto-web-push";

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const APPLE_HOST = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+push\.apple\.com$/;
const TZ_NAME = /^[a-z][a-z0-9._+-]*(?:\/[a-z0-9._+-]+)*$/i;

export interface Env {
  DB: D1Database;
  MUTATION_LIMIT: RateLimit;
  ALLOWED_ORIGIN: string;
  VAPID_SUBJECT?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function decodeKey(value: unknown, bytes: number): Uint8Array<ArrayBuffer> | null {
  if (typeof value !== "string" || value.length !== Math.ceil(bytes * 4 / 3) ||
      !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  const canonical = btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return value === canonical ? Uint8Array.from(raw, (char) => char.charCodeAt(0)) : null;
}

export function getVapid(env: Env): { [Key in keyof VapidKeys]: string } | null {
  const { VAPID_SUBJECT: subject, VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = env;
  if (!subject || !publicKey || !privateKey || decodeKey(publicKey, 65)?.[0] !== 4 ||
      !decodeKey(privateKey, 32)) return null;
  const url = URL.parse(subject);
  if (!url || !((url.protocol === "https:" && !url.username && !url.password) ||
                (url.protocol === "mailto:" && url.pathname.includes("@")))) return null;
  return { subject, publicKey, privateKey };
}

export function validEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  const url = URL.parse(value);
  if (!url || url.href !== value || url.protocol !== "https:" || url.port ||
      url.username || url.password || url.search || url.hash) return false;

  if (url.hostname === "fcm.googleapis.com") {
    return /^\/fcm\/send\/[A-Za-z0-9_:-]+$/.test(url.pathname);
  }
  if (url.hostname === "updates.push.services.mozilla.com") {
    return /^\/wpush\/v2\/[A-Za-z0-9_-]+$/.test(url.pathname);
  }
  return APPLE_HOST.test(url.hostname) && /^\/[A-Za-z0-9_-]+$/.test(url.pathname);
}

export async function parseSubscription(value: unknown, now: number): Promise<PushSubscription | null> {
  if (!isObject(value) || !validEndpoint(value.endpoint) || !isObject(value.keys)) return null;
  const { p256dh, auth } = value.keys;
  const publicKey = decodeKey(p256dh, 65);
  if (typeof auth !== "string" || typeof p256dh !== "string" ||
      publicKey?.[0] !== 4 || !decodeKey(auth, 16)) return null;

  const expirationTime = value.expirationTime ?? null;
  if (expirationTime !== null &&
      (typeof expirationTime !== "number" || !Number.isSafeInteger(expirationTime) || expirationTime <= now)) {
    return null;
  }

  try {
    // Let Web Crypto check that the subscription contains a real P-256 point.
    await crypto.subtle.importKey("raw", publicKey, { name: "ECDH", namedCurve: "P-256" }, false, []);
  } catch {
    return null;
  }
  return { endpoint: value.endpoint, expirationTime, keys: { p256dh, auth } };
}

export async function hash(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

export async function hashToken(value: unknown): Promise<string | null> {
  return typeof value === "string" && TOKEN.test(value) ? hash(value.toLowerCase()) : null;
}

export function parseMinute(value: unknown): number | null {
  if (typeof value !== "string" || !/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) return null;
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}

export function parseTimezone(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 64 || !TZ_NAME.test(value)) return null;
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}
