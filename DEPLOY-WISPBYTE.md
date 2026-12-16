# Deploying the RLRP bot

The code lives at **https://github.com/Reyanskk/rlrp-bot** (public).
Wispbyte pulls from it, so updates are just a `git push` — no more zip uploads.

## First-time Wispbyte setup (do once)

1. Open the server **RLRP Bot** → sidebar → **GitHub** (under *General*).
2. Fill in:
   - **Repository:** `https://github.com/Reyanskk/rlrp-bot.git`
   - **Branch:** `main`
   - **Authentication:** leave empty (public repo)
   - **Auto-update on startup:** ON
3. If the folder already has files: **Files → select all → Delete** first.
   (Startup variables are stored separately and survive this.)
4. Click **Clone**.
5. Confirm `index.js`, `config.js`, `package.json` are in the server root.

## Startup (set once)

**Startup / Server Configuration** variables:

| Name | Value |
| --- | --- |
| `DISCORD_TOKEN` | your bot token |
| `CLIENT_ID` | `1581324996112945356` |
| `GUILD_ID` | `1580961576800751699` |

Startup command:

```bash
[ -d node_modules/discord.js ] || npm ci --omit=dev; node index.js
```

Do **not** run `npm ci --omit=dev` on every start: it deletes and
re-downloads `node_modules` each restart, which pegs the free CPU quota for
minutes and hangs "Restarting…". Run `npm ci --omit=dev` by hand only after
`package.json` changes.

`Auto-update on startup` runs the pull before that command. If you turn it off,
use:

```bash
git pull --ff-only && ([ -d node_modules/discord.js ] || npm ci --omit=dev) && node index.js
```

## Updating later

Push to `main`:

```bash
git add -A && git commit -m "what changed" && git push
```

Then **Restart** the server (one click). To make it hands-off, add a
**Schedule** (sidebar → *Schedules*) that restarts every 6 hours — each restart
pulls the latest code.

## Troubleshooting

- **GitHub Unavailable** on the panel: the server's egg isn't GitHub-compatible.
  Tell me and we'll switch eggs/approach.
- **Commands answer twice**: a local `npm start` is still running on the Mac.
  Stop it and keep only the Wispbyte copy.
- **Token warnings (`Used disallowed intents`)**: the bot starts anyway without
  Server Members Intent; enable it in the Developer Portal for a full
  `/syncprefixes` sweep.
- **Never commit `.env`** — it is git-ignored. Secrets go in Wispbyte's Startup
  variables only.
