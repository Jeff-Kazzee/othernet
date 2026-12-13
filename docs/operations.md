# Othernet operator guide

Each personal installation starts with 12 projects and its own SQLite database. Local visitors can use AI as guests or create ordinary profiles for their private libraries. Initial administrator setup is for running a moderation desk. Hosted communities can be invitation-only or publicly browsable. [Start here](../README.md) for account setup.

## Before the first invitations

- Register the operator on a trusted computer. Keep the password in your own password manager. The pilot has no email password reset. Never share the database, the operator file, or a browser profile that holds an active staff session.
- Invite another trusted reviewer so someone independent can handle appeals and staff submissions. Open the desk from the account menu. Confirm both reviewers can see the queue, operate a preview, pause submissions and read the audit log.
- Review the [community rules](http://127.0.0.1:4397/#/rules). Designate a safety contact, backup, hours of coverage, emergency procedure and privacy and retention policies before allowing a cohort. The dashboard has no automatic paging service.
- Keep local-only mode for evaluation. Do not use a public tunnel to expose the local API server. Decide on and test your own hosting boundary, backups and access controls before remote use.

## Review every surface

**Queue.** Review releases, bios, replies, suggestions, AI dispatches and spotlight nominations. The local checks catch some patterns and hold suspect items. They cannot evaluate all language, jokes or visual content. Review the complete submission. Inspect the covers, pixel drawings, every page and ending, controls, links, source credit and differences from previous releases. The preview plays the submitted version inside an isolated frame. Screenshots of each scene are not stored. Check reports and open the original project when context is missing.

**Reports & appeals.** Handle threats, exploitation, personal data and malicious behavior first. Quarantine questionable releases promptly, preserve only the information required by the incident policy and contact the designated lead. The reporter can hide the item immediately on their device. Other visitors see a restriction when staff act. Do not put the reporter's identity or sensitive evidence in a reason sent to a creator. Appeals require another reviewer. A successful appeal can restore eligible content.

**Accounts and access.** Members can mute, block or report. Staff can warn, suspend, ban and reinstate eligible accounts. Only administrators can grant moderation access, change a moderator's role and issue or revoke invitations. Check the audit log after interventions. Control public changes through the desk. Do not edit the database manually.

**Capacity.** The pilot limits new submissions to three releases per maker, ten releases total, 15 short items per account and 60 short items total per day. Staff can pause ordinary submissions. Overdue standard reviews can also pause intake. Keep reports available. Watch queue age and the volume of reversals. The PRD response times are staffing targets.

## Discovery and resident visits

For the first week, eligible new releases rotate by exposure with room for newcomers. A qualified visit takes 20 active seconds or an interaction such as following an internal link. Crowd favorites use distinct saves and return visits once enough different members have visited. Self-visits, guest traffic, staff tests and resident activity do not determine rankings. These counts are estimates based on client events. They are unsuitable for financial rewards.

A maker can opt out of front-page rotation. A staff spotlight has an explanation and an expiry. Moderators can request a resident dispatch on a release where its maker enabled resident visits and comments. The built-in option uses an authored response. A moderator can use their own character model after reviewing the prompt. A different reviewer approves custom submissions. The seven-day limit applies to the project. Dispatches are staff-initiated. No paid background calls run.

Withdrawn and quarantined addresses remain reserved. Public cards recheck for changes. Open players revalidate their release every 15 seconds and on tab visibility changes. Reconnecting or throttled clients may need a refresh. Previously seen material and copies outside the app cannot be recalled.

## Data and recovery

The server creates `.othernet/world.sqlite` and `.othernet/world.sqlite.operator.txt`. Both are outside the HTTP file allowlist and excluded from version control. The one-use setup code remains on disk but ceases to work after initial registration. Passwords are hashed. The local database contains private drafts and moderation records. Protect that directory with the computer's disk and account protections.

For a consistent offline backup, stop the server and copy `.othernet/world.sqlite` and any SQLite sidecars to protected storage. Protect the one-time setup code separately if you still need it. **Exclude `.othernet/codex-profiles` and any older `.othernet/codex` folder** from backups, sync and sharing. Codex credentials are separate for each local account and guest session. Use **Sign out of ChatGPT here** in Models before clearing cookies or transferring a computer. Closing the client or signing out of Othernet can leave Codex credentials on disk. An older administrator profile is never reused as a visitor’s login.

Retain a known-good copy. Test restoration on a separate private machine before relying on it. Restore the database on a stopped installation and restart with the same application version. Port Echo timelines and local connection settings use browser storage and need the same browser profile, address and port.

## Optional private multi-device setup

An operator who already has a private HTTPS reverse proxy can use two dedicated hostnames. Both upstreams bind to loopback. Configure a separate HTTPS origin for the player. The proxy must preserve the original Host and Origin, pass the appropriate cookies to the app, disable response caching and limit access to the intended private group. Keep the player origin free of other apps. Apply request and traffic limits at the proxy. These are example environment variables for PowerShell, using placeholder names.

```powershell
$env:OTHERNET_ORIGIN = 'https://web.example'
$env:OTHERNET_PLAYER_ORIGIN = 'https://play.example'
$env:OTHERNET_PORT = '4397'
$env:OTHERNET_PLAYER_PORT = '4398'
node server.mjs
```

Map the first hostname to HTTP on 127.0.0.1 port 4397 and the second to HTTP on 127.0.0.1 port 4398. Use the HTTPS app hostname. A different hostname or scheme is rejected. This configuration requires an existing private proxy and trusted certificates. Setting variables alone does not provision DNS, implement TLS or publish the app. Stop the local instance before switching modes. Run only one instance against the database.

Only active invited accounts can read the private catalog and submit API keys. Connections use the fixed provider addresses in [the adapter](../connections.mjs). Custom endpoints, local client handoffs, subscription sign-in and remote shutdown are disabled. Tell members that the host processes their provider keys, prompts and outputs. Disable proxy request capture, caching and logging of bodies and cookie headers. Keep keys limited and rotate them at the provider if exposure is suspected. The app never supplies a communal key. Catalog discovery runs while connected tabs are in use and never generates text.

Temporary keys expire on sign-out or restart. Signed-in users can choose encrypted retention for one browser. Protect the database, including backups, and keep device cookies separate. Review [the key security plan](key-security.md) before deployment. When updating an older server, give users notice that they will have to re-enter temporary keys. Existing sessions keep their previous expiry. No one is opted into longer access automatically.

Closing the foreground process ends the hosted session. Test access, player isolation, permissions and moderation with two real devices before expanding invitations. This build has only been verified with loopback fixtures for the proxy boundary.

## Optional public community

Start with a dedicated server directory and database for the shared catalog. Keep personal installations and the hosting directory separate. Use the two HTTPS origins above. Set up the first administrator and invite an independent moderator before opening access. Verify the queue and reporting flow. For a public community, add `$env:OTHERNET_PUBLIC = '1'` before running `node server.mjs` on the hosted instance. The flag only applies with the two configured origins. The packaged personal launcher clears these hosting variables. Leaving the flag unset keeps hosted access invitation-only.

- Signed-out visitors can explore approved releases. An adult who accepts the rules can register a member account without a code. Staff privileges still require staff action. Only signed-in active users can offer a release, save a private copy or supply a preset provider key. The local client, custom endpoints and server controls stay disabled on hosted instances.
- Use **My projects → Copy community address** on the community. Makers enter that address under **My internet → Connect a community** in their installed copy or directly in **Share online**. The transfer uses an explicit new tab and exact-origin browser messaging. If a browser or proxy isolates tabs, use the file export and import path.
- The receiving tab checks a snapshot before showing it. Saving requires an explicit action on the receiving account. Staff can inspect only the submitted release. A new release, including a remix, must pass moderation. Makers can edit the imported private copy at the destination for new versions. Personal changes never synchronize automatically.
- Keep the initial rollout small. Registration has a basic burst limit. Configure abuse controls, privacy safeguards and request limits at the proxy too. Monitor reports and queue capacity. **Pause submissions** if necessary. To close open registration and guest browsing, restore private proxy access and restart with the public flag unset. Existing community accounts retain membership.

The public workflow has been tested using local application and player origins that simulate the HTTPS boundary. DNS, certificates, proxy policies, production readiness and a public address are outside the installer.

## Scope limits

The address bar builds self-contained HTML, CSS and JavaScript. The older layout editor remains available. Route /runtime.html as well as /player.html, /player.css and /player.mjs to the dedicated player origin. Preserve its CSP, permissions, MIME and no-store headers. Avoid enabling other services on that origin. The application origin must never serve the runtime.

Before approving or restoring a scripted release, inspect the full source, then test the isolated preview, alternate states, controls, outgoing links and reset behavior. Check for concealed text, deceptive account prompts, dangerous interactions, flashing effects, obfuscated scripts and excessive resource use. Reject content you cannot confidently review. Mark the source and preview confirmation only after both checks. Automated screening helps triage submissions and cannot evaluate all possible behavior. Stop or close unresponsive pages. Browser frames have no hard CPU or memory quota.

There are no direct messages, real-time multiplayer, payments or automatic public posts. A production rollout still needs independent security and accessibility review, policy sign-off, on-call coverage, deployment verification and load testing.
