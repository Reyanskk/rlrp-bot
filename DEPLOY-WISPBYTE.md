# Deploying the RLRP bot to Wispbyte

Everything is in `discord-bot-deploy.zip` (no `.env`, no token, no `node_modules`).

## 1. Upload

1. Open <https://wispbyte.com/client> → **RLRP Bot** → **Files**.
2. Delete the old bot files so `index.js` ends up in the server root, not inside a folder.
3. Upload `discord-bot-deploy.zip`.
4. Right-click the zip → **Unarchive**.
5. Check that `index.js`, `config.js`, `package.json` sit at the top level.

## 2. Environment variables

**Startup → Server Configuration** (these survive file uploads):

| Name | Value |
| --- | --- |
| `DISCORD_TOKEN` | your bot token |
| `CLIENT_ID` | `1581324996112945356` |
| `GUILD_ID` | `1580961576800751699` |

## 3. Runtime

- Docker image: **Node 20** or newer
- Startup command:

```bash
npm ci --omit=dev && npm start
```

## 4. Start

**Console → Start**. A healthy start looks like:

```
Logged in as RLRP | Real Life Roleplay#5342
Registered 11 slash commands in RLRP | Real Life Roleplay🎄 (1580961576800751699)
```

Then try `/ping`, `/ranks`, and `/syncprefixes` in the server.

## Updating later

Upload the new `index.js` / `config.js` over the old ones (or re-upload the zip and unarchive), then **Restart**.

Only run one copy of the bot at a time — a local `npm start` plus the Wispbyte copy makes every command answer twice.

## Notes

- `/syncprefixes` and the automatic prefix refresh need **Server Members Intent** for a full-server sweep: Developer Portal → Bot → *Privileged Gateway Intents* → **Server Members Intent**. The bot starts fine without it and only sees members it has already met.
- **Change Nickname** is off for `@everyone`; the bot (and admins) set staff/bot nicknames.
- If the bot can't rename members: move its role above the staff roles in **Server Settings → Roles** (it is already at the top).
