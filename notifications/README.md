# Daily Web Push reminders

A standalone Cloudflare Worker and D1 database for Bugün Ne Yapsam. The Worker only sends the app's fixed Turkish `{title, body}` notification. The service worker supplies the app URL.

## Permanent deploy on Workers Free

Run these commands from `notifications/` with Node.js 22.19 or newer. Keep the Cloudflare account on **Workers Free**; this setup needs one Worker, one D1 database and one Cron Trigger.

1. Authenticate and create the permanent database (`d1 create` is only needed once):

   ```sh
   npm ci
   npx wrangler login
   npx wrangler whoami
   npx wrangler d1 create bugun-ne-yapsam-notifications
   ```

2. Replace the all-zero `database_id` in `wrangler.jsonc` with the returned ID. Keep the binding named `DB`. Wrangler manages the cron on deployment; no external scheduler is needed.

   ```sh
   npx wrangler d1 migrations apply DB --remote
   ```

3. Generate one VAPID key pair and deploy it alongside the Worker. Keep the same pair on subsequent deploys; changing it requires browsers to subscribe again. The command keeps key values off the terminal and saves them to a private, ignored file. Store a secure backup before deleting that file.

   ```sh
   (
     umask 077
     set -C
     npx --yes --package=web-push@4.0.0 web-push generate-vapid-keys --json |
       node --input-type=module -e '
         import { readFileSync } from "node:fs";
         const { publicKey, privateKey } = JSON.parse(readFileSync(0, "utf8"));
         if (!publicKey || !privateKey) process.exit(1);
         process.stdout.write(JSON.stringify({
           VAPID_PUBLIC_KEY: publicKey,
           VAPID_PRIVATE_KEY: privateKey
         }));
       ' > vapid.production.json
   )
   npx wrangler deploy --secrets-file vapid.production.json
   ```

   Cloudflare stores these as Worker secrets. Never commit the private key or upload it to GitHub Pages. `VAPID_SUBJECT` defaults to the public site URL and can be changed to a real contact `mailto:` URL or public HTTPS URL in `wrangler.jsonc`. For subsequent deploys without a key change, use `npx wrangler deploy`; Wrangler preserves the existing secrets.

4. `GET /config` at the `workers.dev` URL printed by Wrangler should return exactly `{ "publicKey": "…" }` with `Access-Control-Allow-Origin: https://mustafaocakxyz.github.io` when called with the production `Origin` header. Set `reminderApi` in `js/reminder-config.js` to that HTTPS URL, run `node scripts/offline-assets.mjs` and `node --test` from the repository root, and publish the changes to GitHub Pages. Then opt in from the actual app, choose a time a few minutes ahead and confirm delivery on a real device. Recheck with opt-out. Apple Web Push on iPhone requires the app to be opened from the Home Screen.

## API

- `GET /config` returns `{publicKey}` or `503` until VAPID is configured.
- `PUT /reminder` with JSON `{token, subscription, time, timezone}` creates or replaces the device reminder. Use `crypto.randomUUID()`, `PushSubscription.toJSON()`, `HH:MM` in local time and an IANA zone such as `Europe/Istanbul`. Keep the same token when the time, time zone or subscription changes.
- `DELETE /reminder` with JSON `{token}` removes the reminder. It's idempotent and works even when VAPID keys are not configured. Unsubscribe the browser too; a notification that was already sent to a push provider cannot be recalled.
- Mutations return `204` on success or a JSON `{error}` with a non-2xx status. An endpoint registered under a different token returns `409` (for example if the token was lost but the browser still has the old subscription). `429` means to retry later. The allowed origin is exact; only one origin can call these routes from a browser.

## Delivery and limits

The Worker checks once per minute and can catch up within the same local date for up to 20 minutes. It handles recurring local times across daylight saving changes. It claims the attempt in D1 before making the outbound request, so overlapping cron runs, browser edits and unsubscribe/re-register don't resend the same day's reminder. There is also a 20-hour minimum between attempts for the same token or endpoint. Failed or ambiguous attempts aren't retried that day. A provider `404`/`410` removes the expired subscription; transient errors keep it for the next day.

For personal use, the Worker caps active subscriptions at 12, sends at most twice per invocation and claims at most 24 attempts in a rolling day. A rate limiter also throttles registrations and deletions separately. Only recognized Apple, Google FCM and Firefox push endpoints are contacted over HTTPS, and redirects are never followed. The backend does not store raw device tokens; after unsubscribe, the remaining attempt hashes are cleared within two days. CORS is not authentication against non-browser callers, and this public opt-in service is not designed for multi-tenant use.

## Local checks

```sh
npm ci
npm run typecheck
npm test
npx wrangler d1 migrations apply DB --local
npx wrangler deploy --dry-run --outdir .wrangler/dry-run
```

Tests run the Worker and migration in local `workerd` and D1. They generate throwaway keys in memory and capture outbound push requests locally; they never contact a live push provider. For manual HTTP development, use separate test VAPID keys in the ignored `.dev.vars` file (`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`), along with an optional `ALLOWED_ORIGIN=http://localhost:8000` override, and run `npm run dev`. Keep the all-zero database ID for local-only development.
