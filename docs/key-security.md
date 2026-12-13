# Plan for keeping Othernet connections

**Goal.** A server restart or an idle Cloudflare instance should leave a trusted browser ready to use. Someone on a shared computer should be able to leave without saving a key.

1. Separate sign-in lifetime from key retention. Leave the existing seven-day sign-in alone. Offer active users a rolling 30-day session with a 90-day maximum. Keep background checks from extending an idle session.
2. Keep temporary keys in memory by default. Ask before remembering any signed-in user's key. Bind each saved key to an account, the current browser and the provider endpoint. Keep browser JavaScript, project files, model preferences and logs free of raw stored credentials.
3. Use authenticated encryption for the database record. Keep the random device secret in an HttpOnly cookie. Check the live account, device and destination at each use. Reopen saved connections after a restart or a fresh sign-in on the same browser.
4. Provide explicit ways to forget a connection and disconnect other devices. Keep member and staff credentials separate. Fail closed on stale accounts, changed endpoints, missing cookies or damaged ciphertext.
5. Test both runtimes with synthetic keys. Check expiry, account changes, failed saves, restart, revocation, database contents and response bodies. Never use a live provider key for these tests.

## How it works

The two checkboxes are independent. A seven-day fixed login is the existing default. A trusted login instead lasts 30 days since its last renewal, with a 90-day absolute cap. This longer option is for private devices used frequently for creative projects. A successful foreground visit or action can renew the cookie once a day. Background polling, loading model lists and checking a key leave the expiry unchanged. The database stores a hash of the sign-in token. Session expiry is enforced on the server.

The Models dialog stages a new key in memory. When a signed-in user checks **Remember key on this device** and saves, the server generates a random 256-bit device secret if needed. On the hosted edition this is a Secure, HttpOnly, SameSite=Strict host cookie. On the personal edition it is scoped to the loopback API path. Keep unrelated services off the same host because cookies are not port-isolated.

Each saved key gets a random ID. HKDF-SHA-256 derives a separate key from the device secret, record ID and account. AES-256-GCM authenticates the encrypted provider key and binds it to the record ID, account, device fingerprint, expiration and exact provider destination. The database contains the ciphertext, nonce, authentication tag and lookup metadata. Browser preferences contain the connection settings and opaque ID. The dialog checks that the browser returned the cookie and the record can be decrypted before replacing an existing connection.

The dialog uses a Web Lock across tabs to check the latest preferences, save and confirm the device cookie, write the new settings and clean up unused records in order. Browsers without Web Locks can use temporary keys. Each new encrypted record is pending for up to two minutes. It cannot authorize a model request until the browser confirms it. A failed settings write triggers cleanup. If the browser closes between confirmation and writing preferences, use **Forget all keys here** to remove inaccessible saved keys.

Remembered keys expire after 365 days. New saves and the device settings screen clear expired records. Sign-out invalidates the session and drops temporary keys. **Forget key** distinguishes successful deletion, a missing record and an inaccessible record. An inaccessible key keeps its local reference so the user can retry. **Forget all keys here** verifies the password and removes this account’s keys for the current device even when its preferences are gone. **Disconnect other devices** verifies the password and atomically invalidates other sign-ins and other browsers’ remembered records for that account. Previously started requests can still finish. Restoring an old database backup can also restore old records, so revoke any compromised credentials with the provider.

## Limits

A trusted browser is still required. The app server receives the key to contact the provider. A compromised application server or an attacker controlling an authenticated browser could still use it. The storage design protects against an isolated database or browser preference leak. Use a scoped key with a low spending limit. If exposure is suspected, revoke the key with the provider.

The design follows OWASP guidance on [authenticated encryption](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html) and [session lifetimes](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
