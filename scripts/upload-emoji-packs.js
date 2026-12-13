require('dotenv').config();

const fs = require('node:fs');

const PACK_URLS = [
  'https://emoji.gg/pack/364889-cat-memes',
  'https://emoji.gg/pack/344651-pepefroggy',
];

const token = process.env.DISCORD_TOKEN;
const guildId = process.env.GUILD_ID;

if (!token) {
  console.error('Missing DISCORD_TOKEN in .env');
  process.exit(1);
}
if (!guildId) {
  console.error('Missing GUILD_ID in .env (right-click the server → Copy Server ID)');
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getPackEmojiUrls(packUrl) {
  const res = await fetch(`https://r.jina.ai/${packUrl}`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) throw new Error(`Reader returned ${res.status} for ${packUrl}`);

  const text = await res.text();
  for (const line of text.split('\n')) {
    const matches = [
      ...new Set(
        line.match(/https?:\/\/cdn3\.emoji\.gg\/emojis\/[^\s)"'\]]+\.(?:png|gif|jpe?g|webp)/gi) || [],
      ),
    ];
    if (matches.length > 1) return matches;
  }
  throw new Error(`Could not find the emoji grid for ${packUrl}`);
}

function deriveName(url) {
  const file = decodeURIComponent(url.split('/').pop().split('?')[0]);
  let base = file.replace(/\.(png|gif|jpe?g|webp)$/i, '');
  base = base.replace(/^\d+[-_]+/, '');
  base = base
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
    .slice(0, 32);

  if (base.length < 2) base = `emoji_${base}`.slice(0, 32);
  return base;
}

function uniqueName(base, used) {
  let name = base;
  let counter = 2;
  while (used.has(name)) {
    const suffix = `_${counter}`;
    name = `${base.slice(0, 32 - suffix.length)}${suffix}`;
    counter += 1;
  }
  used.add(name);
  return name;
}

async function createEmoji(name, image, mime) {
  const url = `https://discord.com/api/v10/guilds/${guildId}/emojis`;

  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name, image: `data:${mime};base64,${image.toString('base64')}` }),
    });

    if (res.status === 429) {
      const data = await res.json().catch(() => ({}));
      const waitMs = Math.ceil((data.retry_after ?? 2) * 1000) + 500;
      console.log(`  rate limited — waiting ${waitMs}ms`);
      await sleep(waitMs);
      continue;
    }

    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  return { ok: false, status: 429, data: { message: 'rate limit retries exhausted' } };
}

async function main() {
  const existingRes = await fetch(`https://discord.com/api/v10/guilds/${guildId}/emojis`, {
    headers: { Authorization: `Bot ${token}` },
  });
  const existing = await existingRes.json();
  if (!Array.isArray(existing)) throw new Error(`Could not list emojis: ${JSON.stringify(existing)}`);

  const used = new Set(existing.map((emoji) => emoji.name));
  const entries = [];

  for (const packUrl of PACK_URLS) {
    console.log(`Reading ${packUrl}`);
    const urls = await getPackEmojiUrls(packUrl);
    console.log(`  ${urls.length} emojis found`);
    for (const url of urls) entries.push({ packUrl, url });
  }

  const results = { added: [], skipped: [], failed: [] };

  for (let i = 0; i < entries.length; i++) {
    const { url } = entries[i];
    const baseName = deriveName(url);
    const name = uniqueName(baseName, used);
    const label = `[${i + 1}/${entries.length}] ${name}`;

    if (existing.some((emoji) => emoji.name === name)) {
      console.log(`${label} — already exists, skipping`);
      results.skipped.push({ name, reason: 'already exists' });
      continue;
    }

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`download returned ${res.status}`);
      const mime = res.headers.get('content-type') || 'image/png';
      const buffer = Buffer.from(await res.arrayBuffer());

      if (buffer.length > 256 * 1024) {
        throw new Error(`${Math.round(buffer.length / 1024)}KB exceeds the 256KB limit`);
      }

      const created = await createEmoji(name, buffer, mime);
      if (created.ok) {
        console.log(`${label} — added`);
        results.added.push({ name, animated: Boolean(created.data.animated) });
      } else {
        console.log(`${label} — failed (${created.status}): ${created.data.message || 'unknown error'}`);
        results.failed.push({ name, status: created.status, error: created.data.message });
      }
    } catch (error) {
      console.log(`${label} — failed: ${error.message}`);
      results.failed.push({ name, error: error.message });
    }

    await sleep(350);
  }

  const reportPath = 'scripts/emoji-pack-report.json';
  fs.mkdirSync('scripts', { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));

  console.log('\nDone.');
  console.log(`Added: ${results.added.length}`);
  console.log(`Skipped: ${results.skipped.length}`);
  console.log(`Failed: ${results.failed.length}`);
  if (results.failed.length) {
    console.log('\nFailures:');
    for (const failure of results.failed) {
      console.log(`- ${failure.name}: ${failure.error}`);
    }
  }
  console.log(`Report written to ${reportPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
