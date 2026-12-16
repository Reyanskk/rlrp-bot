# Discord Bot

A small starter bot built with [discord.js](https://discord.js.org/), for application ID `1581324996112945356`.

## Commands

> Every slash-command, button, modal, DM reply, AFK notice and auto-reply is sent as an **embed**. `rl!` replies stay plain text. The SSU hosted announcement is an embed too; its Member-role ping stays in the message content because mentions inside embeds do not notify.

- `/ping` — roundtrip and WebSocket latency
- `/help` — list the commands
- `/serverinfo` — server name, member count, owner, creation date
- `/addrole user:@member role:@role` — give a member a role *(requires Manage Roles)*
- `/removerole user:@member role:@role` — take a role away *(requires Manage Roles)*
- `/infract user:@member infraction:<type> reason:<why>` — applies the matching infraction role (verbal warning → staff termination). **Banned** and **Staff Termination** ban the user instead. **Staff Demotion** also drops the member one rank on the promotion ladder and updates their nickname prefix. Staff only; every infraction is posted to **#infractions**.
- `/promote user:@member [reason]` — move a staff member up one rank *(Owner / Developer / Community Manager)*
- `/demote user:@member [reason]` — move a staff member down one rank *(Owner / Developer / Community Manager)*
- `/setrank user:@member rank:<rank> [reason]` — set an exact staff rank *(Owner / Developer / Community Manager)*
- `/ranks` — show the staff promotion ladder and its prefixes
- `/syncprefixes` — re-apply the rank prefix to every staff member's nickname *(Owner / Developer / Community Manager / Manage Nicknames)*
- `/ssu votes:<number> [note]` — post a **Server Start-Up** vote in **#staff-sub-announcement**: pings the **Staff** role and adds a **Vote to start** button. Clicking again removes your vote; the message shows a live **“Expires in 30 minutes”** countdown, and when the goal is reached it pings every voter with **Join Up!** and closes the button. Votes expire after **30 minutes**. *(Owner role only)*

- `/version` — show the bot version, build commit, discord.js/Node versions, and uptime

- `/ticketpanel` — post the **Create Ticket** panel (Owner / Developer / Community Manager / Head Moderator)
- `/serverstats` — member, human/bot, staff, open ticket, and AFK counts
- `/loa request start:<date> end:<date> reason:<why>` — request a Leave of Absence *(staff)*. Managers get **Approve / Deny** buttons in **#loa-request**
- `/loa status` / `/loa cancel` — check or cancel your LOA
- `/quota view [user]` — weekly shift target, shift time, infractions, promotions, and demotions *(staff; managers can check anyone)*
- `/quota set hours:<n>` — change the weekly shift-hours target *(Owner / Developer / Community Manager / Head Administrator)*

### Text moderation commands

Prefix: **`rl!`**. These need the **Message Content Intent** enabled in the Developer Portal.

| Command | What it does |
| --- | --- |
| `rl!mute @user [reason]` | adds the Muted role |
| `rl!tempmute @user 30m [reason]` | muted role that lifts itself (auto-logs the expiry) |
| `rl!unmute @user` | removes Muted/Timeout and clears any Discord timeout |
| `rl!warn @user [reason]` | applies the next warning role (1 → 2 → 3) |
| `rl!clearwarns @user` | removes every warning role |
| `rl!timeout @user 10m [reason]` | Discord timeout (default 10m, max 28d) |
| `rl!kick @user [reason]` | kicks the member |
| `rl!ban @user [reason]` | bans the member |
| `rl!unban <user id> [reason]` | removes a ban by ID |
| `rl!purge 25` | deletes the last 25 messages (1–100) |
| `rl!slowmode 10s` / `rl!slowmode off` | channel slowmode |
| `rl!lock` / `rl!unlock` | blocks or allows @everyone from chatting in the channel |
| `rl!help` | lists these commands |

Every action is posted to **#infractions** with the moderator and reason. Only **Owner**, **Developer**, **Community Manager** and **Head Administrator** can use `rl!`, and the target must sit below the bot's highest role.

> Role commands only work for roles **below the bot's highest role**. Keeping the bot's role near the top of the role list avoids surprises.

## Permissions and safety

- `/addrole` and `/removerole` require **Manage Roles** by default.
- The bot mirrors Discord's role hierarchy, even though the bot itself outranks everyone:
  - a user can only assign or remove roles **below their own highest role**;
  - a user can't modify a member whose highest role is **above or equal to theirs**.
- The server owner bypasses those hierarchy checks.
- Admins can further restrict who sees the commands in **Server Settings → Integrations → your bot**. Those overrides are separate from the bot's own checks.

## Setup

1. **Get the bot token** — open the [Developer Portal](https://discord.com/developers/applications/1581324996112945356/bot) → *Bot* → *Reset Token* → copy it.
2. **Paste it into `.env`** (not `.env.example`):
   ```
   DISCORD_TOKEN=your-token-here
   ```
3. **Install and run**:
   ```bash
   npm install
   npm start
   ```
4. Invite the bot (if you haven't already) using the authorization link you generated, then try `/ping` in your server.

### Slash-command registration

Slash commands are registered per server: the bot registers them for every server it's in when it starts, and immediately when it's invited to a new one. `GUILD_ID` is set to your server for instant registration; clear it if you ever want commands registered globally instead.

## Deploying to Wispbyte (free, 24/7)

1. Sign up at [wispbyte.com/client](https://wispbyte.com/client) — Discord or email, no credit card.
2. Create a **Node.js** server and pick Node 20 or newer.
3. Upload `discord-bot-deploy.zip` (or deploy from Git).
4. Add these environment variables in the panel:
   - `DISCORD_TOKEN` — your bot token
   - `CLIENT_ID` — `1581324996112945356`
   - `GUILD_ID` — `1580961576800751699`
5. Set the install command to `npm ci --omit=dev`, then set the start command to `[ -d node_modules/discord.js ] || npm ci --omit=dev; node index.js`. Running `npm ci` on every restart wastes the free CPU quota — only install when dependencies change.
6. Start the server and wait for `Logged in as RLRP | Real Life Roleplay#5342` in the console.

> Stop any local copy of the bot before starting the hosted one — running two copies of the same token makes the bot answer every command twice.

## Promotion system

Ladder, bottom → top:

`Trial Moderator → Junior Moderator → Moderator → Senior Moderator → Head Moderator → Junior Administrator → Administrator → Senior Administrator → Head Administrator → Community Manager → Developer → Owner`

- `/promote` adds the next rank and removes the old one; `/demote` goes one step down; `/setrank` jumps to any rank.
- `/demote` from **Trial Moderator** removes the staff rank entirely.
- Only **Owner**, **Developer**, and **Community Manager** roles (or the server owner) can use these commands.
- Promotions are announced in **#promotions**; demotions (including a lower `/setrank`) are announced in **#infractions**. Both are logged in **#staff-logs**.
- The bot's role must stay above the staff ladder (it currently is).

## Rank prefixes

Each staff rank puts a short prefix in front of the member's nickname, e.g. `[SA] Alex`.

| Rank | Prefix |
| --- | --- |
| Trial Moderator | `TM` |
| Junior Moderator | `JM` |
| Moderator | `M` |
| Senior Moderator | `SM` |
| Head Moderator | `HM` |
| Junior Administrator | `JA` |
| Administrator | `ADM` |
| Senior Administrator | `SA` |
| Head Administrator | `HA` |
| Community Manager | `CM` |
| Developer | `DEV` |
| Owner | `OWN` |

- The prefix is applied automatically by `/promote`, `/demote`, `/setrank`, and the **Become Staff** button.
- It is also refreshed whenever a staff member runs any command, so hand-edited roles catch up on their next interaction.
- Demoting out of staff removes the prefix and restores the plain nickname.
- Bot accounts get `[BOT]` in front of their name.
- `/syncprefixes` sweeps the whole server at once.
- Keep a nickname under 32 characters; anything longer is trimmed to fit.

> For a full-server sweep and automatic updates when roles are edited by hand, enable **Server Members Intent** in the [Developer Portal](https://discord.com/developers/applications/1581324996112945356/bot) → *Bot* → *Privileged Gateway Intents*. The bot starts without it, but can only see members it has already met.

> The `rl!` prefix commands need **Message Content Intent** on the same page. Without it the bot still runs — slash commands keep working — but it can't read message text, so `rl!` commands are ignored (the console prints a warning at startup).

## Nicknames

**Change Nickname** is turned off for `@everyone` and every non-admin role, so members can't rename themselves — only the bot (and admins) can set nicknames. This keeps rank prefixes intact.

> Administrator roles (and Discord's server owner) always bypass permission checks, so they can still rename themselves.

## Staff applications

The **#become-staff** channel has a **Become Staff** button. Clicking it opens an application form (age, timezone, experience, why you want the role, availability) instead of handing out roles instantly.

- Submissions are posted in **📋・staff-applications**, visible only to **Owner**, **Developer**, **Community Manager**, and **Head Administrator**.
- Managers press **Accept** (adds **Staff** + **Trial Moderator**, sets the `[TM]` prefix, DMs the applicant) or **Deny** (asks for a reason, DMs it to the applicant).
- A denied applicant can reapply after **7 days**; one pending application per member.
- Every decision is logged to **#staff-logs**; state is saved to `data/applications.json`.

## Auto-replies

When someone posts a message that is just **`code`** (case doesn't matter, `code?` / `Code!` work too), the bot replies with an embed containing the Emergency Hamburg private server code:

> 🚨 **Emergency Hamburg private server code:** `rd0ev5ei`
> Jump in and join the crew!

Limited to one reply per channel every 10 seconds. Edit the trigger or the text in `config.js` → `AUTO_REPLIES`.

## AFK

- `.afk` or `.afk <reason>` — marks you away (e.g. `.afk eating dinner`)
- Anyone who **@mentions** you or **replies** to one of your messages gets:
  > 😴 @you has been AFK for **42 min** — eating dinner.
- Your next message clears it and the bot replies with how long you were gone
- AFK state is saved to `data/afk.json`, so restarts don't wipe it

## Support tickets

The panel is in **#🎫・create-a-ticket** (under the **🎫・Tickets** category).

1. A member clicks **Create Ticket** and fills in the reason modal.
2. The bot creates a private channel `ticket-0001-username` under the category — visible only to the member, **Staff**, and the bot.
3. **Claim** is limited to **Owner**, **Developer**, **Community Manager**, and **Head Moderator**; the claimer is added to the channel and shown on the ticket embed.
4. **Close** (staff or the ticket owner) asks for confirmation, saves a `.txt` transcript to **#staff-logs**, then deletes the channel after 4 seconds.

Details:

- One open ticket per member — clicking again points them at their existing channel.
- Ticket numbers and open tickets are saved to `data/tickets.json`, so restarts keep the count.
- `/ticketpanel` re-posts the panel (claim roles only).
- Staff can talk in the panel channel; @everyone is read-only there.

## Staff shifts

Trident-style shift tracking with the **🟢 On Shift** and **🟡 On Break** roles.

| Command | What it does |
| --- | --- |
| `/shift manage` | private panel with **Start shift**, **Break / End break**, **End shift** *(staff)* |
| `/shift active` | who is on shift right now, their timer, and break state *(staff)* |
| `/shift leaderboard` | weekly quota leaderboard — staff ranked by shift time this week with ✅ met / time left *(staff)* |
| `/shift stats [user]` | total time, finished shifts, current status |
| `/shift admin user action:<start/break/end>` | manage somebody else's shift (Owner / Developer / Community Manager / Head Moderator) |

- Clocking in adds **🟢 On Shift**; going on break swaps it for **🟡 On Break**; clocking out removes both.
- Break time is subtracted from the shift total.
- Every start, break on/off, and end is logged to **🕐・shift-logs** with the duration.
- Active shifts and history are saved to `data/shifts.json`, so restarts keep timers running.
- `/serverstats` shows open tickets and AFK; shift totals appear in `/shift stats`.
- Staff on an approved LOA can't clock in until it ends.

## Leave of Absence

1. A staff member runs `/loa request end:2026-12-27 reason:...` (dates use `YYYY-MM-DD`; `start` defaults to today).
2. The request is posted in **#🟥・loa-request** with **Approve / Deny** buttons.
3. Approving adds the **On LOA** role, ends any active shift, and DMs the member; denying asks for a reason and DMs it.
4. The role is removed automatically at the end date, and the member gets a "welcome back" DM. `/loa cancel` ends it early.
5. Active LOAs are re-synced every 5 minutes, on startup, and when a member rejoins — if the **On LOA** role goes missing, it is added back.

LOAs can be up to 180 days. Requests and active leaves are saved to `data/loa.json`, so restarts keep them.

## Weekly quota

`/quota` shows the current week (Monday 00:00 UTC → Sunday) for a staff member:

- shift time vs. the weekly target (default **3h**, set with `/quota set hours:<n>`)
- shifts completed
- infractions issued (`/infract` and `rl!mute`/`warn`/`timeout`/`kick`/`ban`)
- promotions and demotions handled

Managers can check anyone with `/quota view user:@member`; everyone can check their own. Activity is stored in `data/activity.json` (last 120 days), the target in `data/quotas.json`.

## Emergency Hamburg updates

**#📢・emergency-hamburg** sits under the Information category and is locked — `@everyone` can read it, but only Staff, the bot, and webhooks can post.

To mirror the official Emergency Hamburg Discord's announcements into it:

1. In the Emergency Hamburg server, right-click their **announcement** channel → **Follow Channel**.
2. Choose **RLRP | Real Life Roleplay** as the server and **#📢・emergency-hamburg** as the channel.
3. Confirm — every announcement they publish is crossposted automatically.

You need **Manage Webhooks** in RLRP to do the follow. If their channel is a normal text channel (not Announcement), someone with access there would need to relay updates manually.

## Notes

- Your invite link uses `permissions=8`, which is **Administrator** — the bot gets every permission. You can regenerate the link with only the permissions you need later.
- Never commit or share `.env`; it contains the bot token. `.gitignore` already excludes it.
