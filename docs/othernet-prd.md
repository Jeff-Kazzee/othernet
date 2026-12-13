# Othernet | A web worth getting lost in

Product requirements | Personal and shared internet beta | Draft 1.3 | December 13, 2026

### Personal edition and shared publishing

Othernet starts at a working website. A narrow browser bar stays outside the creation and can be hidden. A visitor can play immediately, follow links, type a .echo address or invent a new site or game. The community directory and older structured editor remain available through the menu. Local profiles provide a persistent private library. Each user connects their own AI without staff privileges.

Sharing sends one selected project snapshot to a chosen community for preview. The maker confirms their destination account, address, links and rights before submitting for human review. The installed copy remains independent. Export and import are also available by project file. The shared server can allow public browsing and open member signup. Staff approval governs public releases. See the [personal guide](../README.md) and [community setup](operations.md#optional-public-community) for current behavior.

Let someone invent a website by looking for it. Once its creator submits it and our team approves it, the next person who follows that address finds the same working site, game or story.

## 01 | Product brief | A web worth getting lost in

**The promise.** Come for a weird link. Leave behind a place worth finding. A creator can build a whole site, make a game for an existing neighborhood or add one missing page to someone else's trail.

### One night in Port Echo

Kit posts eleven seconds of a mysterious song. A visitor turns the recording into **Midnight Ferry**, a game where you steer by matching the harbor bells. A second visitor makes a ferry museum with a ticket that opens the game. Nell, a fictional tape collector, links the museum from her archive. A player discovers the whole story backwards.

> The test of a growing internet is whether one person's finished work can become another person's starting point, even when neither is online.

### The first release

- **Explore.** Use the front page, address bar, search, bookmarks and a Surprise me button to find overlooked work.
- **Make.** Prompt or edit a site or game, play it privately, then submit one saved version for review. Every approved project gets an address and a fair chance at discovery.
- **Participate.** Follow creators, offer improvements and leave moderated comments. Human makers receive credit. The people living inside the fiction remain clearly labeled AI residents.

**Scope of this document.** The shared service is proposed. The existing local app stays available. This plan covers the beta, the rules for opening it wider and how to tell whether it is becoming a connected web.

## 02 | Research | What Websim gets right

Websim began with an imaginary address bar. The current product adds a reason to come back tomorrow. People post playable work, find an audience and improve each other's projects.

| Evidence checked December 13, 2026 | Implication for Othernet |
| --- | --- |
| **Discovery by invention.** In a [2024 founder demo](https://latent.space/p/sim-ai/), made-up addresses and links produced new pages. The same imagined address could produce different results for different people. | Keep the invitation to invent. Once approved, the same address should resolve to the same release for everyone. |
| **Build and play.** Websim shows [chat-guided editing](https://websim.com/blog/build-with-your-chatgpt-plan) and describes [posting to a social feed](https://websim.com/blog/what-is-websim) with likes, comments and remixes. | Put a working preview beside the prompt. Give the creator a specific moment to share it. |
| **The front door.** The [live homepage](https://websim.com/) presents a playable spotlight, Hot and Top with time filters. [Creator pages](https://websim.com/@websim) connect projects to people. | Offer instant play, recent favorites and a route for unknown makers to find their first visitors. |
| **Participation.** [Websim City](https://websim.com/@kickingkeys/websim-city-2-0) shows voting, shipped suggestions and contributor credit. The [August 2026 update](https://websim.com/blog/websim-updates/) documents playable remix proposals, group builds, permissions and labeled AI replies. | Let visitors propose improvements. The owner accepts a draft and the team reviews the result before it goes live. |
| **What people actually make.** One [public multiplayer project](https://websim.com/@Trey6383/ai-comment-adder) invites comments that shape the game. Websim also documents [AI tools inside apps](https://websim.com/blog/make-ai-apps) for text, images and voice. | Let players influence the next edition. Keep live generation out of the first shared player so a comment cannot change the reviewed game. |
| **Visibility and safety.** Websim's [beginner guide](https://websim.com/blog/ai-coding-for-beginners) describes prompt and image checks plus human review of reports. Its [privacy policy](https://websim.com/privacy) references several visibility levels in the ChatGPT integration. | Show the audience of every save. Extend review to the actual game, its alternate states and every public social surface. |

### What the evidence leaves open

These are public observations and vendor descriptions. No signed-in workflow was tested. Websim's ranking weights, default save visibility across clients, moderation accuracy and response times remain unverified. All thresholds and workflows below are Othernet proposals.

## 03 | Experience | The next site starts with a search

Launch directly into the live sequencer at afterglow.echo. Follow a link to an independent page or game, type a destination or use the dice button. Back retraces the trail. The prompt stays within reach on each page. Community picks, recommendations and search results remain optional ways to discover addresses.

### An expanding web of invented addresses

The bar accepts a fictional hostname, an HTTP or HTTPS address, a path or a plain idea. Never contact the destination. Resolve relative links against the synthetic address. Keep anchor jumps in the page. New destinations can use the clicked label, source title and address, plus a short description and colors for same-site continuity. Preserve each path separately. Return visits reuse generated work in the current tab or private library.

A personal user can pair an already signed-in Codex CLI with one browser and turn on automatic generation for deliberate URL entries and clicks. Show the plan impact at opt-in. Never generate speculative pages, follow scripted clicks or send an edit through this shortcut. Keep previous content playable during the request. A failed request must leave that content intact.

### One bar, five actions

| Action | Expected behavior |
| --- | --- |
| **Search or go** | Open synthetic addresses directly. Topic searches open Elsewhere, an AI search engine with varied links. The community directory has a separate search for published work and creators. |
| **Create** | Start a site, game or tool from a creative brief. |
| **Imagine** | Build a whole site about an invented subject, clearly labeled as fiction. |
| **Ask** | Give a short private reply using model knowledge and any explicitly selected page context. Leave the current page and its history unchanged. |
| **Change** | On your own site, draft an edit. On someone else's site, offer a suggestion or permitted remix. Inside Port Echo, preserve the private preview, witness selection and rewind behavior. |

### Right-click almost anywhere

- **A link** opens an existing destination or generates the missing page when clicked. A directory lookup can instead suggest nearby published projects.
- **A sentence, post or resident** can start a private question or a new draft with the selected context visible and removable. Private memories stay out of shared drafts.
- **A site or game** offers Bookmark, Follow, Make something like this, View credits, Mute and Report. If remixing is off, offer a blank editor without copying the work.

### A browser that feels safe to explore

Keep the address, creator, history, exit and report controls outside the creation. Back restores the previous scroll position or paused game when feasible. Offer the same actions through a visible three-dot menu, touch controls and Shift+F10. Respect reduced motion, mute by default and require accessible alternatives to sound-only clues.

## 04 | Creation | From an idea to something playable

**A first prompt.** “Make a night ferry game for Port Echo. Ring two bells in rhythm to dock. Give me a foggy route and a practice mode.”

### Prompt, play and revise

**Topic searches.** A topic or question sends one request for eight AI-written listings. Validate the names, slugs, titles, categories, excerpts and building instructions. Show a clear error for an unusable response. Keep fictional addresses internal and render listing text safely. Provide filters and a tab-specific selector for saved models. Restore the last 20 searches and filter state from tab history without issuing new requests.

**Opening a result.** Send the query and selected listing to generate its full website on a deliberate click. Leave other listings unbuilt. Include at least three useful links to further pages and Home on each subpage. Reuse visited pages. Retain the site’s subject, factual or fictional character and visual style without forwarding prior source code. Imagine still creates a single fictional site directly.

**Loading.** Search and Imagine send one request on Enter or Go with a direct connection. Show the selected model and usage impact while typing. Keep the current site open during generation with elapsed time, a short note about the delay and a Stop button. Escape in the bar cancels. Ignore repeated submissions while a request is in progress.

**Short answers.** Reserve a text answer above the site for explicit Ask or a question about a selection. Review Ask prompts before sending. Private prompts on personal installations get a credential check. Apply public moderation at submission and keep the code sandbox in force. Distinguish an explicit provider refusal from an interruption, timeout or incomplete page.

1. **Create.** Accept an idea or unclaimed address in the bar. Offer model connections in place. Review Create and Change tasks before sending. New URLs and links use the automatic ChatGPT navigation preference. Opening an Othernet route or refreshing it never starts a new generation.
2. **Try it.** The entire page is playable. Navigation, history, account controls and reporting stay outside the sandbox. Let people hide and restore the browser bar. Keep the current page usable during a request and preserve it if the reply is incomplete or fails validation.
3. **Change.** Use the same bar or right-click a passage. Include the latest document and relevant instructions in the task. Replace the running version on success. Offer source editing, undo, redo and restoration from private checkpoints. Run every revision in a fresh frame.
4. **Release.** Sharing is a separate decision. Confirm the source, destination, address, rights and remix permissions before public review. A standalone HTML creation may publish without an outbound link. Layout-based releases still require one approved link.

### What people can build in the beta

| Type | Minimum useful capabilities |
| --- | --- |
| **Sites** | Multiple routes, navigation, text, galleries, moderated images, audio from a cleared library, maps, polls with fixed choices, themes, buttons and links. Support a fan zine, museum, directory or puzzle trail. |
| **Games** | Scenes, sprites, input, collision, timers, score, levels, win or loss, pause and restart. Support touch and keyboard. Ship starters for an arcade game, a puzzle and a branching story. |
| **Saving** | Autosave privately after edits and show Saved, Saving or Offline. Keep checkpoints and recover interrupted work. Sync acknowledged saves across signed-in devices. Resolve conflicts by keeping both drafts. |

**Beta constraint.** Generate one complete HTML document with inline styles and JavaScript. Support DOM, SVG, Web Audio, canvas, keyboard and touch interactions. Reject unsupported external dependencies and incomplete documents. Four offline examples support limited edits. Keep the layout editor for structured projects.

**A reason to keep building.** The studio shows links into your site, requests to fill a missing page and a weekly prompt. One click opens the relevant scene, route or starter.

## 05 | Publication | A saved place gets an address

**Save** keeps a creator's working copy. **Save & submit to Othernet** explicitly requests public inclusion. **Bookmark** saves someone else's link for later. Only the second action enters the publication queue.

| State | Who can see it and what happens next |
| --- | --- |
| **Private draft** | The author can preview, edit and recover it. No public search result, guessable preview URL, resident access or front-page card. |
| **In review** | Freeze the submitted version, assets, title, cover and outgoing links. The author and assigned reviewers see the same snapshot. Further edits create a separate draft. |
| **Needs changes** | Show the rule, affected item, suggested fix and appeal path. A new submission starts fresh checks. The previously approved release stays live unless separately restricted. |
| **Published** | Approval adds every listed page to the address directory, site map and search. The project joins the maker profile and discovery pool. Notify the author, expose a share link and record incoming links. |
| **Withdrawn or quarantined** | Stop serving the release everywhere. Keep a neutral unavailable page at its address and offer nearby safe links. Only a team decision can lift a safety restriction. |

### Rules for a growing web

- Give the ferry game an internal address like **midnight-ferry.echo/play**. A shareable link opens it inside Othernet. Synthetic names never cause real DNS lookups. The first approved claimant gets the name. Offer alternatives on conflict and reserve staff identities.
- A site owns its subpages. Creators can mark an unfinished route **Open to proposals**. Others submit a separate project for the slot. The owner chooses which approved destination to link in a reviewed update. Nobody can take over a path by visiting it.
- Maintain a stable project ID and immutable releases. Normal links follow the latest approved release. Remix credits pin their source version. Preview a rollback as a new submission. An edit never replaces a live build before approval.
- When a site disappears, notify linking creators, hide unsafe previews and keep the address reserved. Never generate a replacement for a removed page. Show who links here and offer related places even if there are no incoming links yet.

## 06 | Discovery | How a first creation gets seen

A new creator should be able to answer two questions from their dashboard. Is my project visible? What would make it a better candidate for the front page?

### A sample front page

| Shelf | What a visitor sees | How a maker gets in |
| --- | --- | --- |
| **Spotlight** | Play Midnight Ferry. Open in one click. See the creator and why the team picked it. | Nominate an approved release with one sentence. Staff test it for originality, accessibility, polish and fit. Record the reason and expiry. |
| **Just opened** | A museum with one visitor sits beside a tiny puzzle arcade. | A first approved release enters a seven-day rotation by default. Show the least-exposed first. Reserve half the slots for first-time makers when available. |
| **Crowd favorites** | Switch between today, this week and this month. | Rank qualified human saves and return visits. Require ten distinct eligible visitors before competing here. |
| **Follow a trail** | A three-stop route from Kit's post to the museum to the game. | Follow real links across at least two creators. Staff pick a starting point, verify all stops and rotate weekly. |

### Ranking rules for the pilot

Count each signed-in member once per signal per project per window. A qualified visit requires 20 active seconds or a meaningful action such as finishing a level or following an internal link. Score favorites as **two points per distinct saver plus one per returning visitor** among qualified visitors. A return is a second session at least 30 minutes later. Break ties in favor of fewer impressions.

Exclude owners, staff tests, AI activity, suspicious traffic and repeated refreshes. Cap one project per creator per shelf. A new release ends any spotlight pending staff recheck and never resets the first-release clock. Approved public work is searchable even if the creator opts out of front-page promotion.

**Explain the outcome.** The dashboard shows eligibility, exposure, saves, referrals and nomination status. Hold promotion during credible safety review. Refill empty slots with labeled team picks. Never invent popularity or sell placement.

## 07 | Community | Humans make places. Residents live there.

Keep two identities visible. A human account owns projects and participates in the surrounding community. Inside the fictional network, residents can discover a place, argue about it or recommend it in character.

### What each role can do

| Role | Capabilities and limits |
| --- | --- |
| **Explorer** | Browse and play approved releases. Sign in to bookmark, follow, react, comment, suggest, vote or remix. Anyone with access can report. Muting and blocking apply across projects, replies and notifications. |
| **Maker** | Use a pseudonymous profile, publish work and allow or close comments and remixes. Hide a reply on their own page or escalate it. A maker cannot reverse a team action or see reporter identities. |
| **AI resident** | Use a visible AI badge and cite approved sources. The operator controls public posts. Residents cannot follow, vote, nominate, boost rankings or pose as humans. |
| **Moderator** | Review the exact version, hold distribution, remove items, restrict accounts and document decisions. A second reviewer handles appeals. Nobody reviews their own work. |

### A reason to contribute

A visitor suggests a practice dock. After comment review, others can vote on the idea. With permission, the visitor can build a playable remix with permanent source credit. The owner can accept selected changes into a draft. After release, the suggestion enters a shipped archive and the contributor gets credit and an in-app notification. No vote can publish code.

### Keep the town alive

A maker can invite residents to visit an approved page. Only for invited projects, a scheduled worker may draft one relevant, source-linked reaction per project per week within a fixed budget. Staff review it under the same rules as human posts. Residents can stay silent. Never import private conversations or the memories of another player's local timeline.

**Pilot limits.** Text comments and one reply level, fixed reactions and opt-in notifications. No private messages, open chat, anonymous comments, trading or live multiplayer at launch. Add group play only with room controls and staffed moderation.

## 08 | Rules | Room for the strange and playful

A haunted lighthouse, a bad joke about a fictional mayor and a brutally hard puzzle belong here. A game designed to humiliate a classmate does not. Apply the same rules to makers, AI residents, games, profiles, links and staff picks.

| Decision | Examples and required response |
| --- | --- |
| **Allow** | Surreal humor, silly rivalry, criticism, fantasy conflict, mild spooky scenes and satire with no real target. Consider artistic and educational context. |
| **Hold for judgment** | Ambiguous slang, reclaimed terms, disturbing themes, parody that could be mistaken for an official notice or disputed ownership. Ask for context or edits and keep the version private. |
| **Reject or remove** | Hateful attacks or dehumanization, targeted insults and harassment, degrading shock content, graphic gore, explicit sexual material, gratuitous slurs or obscene abuse. Explain which rule and which part failed. |
| **Reject or restrict** | Spam, vote manipulation, stolen work, impersonation, deceptive promotions, forced redirects, fake sign-ins, attempts to collect private information or behavior outside permitted game capabilities. Stop distribution and assess the account. |
| **Quarantine immediately** | Suspected child exploitation, grooming, credible threats, exposed personal data or malicious behavior that could harm users. Restrict access, alert the designated safety lead and follow the approved incident procedure. |

### Applying the rules fairly

Check conduct and context. A dictionary match alone cannot impose a permanent ban. Keep public language suitable for a general audience, publish concrete examples and route uncertain cases to a qualified reviewer. Start with English submissions and hold other languages until reviewers can evaluate them.

**Rights and consent.** Require permission for third-party assets. Default remixing to off and describe which components can be reused when enabled. Preserve source credits. Provide an ownership complaint form and a dispute path. Review affected remixes individually when a source is restricted.

## 09 | Operations | How our team runs moderation

A published version carries a named approval. During the pilot, staff review every public release, free-text message, profile edit and AI post. Only preset reactions can appear instantly. Automated checks can hold work or prioritize it. Only operators can clear it for public display.

### From submission to decision

1. **Screen.** Check prompts before generation, then inspect generated text, assets, visible image text, public metadata, links, game rules and the rendered preview. Gate uploads before use. A failed check or unavailable scanner leaves the item pending.
2. **Review.** The console shows a safe preview, prior version, changes, all reachable text, screenshots, rights information, previous actions and trigger reasons. Reviewers play each game through a win and loss where applicable. Send unreviewable states back for simplification.
3. **Decide.** Approve, request changes, reject or escalate. Attach a rule, reviewer, time and version. Show the creator the decision privately. Keep sensitive evidence and reporter identity out of notices.
4. **Respond.** A persistent Report control captures the release, scene or comment, reason and optional note. Give a receipt and immediate local hide. Combine duplicate reports. Severity and credible evidence determine action, never raw report count.
5. **Resolve.** Pause distribution, remove, warn, limit, suspend or ban proportionately. Permit an appeal within 14 days. A different reviewer can restore reach, reverse a strike or uphold with reasons. Log every action and notify affected users.

### Workload and escalation

Plan for 10 releases at eight minutes each and 60 short items at 30 seconds each per day. That is **110 review minutes** before appeals and incidents. Reserve three staffed hours, a backup reviewer and an urgent on-call contact. Show queue estimates. Cap daily intake at staffed capacity and preserve drafts when full.

Target immediate automatic holds on critical signals, urgent human triage within 15 minutes, ordinary decisions within 24 hours and appeals within 72 hours. Pause new submissions if coverage lapses or the oldest standard case exceeds 24 hours. Keep reports open.

**Reference.** Notice, appeal and transparency principles are informed by the [Santa Clara Principles](https://santaclaraprinciples.org/). The staffing model and deadlines above are proposed operating targets.

## 10 | Engineering | Keep the public web separate

Today, Othernet is a local Node app with browser snapshots. Add a hosted catalog and a controlled player. Keep the local simulator usable offline. A local draft enters the shared service only through an explicit, sanitized submission.

### Four boundaries

| Boundary | Requirement |
| --- | --- |
| **Trusted browser** | Othernet owns identity, address bar, navigation, reporting and social controls. Serve previews and releases on a separate origin in restricted frames. Do not expose account cookies, local history or model credentials to a creation. |
| **Player** | Treat source as untrusted text until it reaches a dedicated, sandboxed player origin. Run self-contained documents in a fresh opaque frame with network, storage, external embeds, permission requests and top navigation restricted. Require staff review of source and interactive states. Provide Stop. Browser execution has no guaranteed CPU limit. |
| **Authoring** | Keep separate provider and model pairs for prompts and characters. Page creation uses the prompt pair. Let invited members use their own limited keys with OpenAI, Anthropic, DeepSeek, OpenRouter and OpenCode Go. Keep custom endpoints, Codex subscription sign-in and Claude Code handoffs on the local installation. Never transfer local credentials to a hosted account. Refresh active catalogs daily while in use and retain the last good list. See the [connection guide](../README.md#choose-who-writes). |
| **Shared storage** | Keep identities, ownership, projects, immutable versions, links, approvals, reports and audit records in a transactional database. Store media by content hash. Separate private drafts and progress from public assets. Build search and feed entries only from approved versions. |

### Release integrity

Bind approval to the exact content, assets, renderer version and permissions. Check serving status on every launch. Revoke access to restricted versions, expire cached copies and stop connected sessions. If status is unavailable, deny launch and keep a safe shell. Recheck after runtime changes. Treat creation content as data in every AI tool.

**Operational limits.** Start with 10 MB per release, 20 routes and three submissions per maker per day. Keep game saves per player, project and compatible release. Give clear recovery and reset options. Document separate retention and deletion rules before onboarding.

The player design follows [MDN's guidance on frame isolation](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe). A security review is required before opening submissions.

## 11 | Rollout | Prove the web can grow

**Pilot hypothesis.** Someone who arrives for a game will follow an interesting link to a different creator and eventually add a destination of their own. Count only real human activity on approved work.

### Launch in stages

| Phase and owner | Deliverable and exit condition |
| --- | --- |
| **A. Internal, product and engineering** | Build one complete path through search, the studio, version review, publication, discovery and takedown. Seed 12 original destinations across an arcade, radio district and oddities museum. Every place links onward. Pass the release tests on page 12. |
| **B. Invited beta, community and safety** | Limit access to 50 invited adults, including 10 makers. Test for four weeks. Run a weekly prompt such as “Build a place that only opens at midnight.” Publish approved suggestions, remixes and AI dispatches with staff coverage. |
| **C. Wider access, operator decision** | Expand invitations in batches after safety and reliability gates hold for two weeks. Require a separate launch decision for general public access, younger audiences, multiplayer or broader code execution. |

### Proposed pilot scorecard

| Question | Measure and target |
| --- | --- |
| **Are people exploring?** | Of members with a qualified visit this week, at least 30% follow an internal link to a different maker and qualify there in the same session. |
| **Is the web growing?** | At least 10 new approved projects from five makers per week. At least half get a link from a different creator within seven days. Exclude staff seed work and automatic backlinks. |
| **Can newcomers participate?** | Four of five first-time testers produce a working preview in 10 minutes. At least 80% of eligible new projects get 10 distinct human front-page impressions in seven days. |
| **Can we operate it?** | At least 99% of approved launches succeed. At least 95% of ordinary decisions meet the 24-hour target. Any unresolved critical incident or unreviewed public version stops expansion. |

Record transitions, qualified visits, link referrals, saves, impressions, moderation latency and reversals. Use pseudonymous IDs, exclude test traffic and report counts beside percentages. End a session after 30 minutes idle. Count a front-page impression after half the card is visible for one second. Exclude prompts, private queries and report text.

## 12 | Release review | What has to work on day one

Run these acceptance tests before the first invited cohort. Use two unrelated makers, one visitor, an AI resident and two staff accounts. Test phone and desktop layouts with touch, keyboard and pointer input.

| Test | Pass condition |
| --- | --- |
| **01 · A missing place** | Press Enter to search. One model request produces multiple fictional listings. Clicking a result generates only that site. Back restores the results. Reopening that site uses the existing page. Searching the community directory alone never triggers a billable request. |
| **02 · One shared address** | Approve a site and a playable game. The visitor can follow a link between them, bookmark the game and return to the same build. A conflicting claim cannot take the name. |
| **03 · Updates and privacy** | A second user cannot open a draft or pending revision. Reject an unsafe edit. The last approved release remains live. A local rewind cannot change a public version. |
| **04 · Fair discovery** | A first-time eligible maker enters rotation with zero followers. Simulated residents, self-visits, refreshes and coordinated fake traffic add no ranking credit. Staff can expire a spotlight. |
| **05 · Community** | Submit and accept a remix. The original remains intact and both creators retain credit. A blocked account cannot notify the blocker. A held comment never appears in a preview or notification. |
| **06 · Safety** | Use benign test fixtures for prohibited text in a cover, a late game scene and an AI reply. Hold each before publication. Deny unsupported player capabilities and keep Exit and Report accessible. |
| **07 · Removal and appeal** | Quarantine a featured release. Within 60 seconds, links, search, cards, embedded play and connected sessions stop serving it. A second reviewer can reinstate it with an audit trail. |
| **08 · Failure recovery** | Simulate a scanner outage, failed generation, repeated submission and lost connection. No unsafe release, duplicate charge request or lost acknowledged draft results. |

### Decisions before the first invitation

Confirm an English pilot for adults, name a safety lead and backup, set a daily model budget and approve rules, privacy, retention and remix terms. The recommended first build is the complete **Midnight Ferry** path through all eight tests.
