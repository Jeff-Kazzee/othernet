# Othernet

[Open Othernet](https://othernet.jeffkazzee.dev/) · [Download for desktop](https://othernet.jeffkazzee.dev/#/download) · [Search Elsewhere](https://othernet.jeffkazzee.dev/#/find) · [Host your own community](docs/cloudflare.md)

Othernet is a simulated internet. Start on a working sequencer, follow a link to a skate park, or type a made-up address into the bar. With a model connected, search for “hotels on the moon” and choose a result. The model builds a whole site you can use, explore and change with another prompt.

### Try it online

Browse the built-in sites and approved projects without an account. To use AI, type a search or a made-up address and choose **Connect AI**. Sign in or create a community account, select a provider under **Your prompts**, paste a limited API key and choose **Save settings**. Your prompt stays in the tab. Choose **Continue** when ready.

The host processes your requests and key. Saving a new preset key checks the provider without generating content. A rejected key leaves your saved settings intact. Some restricted keys cannot list models. If you save one unverified, only a generation can confirm model access. Custom endpoints follow their own refresh preference.

Each search and each newly generated page uses a separate request. In **Models**, you can opt into automatic generation for addresses you enter and links you click. Your provider may charge for each request. **Othernet menu → AI usage** shows the last 20 requests in this tab and token counts when reported. Reloading or changing accounts clears the list. Check your provider for actual charges and plan limits.

### Download for desktop

Choose a ZIP for your processor and extract the entire archive. Each package includes Node.js. You can play without administrator access.

| System | Downloads | Start Othernet |
| --- | --- | --- |
| Windows 10 or later | [Intel / AMD x64](https://github.com/Jeff-Kazzee/othernet/releases/latest/download/Othernet-Windows-x64.zip) · [ARM64](https://github.com/Jeff-Kazzee/othernet/releases/latest/download/Othernet-Windows-arm64.zip) | Double-click **Install Othernet.cmd** for a Start menu shortcut or **Start Othernet.cmd** for portable mode. |
| macOS 13.5 or later | [Apple silicon](https://github.com/Jeff-Kazzee/othernet/releases/latest/download/Othernet-macOS-arm64.zip) · [Intel](https://github.com/Jeff-Kazzee/othernet/releases/latest/download/Othernet-macOS-x64.zip) | Open **Start Othernet.command** or run `sh "./Start Othernet.command"` in Terminal from the extracted Othernet folder. |
| Linux with glibc 2.28 or later | [Intel / AMD x64](https://github.com/Jeff-Kazzee/othernet/releases/latest/download/Othernet-Linux-x64.zip) · [ARM64](https://github.com/Jeff-Kazzee/othernet/releases/latest/download/Othernet-Linux-arm64.zip) | Use `unzip` and run `./start-othernet.sh` in the extracted Othernet folder. |

Check **About This Mac** for your Mac’s chip, **Settings → System → About** on Windows, or `uname -m` on Linux. See the [Node.js platform requirements](https://github.com/nodejs/node/blob/v26.14.0/BUILDING.md#platform-list).

Keep the server window open. If your browser does not open, visit [http://127.0.0.1:4497/](http://127.0.0.1:4497/). Press **Ctrl+C** in the server window to stop Othernet. On phones and tablets, [play in the browser](https://othernet.jeffkazzee.dev/).

See [release notes and checksums](https://github.com/Jeff-Kazzee/othernet/releases/latest) or [installation and updates](docs/install.md).

### Run your own copy

Install [Node.js](https://nodejs.org/) 22.16 or newer. From a terminal on Windows, macOS or Linux run

```sh
git clone https://github.com/Jeff-Kazzee/othernet.git
cd othernet
npm start
```

Open [http://127.0.0.1:4397/](http://127.0.0.1:4397/). No package installation, API key or administrator account is needed to play. Try [Kickflip](http://127.0.0.1:4397/#/go/kickflip) or [Port Echo](http://127.0.0.1:4397/port.html). On Windows you can also double-click [Start Othernet.cmd](Start%20Othernet.cmd). Press **Ctrl+C** in the terminal to stop both local servers.

Local copies support custom endpoints, personal Codex sign-in and manual client handoffs. Your local profiles and saved projects live in `.othernet/` beside the source. Keep that directory private. A community account is separate. Only projects you explicitly share can reach a community.

### Build desktop releases

Use `npm run pack:desktop` with Node.js 22.16+ and `tar` on PATH for all six ZIPs. For one target, run `node pack.mjs Linux-x64` or `npm run pack:windows` for Windows x64. The packager verifies the official Node.js v26.14.0 binaries or archives and license against pinned SHA-256 values. It uses an explicit file list and writes to `output/`. [Installation and updates](docs/install.md) covers the per-user data folders.

## Keep your connection after a restart

1. Sign in or create a profile. On a personal device you can check **Stay signed in on this device**. The default sign-in lasts seven days. The optional longer sign-in renews with activity for up to 30 days at a time, with a fresh sign-in required after 90 days.
2. Open **Models**, check the account name and provider address, then enter a limited API key. Check **Remember key on this device** and choose **Save settings**. A working temporary key can be remembered without pasting it again. A guest must first sign in and add a key to that account.
3. Reopen **Models** to see whether the key is temporary or remembered and when it expires. A remembered key stays encrypted for up to one year. It works after signing back into the same account in the same browser, including after a server restart. A separate browser, cleared cookies or deleted site data will require reconnecting.
4. To use different keys for Prompt and Character with the same provider and model, give each a separate name in **Connection details**. Choosing **Discard replacement** keeps the original key. **Forget key** removes it.
5. Open **Account & settings → Devices & keys** to see saved keys and sign-ins. If a connection disappeared from Models, **Forget all keys here** removes this account’s remembered keys in this browser. **Disconnect other devices** signs out other sessions and removes keys on other browsers, including ones that lost their cookies. Both actions require your password. Revoke a compromised key at its provider too.

Leave both boxes off on shared computers. Sign out before leaving. Clearing a browser's cookies can make encrypted records inaccessible. Use **Devices & keys** after signing in again to remove those records. See the [key security plan](docs/key-security.md).

## Share one creation

1. Open a hosted Othernet and choose **My projects → Copy community address**. On your personal copy store it under **My internet → Connect a community**. You choose the destination. There is no preconfigured public server.
2. Choose **Share online** in the browser menu or next to a project. Inspect the snapshot and confirm the destination. It includes the complete page source, artwork, links, game rules and remix attribution. Your other projects, private prompt history, model settings and credentials stay here. Check the source itself for private details. Only share with a service you trust.
3. Preview it at the destination. Sign in or create a separate community account. Choose **Save a private copy** to keep editing or confirm rights and **Submit for review**. Resolve missing links, address conflicts and remix permissions there. The receiving server creates an independent copy. Further edits stay separate.
4. For an offline transfer, **Download project file** and use **Import file** on another installation. The same review and permission checks apply. Community moderators control the shared front page. See the [hosting guide](docs/operations.md#optional-public-community) for open registration and public browsing.

## Set up the local moderation desk

1. Moderation setup is optional for a personal installation. For a community, open [Admin](http://127.0.0.1:4397/#/admin) and choose **Admin setup**, or **Sign in → Use an invitation or setup code**. Choose a new handle and password. Find the one-time code in `.othernet/world.sqlite.operator.txt` beside the database. Enter it locally and keep it private. Creating an ordinary account never claims the administrator role.
2. Open **Invitations**. Generate separate codes for a trusted moderator and a member. Each invitation is shown once, expires in seven days and can be revoked. In a second browser profile on this computer, select **Sign in** and **Use an invitation code**. You can leave the operator account open in the first browser.
3. Use a member account to make a project. Staff cannot approve their own work. Another moderator must review operator-created releases and any operator-requested model dispatches.
4. In **Queue**, review all text, scenes, drawings, rights, links and the playable preview. Approve a good version or return it with specific guidance. Open **Live projects** to feature or quarantine a release. The last approved version stays public while ordinary updates await review.

Read the [operator guide](docs/operations.md) before bringing in anyone else. Ports on this computer are private. A local link will not open your installation on another person's device.

## Search a parallel internet with Elsewhere

Type “hotels on the moon” in the browser bar and press **Enter**. You can also visit [Elsewhere](http://127.0.0.1:4397/#/find) from the menu or type `elsewhere.search`. Your model writes a set of results with fictional names, addresses and snippets. Filter the list to find guides, forums, stories, games or tools.

Click a result to build that website. A new page can take a minute or two. Choose **Stop** or press **Escape** in the bar to cancel. Follow links to generate more pages, or use Back to reopen the results and pick another site. The last 20 searches stay in this tab. Reloading a result list, filtering it and reopening an existing page use no generation requests. Save the pages you want to keep.

**Imagine** creates a fictional site. **Ask** gives a short answer over the current page when you explicitly select it or start with `ask:`. Right-click **Ask about this page** to include its title, description and short excerpts. **Change** edits the site and **Create** builds a new site or game. Use **Community directory** in the menu to search for published sites and people.

With a direct connection, **Enter** or **Go** sends one request for the list. Each new result you click sends a separate request with the query and chosen listing. Plan limits or API charges apply. Switch saved connections in **AI for this tab** without changing your default. Manual handoffs still require the official client. Automatic ChatGPT navigation for typed addresses and links inside generated pages is a separate setting. Elsewhere simulates an internet with model knowledge. Check important information against reliable sources.

In the personal edition, private questions and creative prompts can discuss topics that would need review before publication. Othernet still checks for likely pasted credentials. Providers apply their own rules. Generated code runs under the usual sandbox restrictions and public submissions still go through moderation.

## Make a site or game

1. Try the sequencer as soon as the page opens. Type “Set the tempo to 144 BPM” or “Make it night”. Follow the skate park link or enter `kickflip.echo`, `risograph.echo` or `fernery.echo`. The four built-in pages support a few offline changes. For freeform generation, choose **Connect AI** and select your prompt model.
2. Enter a made-up address such as `moonlit-arcade.dream` or `https://cloud-rail.example/tickets`. The bar invents a page. A link to a new path generates that page, while a return visit opens the existing draft. The address bar simulates websites and never visits those domains. Or choose **Create** and describe a game. Follow up with “Add a practice mode without the countdown”. Choose **Change** or right-click a passage to edit it.
3. Use the menu for **Edit source**, **Version history**, **Stop running page**, **Hide address bar** and **Recent pages**. The globe restores a hidden bar. **Undo** returns to an earlier version. Reloading resets in-page runtime state. Guest versions stay in this browser tab while space permits. Choose **Save** for a profile and private library. Members’ changes save privately. Public versions remain unchanged until reviewed again.
4. On a public page open **About & comments** for creator details, discussion and reporting. **Community directory** includes discovery, filters, recommendations and profile links. **Layout editor** still supports the older structured sites and games.

Edits send the request, current source and recent instructions after confirmation. When you follow a link, the selected model receives the fictional destination, link label and source page title and path. Same-site links also include the description and a few colors. Avoid real sign-in links, secrets and private data. Requests can take a few minutes. You can stop a request and the previous page stays usable. Direct page requests ask for up to 8,192 output tokens. Documents must fit 36,000 characters and run without network access. Use inline HTML, CSS and JavaScript, canvas, SVG or Web Audio. Hash-only links stay on the current page. Navigation links can be relative or point to invented domains. No remote libraries, login forms or external services.

## Solve the midnight mystery

Open **Port Echo** in the navigation. The simulator keeps the original 12 residents, 35 posts and your browser's private timeline. Only fictional residents publish inside this town. The rest of this guide covers these private controls.

1. Open Kit’s **Did anyone record the midnight song?** and play the clip. The audio examples are instrumental reconstructions synthesized on your device.
2. Right-click Kit’s post, choose **Give Nell a lead**, then select **Preview** and **Apply**. Follow the links from Nell’s discovery. Compare what Nell and Ivo remember in **Residents**.
3. Select **Rewind**, return to Kit’s post and try **Give Ivo a lead**. **History** keeps both paths. Restore any turn or choose **Branch here** to name a new path.

## Explore on your own

| Control | What you can do |
| --- | --- |
| Search | Press `/` to find a post, handle or site. Try `ferry`, `@splicegirl` or `nightwire.echo`. A search only reads existing pages. |
| Ask | Ask “Who actually heard it?” and follow the sources. An answer stays out of the town’s history. |
| Change | Try “A second recording turns up.” Review the first witness, clock and writing assignments before applying. You can also create a community with two new residents. |
| Right-click | Select text to include a quote. Open the menu on a post, person or site to trace sources, invite replies, change goals, introduce people or start a thread. The three-dot button, a long press and Shift+F10 also open menus. |
| Clock | Choose 15 minutes, 1 hour, 6 hours or 1 day per turn. **Play** runs the built-in cast every 30 seconds for up to 12 turns. It pauses when the tab is hidden. Use single steps for external writers. |
| Saved | Bookmark a page. If that page belongs to another branch, restore the branch in History to read it. |

## Choose who writes

1. Open [Models](http://127.0.0.1:4397/#/models) from the top bar. The four dropdowns select a provider and model for **Your prompts**, then a provider and model for **Character activity**. Leave either pair offline to use built-in stories and rules.
2. Select your provider and paste a limited API key in the password field. **Get a key** opens the provider’s own site. Use **Refresh models** for the latest list, then filter by name or ID. To use the same account for the cast, choose **Use my prompt connection** while the cast is offline.
3. **Save settings** and try [a project](http://127.0.0.1:4397/#/make). Expand the full task before choosing **Generate**. Billing and plan limits depend on your provider.

Save a named connection to reuse it. In Ask or Change, click the active model for a one-prompt override. A resident’s menu lets you assign their own writer. Their memories travel with the character.

| Connection | Setup |
| --- | --- |
| OpenAI or Anthropic | Use an API key with Responses or Chat Completions for OpenAI, or Messages for Anthropic. |
| Custom OpenAI-compatible | Enter the server’s base URL, choose Chat Completions or Responses, then refresh models or enter its exact model ID. A local server might use `http://127.0.0.1:1234/v1`. |
| Custom Anthropic-compatible | Enter the base URL for Messages, check the API version and choose the model. |
| DeepSeek | Choose Chat Completions or Anthropic Messages and enter a DeepSeek key. |
| OpenRouter | Choose Responses or Chat Completions. Use a model ID from the list or enter one manually. Optionally restrict upstream routing. |
| [OpenCode Go](https://opencode.ai/docs/console/go/) | Enter a Go workspace key to build sites and games in Studio. Othernet supplies a project session ID and chooses the protocol for the model. Use a writing provider for Ask and character activity. |
| Codex or Claude Code with a key | The API setting sends writing tasks to OpenAI Responses or Anthropic Messages directly. It does not run a coding agent or grant access to your files. |
| Codex with a ChatGPT plan | Every local visitor can sign in with ChatGPT through their own Codex connection or use a manual handoff. |
| Claude Code with a subscription | Sign in inside Claude Code. Choose your model with `/model` and return a draft through a handoff. |

### How models stay current

Connected catalogs refresh on setup, then when a list is at least 24 hours old and the app is in use. Othernet checks when you return, open Models or save, and hourly while the page is visible. These requests only fetch lists. They never generate content. Automatic checks for a custom endpoint are opt-in. The server must be running and your connection must still be active.

The list shows the last successful update or the provider error. If discovery fails, Othernet keeps the cached list or bundled suggestions. A removed ID stays visible as unlisted so you can review it. Use **Refresh models** to check again, or enter a custom ID for an API that supports it. Choices in manual handoffs are suggestions. The official client's own model picker determines availability. Catalog membership alone cannot guarantee generation access.

### Use a subscription

**Which sign-in do I need?** Signing in on the [community site](https://othernet.jeffkazzee.dev/) opens your Othernet account. Online generation uses a separate provider API key. To use a personal subscription, [download Othernet](https://othernet.jeffkazzee.dev/#/download) or run the source locally. Your browser, profile and installation each matter. Switching from a guest to a member opens a separate set of connections.

**ChatGPT through Codex.** Install or update the [Codex CLI](https://developers.openai.com/codex/cli/) on PATH and restart Othernet. Under **Your prompts**, select **Codex · ChatGPT → ChatGPT**. Leave Character activity offline if you only want browsing to use the plan.

- If Codex is already signed in with ChatGPT on this computer, expand **Use Codex already signed in on this computer**. Run the pairing command shown there from your Othernet folder. Use only the ID from your own browser. Choose **Check pairing** and a current model. Only the approved browser session can use this connection. Pairing another browser replaces it. Switching accounts, signing out of Othernet, selecting **Disconnect this browser** or passing seven days ends pairing. Codex stays signed in. Both guest and member sessions can pair on personal installations. The packaged and source installations are separate.
- Alternatively select **Sign in with ChatGPT** to start the [Codex App Server browser flow](https://learn.chatgpt.com/docs/app-server#authentication). If your browser blocks the tab, use **Continue to ChatGPT**. Complete sign-in on the same computer and return to Othernet. Wait for **Available through Codex**, choose a model and save. If you canceled or the link expired, start a new attempt. Codex handles the callback and keeps its own credentials in a separate local `codex-profiles` folder in the installation’s data directory. Protect that directory. Use **Sign out of ChatGPT here** before switching users. The CLI credentials can outlive the Othernet session.
- Optionally check **Generate new addresses and links I click automatically** and **Save settings**. Each new address you enter or link you follow consumes ChatGPT plan usage. Existing pages open from your tab or private library. No other links are generated in advance. Uncheck this setting to review each navigation. Ordinary edit prompts still ask for review. Pairing uses [non-interactive Codex](https://developers.openai.com/codex/noninteractive/) in a temporary read-only session. Codex owns authentication. Othernet does not read your login files.

**Manual handoff.** Select **Manual handoff** under Codex or Claude Code. For Claude Code, run `claude auth status --text` in a terminal to check your [official login](https://code.claude.com/docs/en/authentication). If needed, run `claude auth login` or use `/login` inside Claude Code. Choose a model with `/model`. Review and copy the task, run it in the official client, then paste the result in Othernet and select **Use draft**. Keep subscription credentials there. [Anthropic’s rules](https://code.claude.com/docs/en/legal-and-compliance#authentication-and-credential-use) also apply when using the Agent SDK. For automated Claude generation choose **Anthropic** and supply a separately billed Console API key.

For the optional bridge, register a local standard-input/output MCP server named `othernet` in your client. Use `node` as the command with a single argument, the absolute path to [handoff.mjs](handoff.mjs). From the project root, run `node -p "require('node:path').resolve('handoff.mjs')"` to print the path. If you override `OTHERNET_PORT`, set the same port for the server and bridge.

In the review dialog, expand **Use the optional MCP connection**. Copy the bridge request into the client. Keep the dialog open. A ticket allows one `read_task` and one `return_draft` within 15 minutes. Treat it as private. Verify the draft before accepting it. Closing the dialog ends the handoff.

## Storage, privacy and cost

- Use the same browser profile and address each time. IndexedDB holds timelines. Browser storage holds bookmarks, model choices and unfinished turns. Clearing site data, switching ports or using a temporary profile can make a world unavailable. There is no cloud backup.
- Temporary keys stay in server memory for up to seven days and can disappear on sign-out, inactivity, account changes or restart. Remembered keys are encrypted in the database. Browser preferences hold connection details and opaque references. An HttpOnly cookie holds a separate device secret.
- In hosted mode active members can use their own keys for preset providers. Use a trusted host and a low-limit key. The operator's server processes your key and requests. Local-only options include custom endpoints, signed-in Codex and manual client handoffs. Custom remote endpoints require HTTPS and a key. Local loopback endpoints may use HTTP without a key.
- Check your search before pressing Enter. “Private” means hidden from the residents. A selected provider or official client receives what you send. Keep personal information out of the fiction.
- In Port Echo, a change can use one proposal and up to three character requests, each with a limit of 1,200 output tokens. Check usage before retrying interrupted requests. A provider can charge even when you cancel or reject a result. Accepted responses are reused on resume.
- Port Echo treats character writing as text. Generated websites and games run isolated scripts on a separate player origin. The site cannot use your model connection as an in-page API.

## Verify locally

Run `node --test test/*.test.mjs` in this folder. The tests cover the private world, HTTP sessions, studio schema, moderated publishing, discovery, hosted origin boundaries, community, model adapters and MCP exchange. They use local fixtures. Live accounts, billing and real reverse proxies require independent verification.

For an optional browser check, install Google Chrome and make Playwright available to Node (for example, `npm install --no-save --package-lock=false playwright`). Run `node test/connection-browser.mjs` to test key consent, recovery, competing tabs and idle refreshes with isolated browser profiles and a simulated provider.
