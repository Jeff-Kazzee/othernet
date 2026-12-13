# Host an Othernet community on Cloudflare

The [public community](https://othernet.jeffkazzee.dev/) is independent from every personal installation. One Worker serves an app hostname and a separate player hostname. A single SQLite-backed Durable Object owns community accounts, projects, reviews and sessions. The Worker bundles only allowlisted assets from `public/`. Leave your personal server on loopback.

## Run the hosted edition locally

Start in the repository root with Node 24 or newer and npm. The root app has no package dependencies. Only the Cloudflare tools need installation.

```sh
cd cloudflare
npm ci
npm test
npm run dev
```

Open [127.0.0.1:8787](http://127.0.0.1:8787/). The player uses `localhost:8787`. Both addresses must reach Wrangler. The smoke test loads the release bundle inside a local Workers runtime with isolated storage and a simulated provider. It checks registration, sign-in, moderation roles, private drafts, sandbox boundaries, session keys and a model request.

## Deploy your own instance

1. Use a domain you control on Cloudflare. Choose two unused hostnames in that zone. Check their DNS records and Worker routes before deploying. Review [Worker pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/) for your account.
2. In [wrangler.jsonc](../cloudflare/wrangler.jsonc), change the Worker `name`, **both** custom domain patterns and the matching `APP_ORIGIN` and `PLAYER_ORIGIN` values. Use exact HTTPS origins with no trailing slash. Keep the player on a separate hostname, with no other apps. See [Cloudflare Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
3. In `cloudflare/`, run the following commands. Verify the selected account and review the build before deploying.

```sh
npx wrangler login
npx wrangler whoami
npm test
npm run deploy
```

4. Open the app and its `/health` URL. Check that the sequencer plays, the player serves `/runtime.html`, the app returns 404 for that path and the player returns 404 for `/web.mjs`. A fresh instance starts with 12 built-in destinations. Registration creates ordinary members only.
5. Set up the operator before inviting contributions. Choose a moderation team, review the [operator guide](operations.md) and test the review queue. A public launch needs active moderators, privacy rules, abuse monitoring and a recovery plan.

## Create the first administrator

By default, administrator setup is disabled. From `cloudflare/`, provision a one-time code for **this instance only**. Verify the Worker name and account first.

```sh
node operator.mjs | npx wrangler secret put OPERATOR_HASH
```

The generator creates `.othernet/cloudflare.operator.txt` in the repository root, or reuses it if present. The command passes only the SHA-256 digest of the random code to [Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/). Keep the code private, outside version control, backups and support messages. Use a separate checkout for each independent community so codes are never reused.

Open the app, choose **Sign in → Use an invitation or setup code**, enter your own new handle and password, then paste the **code from the file** in the invitation field. Open **Admin → Invitations** to invite another moderator. The operator setup is consumed once. Changing the hash later cannot claim a second administrator or reset an existing password. Ordinary members can never promote themselves.

## Operations and privacy

- Projects stay private until submitted and approved. Public browsing needs no account. AI requests require an active account and the visitor's own API key. Hosted mode permits preset API destinations only. Custom endpoints, Codex login and manual client handoffs are personal-installation features.
- The host and selected provider process submitted prompts and API keys. Temporary keys in memory can expire on sign-out, deploy or idle eviction. Signed-in users can opt into [encrypted key retention](key-security.md). The Worker stores authenticated ciphertext in SQLite and sends a separate random device secret in a secure HttpOnly cookie. Keep Cookie and Set-Cookie headers out of logs. No extra Worker secret or shared provider key is required.
- Keep request bodies, user content, session cookies and keys out of logs. The default configuration disables Worker observability and preview URLs. Each project uses the player on the isolated origin. Preserve its sandbox, Content Security Policy and exact origin checks.
- Burst limits, quotas and manual review are designed for a small community. Monitor request volume, storage and review age. Pause submissions from the moderation desk when needed. One shared object serializes writes. Load-test before expanding capacity.
- Redeploy from the same Worker and binding names. Preserve the `Community` class, migration history and named object. Back up community data and rehearse [point-in-time recovery](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#point-in-time-recovery) before schema changes. Rolling back Worker code alone does not rewind stored data.
