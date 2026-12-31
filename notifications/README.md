# Daily Web Push reminders

A standalone Cloudflare Worker and D1 database for Bugün Ne Yapsam. A device can opt into a generic village reminder at a chosen local time, a nightly Amenerrasûlü and Mülk Suresi reminder at **20:45 Europe/Istanbul**, or both. Nothing is scheduled by default.

## Permanent deploy on Workers Free

Run these commands from `notifications/` with Node.js 22.19 or newer. Keep the Cloudflare account on **Workers Free**; this setup needs one Worker, one D1 database and one Cron Trigger.

The checked-in configuration targets the existing production database. Reuse its database ID and VAPID keys when updating it. Apply pending migrations before deploying the Worker, then publish the updated PWA. Migration `0002_nightly_reminder.sql` preserves existing generic subscriptions and delivery deduplication; it does not opt anyone into the nightly reminder.

1. Authenticate and create the permanent database (`d1 create` is only needed once):

   ```sh
   npm ci
   npx wrangler login
   npx wrangler whoami
   npx wrangler d1 create bugun-ne-yapsam-notifications
   ```

2. For a new environment, set `database_id` in `wrangler.jsonc` to that environment's database ID. Keep the binding named `DB`. Wrangler manages the cron on deployment; no external scheduler is needed.

   ```sh
   npx wrangler d1 migrations apply DB --remote
   ```

3. For the first deployment only, generate one VAPID key pair and deploy it alongside the Worker. Keep the same pair on subsequent deploys; changing it requires browsers to subscribe again. The command saves the keys in a private file outside the web root without printing them. Store a secure backup before deleting that file.

   ```sh
   key_dir="$HOME/.config/bugun-ne-yapsam-notifications"
   (
     umask 077
     mkdir -p "$key_dir"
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
       ' > "$key_dir/vapid.production.json"
   )
   npx wrangler deploy --secrets-file "$key_dir/vapid.production.json"
   ```

   Cloudflare stores these as Worker secrets. Never commit the private key or upload it to GitHub Pages. `VAPID_SUBJECT` defaults to the public site URL and can be changed to a real contact `mailto:` URL or public HTTPS URL in `wrangler.jsonc`. For subsequent deploys without a key change, use `npx wrangler deploy`; Wrangler preserves the existing secrets.

4. `GET /config` at the `workers.dev` URL printed by Wrangler should return exactly `{ "publicKey": "…" }` with `Access-Control-Allow-Origin: https://mustafaocakxyz.github.io` when called with the production `Origin` header. Set `reminderApi` in `js/reminder-config.js` to that HTTPS URL, run `node scripts/offline-assets.mjs` and `node --test` from the repository root, and publish the changes to GitHub Pages. Then opt in from an installed app on a real device: check the generic reminder at a time a few minutes ahead and check nightly around 20:45 Istanbul time. Verify that turning off either one leaves the other on. iOS and iPadOS 16.4+ require opening the app from the Home Screen and tapping an opt-in button; standard Web Push does not require Apple Developer Program membership.

## API

- `GET /config` returns `{publicKey}` or `503` until VAPID is configured.
- `PUT /reminder` with JSON `{token, subscription, time, timezone}` enables or edits the generic reminder. Use `HH:MM` in local time and an IANA zone such as `Europe/Istanbul`.
- `PUT /nightly-reminder` with JSON `{token, subscription}` explicitly enables the nightly reminder. The Worker fixes the time and zone; the client cannot customize them.
- Use one UUIDv4 (`crypto.randomUUID()`) and `PushSubscription.toJSON()` for both routes. Keep the same token when the schedule or subscription changes.
- `DELETE /reminder` or `DELETE /nightly-reminder` with JSON `{token}` removes only the named schedule. Both calls are idempotent and work without VAPID configured. The Worker removes the subscription data after both schedules are off. The PWA retains the browser subscription for reuse; a notification already sent to a push provider cannot be recalled by opt-out.
- Mutations return `204` on success or a JSON `{error}` with a non-2xx status. An endpoint registered under a different token returns `409` (for example if the token was lost but the browser still has the old subscription). `429` means to retry later. The allowed origin is exact; only one origin can call these routes from a browser.

The generic push contains only `{title, body}` as before. The nightly push adds `kind: "nightly"`; the service worker can use that marker to open the nightly checklist without changing how generic notifications open the app.

## Delivery and limits

The same once-per-minute cron drives both schedules and can catch up within the same local date for up to 20 minutes. It handles recurring local times across daylight saving changes. The Worker claims each schedule's attempt in D1 before making the outbound request. Overlapping cron runs, browser edits and re-registration cannot resend the same schedule that day, and there is a 20-hour minimum between attempts of the same kind for a given token or endpoint. Both opted-in reminders can run on the same day, even at the same time. Shared delivery limits can defer a due send to a later tick; the Worker checks nightly schedules first. Failed or ambiguous attempts aren't retried that day. A provider `404`/`410` removes the expired subscription and its schedules; transient errors keep them for the next day.

For personal use, the Worker caps active subscriptions at 12, sends at most twice per invocation and claims at most 24 attempts in a rolling day. A rate limiter also throttles registrations and deletions separately. Only recognized Apple, Google FCM and Firefox push endpoints are contacted over HTTPS, and redirects are never followed. The backend does not store raw device tokens; after unsubscribe, the remaining attempt hashes are cleared within two days. CORS is not authentication against non-browser callers, and this public opt-in service is not designed for multi-tenant use.

## Local checks

```sh
npm ci
npm run typecheck
npm test
npx wrangler d1 migrations apply DB --local
npx wrangler deploy --dry-run --outdir .wrangler/dry-run
```

Worker tests run both migrations in local `workerd` and D1, then capture and check outbound pushes using throwaway keys. Settings tests exercise consent and opt-out with browser API fixtures. Neither contacts a live push provider. For manual HTTP development, use separate test VAPID keys in the ignored `.dev.vars` file (`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`), along with an optional `ALLOWED_ORIGIN=http://localhost:8000` override, and run `npm run dev`. Local development uses a simulated database unless you explicitly select remote access.
