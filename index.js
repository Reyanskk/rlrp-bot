require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const {
  Client,
  GatewayIntentBits,
  Events,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActivityType,
  ChannelType,
  OverwriteType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  AttachmentBuilder,
  version: discordJsVersion,
} = require('discord.js');
const {
  INFRACTIONS,
  STAFF_ROLE_KEYWORDS,
  PROMOTION_LADDER,
  PROMOTION_MANAGER_ROLE_IDS,
  CHANNELS,
  STAFF_APPLY_ROLE_IDS,
  STAFF_APPLY_BUTTON_ID,
  SSU,
  PREFIX,
  AUTO_REPLIES,
  TICKETS,
  SHIFTS,
} = require('./config');
const { version: BOT_VERSION } = require('./package.json');

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID || undefined;

if (!token) {
  console.error('Missing DISCORD_TOKEN. Copy .env.example to .env and paste your bot token.');
  process.exit(1);
}
if (!clientId) {
  console.error('Missing CLIENT_ID in .env.');
  process.exit(1);
}

const commands = [
  new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Check that the bot is alive and measure latency'),
  new SlashCommandBuilder()
    .setName('help')
    .setDescription('List the available commands'),
  new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Show information about this server'),
  new SlashCommandBuilder()
    .setName('addrole')
    .setDescription('Add a role to a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addUserOption((option) =>
      option.setName('user').setDescription('The member to give the role to').setRequired(true),
    )
    .addRoleOption((option) =>
      option.setName('role').setDescription('The role to add').setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('removerole')
    .setDescription('Remove a role from a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addUserOption((option) =>
      option.setName('user').setDescription('The member to remove the role from').setRequired(true),
    )
    .addRoleOption((option) =>
      option.setName('role').setDescription('The role to remove').setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('infract')
    .setDescription('Issue an infraction and apply the matching role or ban')
    .addUserOption((option) =>
      option.setName('user').setDescription('The member to infract').setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('infraction')
        .setDescription('The infraction to issue')
        .setRequired(true)
        .addChoices(...INFRACTIONS.map(({ label, value }) => ({ name: label, value }))),
    )
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why this infraction is being issued')
        .setRequired(true)
        .setMaxLength(500),
    ),
  new SlashCommandBuilder()
    .setName('promote')
    .setDescription('Promote a staff member to the next rank')
    .addUserOption((option) =>
      option.setName('user').setDescription('The staff member to promote').setRequired(true),
    )
    .addStringOption((option) =>
      option.setName('reason').setDescription('Why they are being promoted').setMaxLength(300),
    ),
  new SlashCommandBuilder()
    .setName('demote')
    .setDescription('Demote a staff member to the previous rank')
    .addUserOption((option) =>
      option.setName('user').setDescription('The staff member to demote').setRequired(true),
    )
    .addStringOption((option) =>
      option.setName('reason').setDescription('Why they are being demoted').setMaxLength(300),
    ),
  new SlashCommandBuilder()
    .setName('setrank')
    .setDescription('Set a staff member to a specific rank')
    .addUserOption((option) =>
      option.setName('user').setDescription('The staff member').setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('rank')
        .setDescription('The rank to set')
        .setRequired(true)
        .addChoices(
          ...PROMOTION_LADDER.map((rank, index) => ({ name: rank.name, value: String(index) })),
        ),
    )
    .addStringOption((option) =>
      option.setName('reason').setDescription('Why the rank is being set').setMaxLength(300),
    ),
  new SlashCommandBuilder()
    .setName('ranks')
    .setDescription('Show the staff promotion ladder'),
  new SlashCommandBuilder()
    .setName('syncprefixes')
    .setDescription('Apply rank prefixes to staff and [BOT] to bots')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames),
  new SlashCommandBuilder()
    .setName('ssu')
    .setDescription('Start a Server Start-Up vote in #staff-sub-announcement')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addIntegerOption((option) =>
      option
        .setName('votes')
        .setDescription('How many votes are needed to start the server')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(50),
    )
    .addStringOption((option) =>
      option
        .setName('note')
        .setDescription('Optional details shown with the vote (time, game, etc.)')
        .setMaxLength(300),
    ),
  new SlashCommandBuilder()
    .setName('version')
    .setDescription('Show the bot version, build commit, and uptime'),
  new SlashCommandBuilder()
    .setName('ticketpanel')
    .setDescription('Post the Create Ticket panel in this channel or #create-a-ticket')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
  new SlashCommandBuilder()
    .setName('serverstats')
    .setDescription('Show member, staff, ticket, and AFK counts'),
  new SlashCommandBuilder()
    .setName('shift')
    .setDescription('Staff shift clock-in, breaks, and leaderboard')
    .addSubcommand((sub) =>
      sub.setName('manage').setDescription('Clock in, take a break, or clock out'),
    )
    .addSubcommand((sub) =>
      sub.setName('active').setDescription('See who is on shift right now'),
    )
    .addSubcommand((sub) =>
      sub.setName('leaderboard').setDescription('Top staff by total shift time'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('stats')
        .setDescription('Total shift time for you or another member')
        .addUserOption((option) =>
          option.setName('user').setDescription('The member to check (defaults to you)'),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('admin')
        .setDescription('Start, break, or end another member’s shift')
        .addUserOption((option) =>
          option.setName('user').setDescription('The member').setRequired(true),
        )
        .addStringOption((option) =>
          option
            .setName('action')
            .setDescription('What to do')
            .setRequired(true)
            .addChoices(
              { name: 'Start shift', value: 'start' },
              { name: 'Break on/off', value: 'break' },
              { name: 'End shift', value: 'end' },
            ),
        ),
    ),
].map((command) => command.toJSON());

let client;

const rest = new REST().setToken(token);
async function registerCommandsForGuild(guild) {
  await rest.put(Routes.applicationGuildCommands(clientId, guild.id), {
    body: commands,
  });
  console.log(`Registered ${commands.length} slash commands in ${guild.name} (${guild.id})`);
}

async function registerCommandsForAllGuilds() {
  if (guildId) {
    const guild = client.guilds.cache.get(guildId);
    if (!guild) {
      console.warn(`GUILD_ID is set to ${guildId}, but the bot is not in that server yet.`);
      return;
    }
    await registerCommandsForGuild(guild);
    return;
  }

  if (client.guilds.cache.size === 0) {
    console.log('Not in any servers yet — commands will register when the bot is invited.');
    return;
  }

  for (const guild of client.guilds.cache.values()) {
    try {
      await registerCommandsForGuild(guild);
    } catch (error) {
      console.error(`Failed to register commands in ${guild.name}:`, error);
    }
  }
}

// Bot status under its name. Rotates so it never looks frozen.
// Discord shows the verb ("Watching", "Listening to", …) in the member list but
// hides it on the bot's profile card, where only the name is drawn next to an
// icon — so every name here has to read well on its own.
const PRESENCE_ROTATION = [
  { type: ActivityType.Watching, name: 'RLRP 🎄 | Real Life Roleplay' },
  { type: ActivityType.Listening, name: 'rl!help for commands' },
  { type: ActivityType.Playing, name: 'Real Life Roleplay 🎄' },
  { type: ActivityType.Watching, name: 'RLRP staff on duty' },
];

let presenceTimer = null;

function startPresence(user) {
  // Start at a different status depending on the time, so frequent restarts
  // don't always show the same activity.
  let index = Math.floor(Date.now() / 20000) % PRESENCE_ROTATION.length;

  const apply = () => {
    const status = PRESENCE_ROTATION[index % PRESENCE_ROTATION.length];
    index += 1;

    try {
      Promise.resolve(
        user.setPresence({
          status: 'online',
          activities: [{ type: status.type, name: status.name }],
        }),
      )
        .then(() => console.log(`[presence] ${status.name}`))
        .catch((error) => console.error('[presence] Discord rejected the update:', error.message));
    } catch (error) {
      console.error('[presence] failed:', error);
    }
  };

  apply();
  if (presenceTimer) clearInterval(presenceTimer);
  presenceTimer = setInterval(apply, 20000);
}

function registerClientHandlers(client) {
client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
  startPresence(readyClient.user);

  try {
    await registerCommandsForAllGuilds();
  } catch (error) {
    console.error('Failed to register slash commands:', error);
  }

  try {
    await resumeSsuTimers();
  } catch (error) {
    console.error('Failed to restore SSU vote timers:', error);
  }

  try {
    resumeTempMutes();
  } catch (error) {
    console.error('Failed to restore temp mute timers:', error);
  }

  try {
    await announceVersionUpdate();
  } catch (error) {
    console.warn('Could not post the update announcement:', error.message);
  }
});

client.on(Events.GuildCreate, async (guild) => {
  try {
    await registerCommandsForGuild(guild);
  } catch (error) {
    console.error(`Failed to register commands in ${guild.name}:`, error);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isButton()) {
    if (interaction.customId === STAFF_APPLY_BUTTON_ID) {
      await handleBecomeStaff(interaction);
      return;
    }
    if (interaction.customId === SSU.voteButtonId) {
      await handleSsuVote(interaction);
      return;
    }
    if (interaction.customId === 'ticket_create') {
      await handleTicketCreate(interaction);
      return;
    }
    if (interaction.customId === 'ticket_claim') {
      await handleTicketClaim(interaction);
      return;
    }
    if (interaction.customId === 'ticket_close') {
      await handleTicketClose(interaction);
      return;
    }
    if (interaction.customId === 'ticket_close_confirm') {
      await handleTicketCloseConfirm(interaction);
      return;
    }
    if (interaction.customId === 'ticket_close_cancel') {
      await interaction
        .update({ content: 'Close cancelled.', embeds: [], components: [] })
        .catch(() => {});
      return;
    }
    if (interaction.customId.startsWith('shift_')) {
      await handleShiftButton(interaction);
      return;
    }
    return;
  }

  if (interaction.isModalSubmit()) {
    if (interaction.customId === 'ticket_modal') {
      await handleTicketModal(interaction);
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  // Keep staff nicknames in step with their rank, even when the rank was
  // changed by hand in Server Settings instead of /promote.
  if (interaction.member && typeof interaction.member.setNickname === 'function') {
    syncRankPrefix(interaction.member, 'Automatic rank prefix sync').catch(() => {});
  }

  try {
    switch (interaction.commandName) {
      case 'ping': {
        const sent = await interaction.reply({ content: 'Pinging...', fetchReply: true });
        const roundtrip = sent.createdTimestamp - interaction.createdTimestamp;
        await interaction.editReply(
          `Pong! Roundtrip: ${roundtrip}ms | WebSocket: ${Math.round(client.ws.ping)}ms`,
        );
        break;
      }

      case 'help':
        await interaction.reply({
          content: [
            '**Commands**',
            '`/ping` — check latency',
            '`/help` — show this message',
            '`/serverinfo` — show server details',
            '`/addrole` — add a role to a member (Manage Roles)',
            '`/removerole` — remove a role from a member (Manage Roles)',
            '`/infract` — apply an infraction role or ban (staff) — posts to #infractions',
            '`/promote` — move a staff member up one rank (Owner/Developer/CM)',
            '`/demote` — move a staff member down one rank (Owner/Developer/CM)',
            '`/setrank` — set a staff member’s exact rank (Owner/Developer/CM)',
            '`/ranks` — show the staff promotion ladder and its prefixes',
            '`/syncprefixes` — re-apply rank prefixes and BOT tags to nicknames',
            '`/ssu <votes>` — post a Server Start-Up vote with a button in #staff-sub-announcement (Owner only, closes after 30 min)',
            '`/ticketpanel` — post the Create Ticket panel (Manage Channels)',
            '`/serverstats` — member, staff, ticket, and AFK counts',
            '`/shift manage` — clock in, take a break, or clock out',
            '`/shift active` / `leaderboard` / `stats` — shift tracking',
            '`/version` — show the bot version, commit, and uptime',
          ].join('\n'),
          ephemeral: true,
        });
        break;

      case 'serverinfo': {
        const { guild } = interaction;
        await interaction.reply({
          content: [
            `**${guild.name}**`,
            `Members: ${guild.memberCount}`,
            `Owner: <@${guild.ownerId}>`,
            `Created: <t:${Math.floor(guild.createdTimestamp / 1000)}:D>`,
          ].join('\n'),
          ephemeral: true,
        });
        break;
      }

      case 'addrole':
        await handleRoleChange(interaction, 'add');
        break;

      case 'removerole':
        await handleRoleChange(interaction, 'remove');
        break;

      case 'infract':
        await handleInfract(interaction);
        break;

      case 'promote':
        await handleRankChange(interaction, 'promote');
        break;

      case 'demote':
        await handleRankChange(interaction, 'demote');
        break;

      case 'setrank':
        await handleRankChange(interaction, 'setrank');
        break;

      case 'ranks':
        await showRanks(interaction);
        break;

      case 'syncprefixes':
        await syncAllPrefixes(interaction);
        break;

      case 'ssu':
        await handleSsu(interaction);
        break;

      case 'version':
        await showVersion(interaction);
        break;

      case 'ticketpanel':
        await postTicketPanel(interaction);
        break;

      case 'serverstats':
        await showServerStats(interaction);
        break;

      case 'shift':
        await handleShiftCommand(interaction);
        break;

      default:
        await interaction.reply({ content: 'Unknown command.', ephemeral: true });
    }
  } catch (error) {
    console.error(`Error handling /${interaction.commandName}:`, error);

    const reply = { content: 'Something went wrong running that command.', ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(reply).catch(() => {});
    } else {
      await interaction.reply(reply).catch(() => {});
    }
  }
});

client.on(Events.Error, (error) => console.error('Client error:', error));

// When a staff role is added or removed by hand, resync that member's prefix.
client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
  if (oldMember.roles.cache.equals(newMember.roles.cache)) return;
  syncRankPrefix(newMember, 'Staff roles changed').catch(() => {});
});

// Text moderation commands (rl!mute, rl!warn, ...) and simple auto-replies.
client.on(Events.MessageCreate, (message) => {
  handleAfk(message).catch((error) => console.error('AFK handler failed:', error));
  handleAutoReply(message).catch((error) =>
    console.error('Auto-reply failed:', error),
  );
  handlePrefixCommand(message).catch((error) =>
    console.error('Prefix command failed:', error),
  );
});
}

const ALL_PREFIXES = [...PROMOTION_LADDER.map((rank) => rank.prefix), 'BOT'];
const NICKNAME_MAX_LENGTH = 32;
const RANK_PREFIX_PARSE = new RegExp(
  `^\\[(?:${ALL_PREFIXES.join('|')})\\](\\s*\\|\\s*|\\s+)(.*)$`,
);

function rankPrefixForMember(member) {
  for (let index = PROMOTION_LADDER.length - 1; index >= 0; index--) {
    if (member.roles.cache.has(PROMOTION_LADDER[index].roleId)) {
      return PROMOTION_LADDER[index].prefix;
    }
  }
  return null;
}

// Splits "[SA] | Alex" into its separator and "Alex". Names without a known
// rank/BOT prefix come back untouched.
function parseNickname(name) {
  const match = String(name).match(RANK_PREFIX_PARSE);
  if (!match) return { separator: null, base: String(name).trim() };
  return {
    separator: match[1].includes('|') ? ' | ' : ' ',
    base: match[2].trim(),
  };
}

function buildNickname(name, prefix) {
  const { separator, base } = parseNickname(name);
  if (!prefix) return base.slice(0, NICKNAME_MAX_LENGTH).trimEnd();
  const joined = `[${prefix}]${separator ?? ' '}${base}`;
  return joined.slice(0, NICKNAME_MAX_LENGTH).trimEnd();
}

// Puts the rank prefix in front of a member's nickname. Passing a null prefix
// removes it again (used on demotion out of staff).
async function applyNicknamePrefix(member, prefix, reason) {
  if (!member) return { changed: false };
  if (typeof member.setNickname !== 'function') return { changed: false };

  const guild = member.guild;
  if (!guild) return { changed: false };

  // Discord does not let bots rename the server owner.
  if (member.id === guild.ownerId) return { changed: false };

  // A bot can always rename itself, even though it can't outrank its own role.
  const isSelf = Boolean(client.user && member.id === client.user.id);
  const botMember = guild.members.me;
  if (
    !isSelf &&
    botMember &&
    member.roles.highest.position >= botMember.roles.highest.position
  ) {
    return { changed: false };
  }

  const current = member.nickname ?? member.user.username;
  const { separator, base } = parseNickname(current);

  if (!prefix && separator === null) return { changed: false };

  const desired = prefix ? buildNickname(current, prefix) : base;
  const target = !prefix && base === member.user.username ? null : desired;

  if (target === member.nickname) return { changed: false };

  try {
    await member.setNickname(target, reason);
    return { changed: true, nickname: target };
  } catch (error) {
    console.error(`Failed to update the nickname for ${member.user.tag}:`, error);
    return { changed: false };
  }
}

async function syncRankPrefix(member, reason) {
  const prefix = member.user.bot ? 'BOT' : rankPrefixForMember(member);
  return applyNicknamePrefix(member, prefix, reason);
}

async function handleBecomeStaff(interaction) {
  const guild = interaction.guild;
  const member = interaction.member;

  if (!member?.roles?.add) {
    return interaction.reply({
      content: 'Something went wrong reading your member record. Try again.',
      ephemeral: true,
    });
  }

  const roles = STAFF_APPLY_ROLE_IDS.map((roleId) => guild.roles.cache.get(roleId)).filter(
    Boolean,
  );

  if (roles.length !== STAFF_APPLY_ROLE_IDS.length) {
    return interaction.reply({
      content: 'The staff roles are missing on this server. An admin needs to check the role IDs.',
      ephemeral: true,
    });
  }

  if (member.roles.cache.hasAll(...STAFF_APPLY_ROLE_IDS)) {
    return interaction.reply({
      content: 'You already have the staff roles.',
      ephemeral: true,
    });
  }

  const botMember = guild.members.me;
  if (roles.some((role) => role.position >= botMember.roles.highest.position)) {
    return interaction.reply({
      content: "I can't assign the staff roles — my role is below them.",
      ephemeral: true,
    });
  }

  // Cached roles are the pre-button state, so this is either their existing
  // higher rank or the bottom of the ladder.
  const prefix = rankPrefixForMember(member) ?? PROMOTION_LADDER[0].prefix;

  try {
    await member.roles.add(roles, `Staff button used by ${interaction.user.tag}`);
  } catch (error) {
    console.error('Failed to add staff roles:', error);
    return interaction.reply({
      content: "I couldn't give you the staff roles. Ping an admin.",
      ephemeral: true,
    });
  }

  await interaction.reply({
    content: `Welcome to the team! You now have **${roles.map((role) => role.name).join('** and **')}**.`,
    ephemeral: true,
  });

  await applyNicknamePrefix(
    member,
    prefix,
    `Staff button used by ${interaction.user.tag}`,
  );

  const logChannel = await getTextChannel(guild, CHANNELS.staffLogs);
  if (logChannel) {
    await logChannel
      .send({
        embeds: [
          {
            color: 0x57f287,
            title: 'Staff Button Used',
            description: `<@${interaction.user.id}> (${interaction.user.tag}) received **${roles
              .map((role) => role.name)
              .join('** and **')}**.`,
            fields: [
              {
                name: 'Account created',
                value: `<t:${Math.floor(interaction.user.createdTimestamp / 1000)}:D>`,
                inline: true,
              },
            ],
            timestamp: new Date().toISOString(),
          },
        ],
      })
      .catch((error) => console.error('Failed to log staff button:', error));
  }
}

// ---------------------------------------------------------------------------
// Server Start-Up (/ssu) votes
// ---------------------------------------------------------------------------

const SSU_STATE_FILE = path.join(__dirname, 'data', 'ssu.json');
// messageId -> { required, note, voters:Set<string>, started, expired, startedBy, createdAt, expiresAt }
const ssuVotes = new Map();
const ssuTimers = new Map();

function loadSsuVotes() {
  try {
    const raw = JSON.parse(fs.readFileSync(SSU_STATE_FILE, 'utf8'));
    for (const [messageId, state] of Object.entries(raw)) {
      const createdAt = state.createdAt || new Date().toISOString();
      ssuVotes.set(messageId, {
        required: Math.max(1, Number(state.required) || 1),
        note: typeof state.note === 'string' ? state.note : '',
        voters: new Set(Array.isArray(state.voters) ? state.voters : []),
        started: Boolean(state.started),
        expired: Boolean(state.expired),
        startedBy: state.startedBy || null,
        createdAt,
        expiresAt:
          state.expiresAt ||
          new Date(new Date(createdAt).getTime() + SSU.durationMinutes * 60000).toISOString(),
      });
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('Could not read the SSU vote state:', error.message);
    }
  }
}

function saveSsuVotes() {
  try {
    fs.mkdirSync(path.dirname(SSU_STATE_FILE), { recursive: true });
    const plain = {};
    for (const [messageId, state] of ssuVotes) {
      plain[messageId] = { ...state, voters: [...state.voters] };
    }
    fs.writeFileSync(SSU_STATE_FILE, JSON.stringify(plain, null, 2));
  } catch (error) {
    console.warn('Could not save the SSU vote state:', error.message);
  }
}

function clearSsuTimer(messageId) {
  const timer = ssuTimers.get(messageId);
  if (timer) {
    clearTimeout(timer);
    ssuTimers.delete(messageId);
  }
}

function scheduleSsuExpiry(messageId, state) {
  clearSsuTimer(messageId);
  if (!state || state.started || state.expired) return;

  const delay = Math.max(0, new Date(state.expiresAt).getTime() - Date.now());
  const timer = setTimeout(() => {
    expireSsuVote(messageId).catch((error) =>
      console.warn('Could not expire the SSU vote:', error.message),
    );
  }, delay);
  if (typeof timer.unref === 'function') timer.unref();
  ssuTimers.set(messageId, timer);
}

async function expireSsuVote(messageId) {
  const state = ssuVotes.get(messageId);
  if (!state || state.started || state.expired) return;

  state.expired = true;
  clearSsuTimer(messageId);
  saveSsuVotes();

  if (!client?.isReady()) return;

  const channel = await client.channels.fetch(SSU.channelId).catch(() => null);
  if (!channel?.isTextBased()) return;

  const message = await channel.messages.fetch(messageId).catch(() => null);
  if (!message) return;

  await message
    .edit({
      content: ssuContent(state),
      embeds: [ssuEmbed(state)],
      components: ssuComponents(state),
    })
    .catch((error) => console.warn('Could not edit the expired SSU vote:', error.message));
}

async function resumeSsuTimers() {
  for (const [messageId, state] of ssuVotes) {
    if (state.started || state.expired) continue;

    if (new Date(state.expiresAt).getTime() <= Date.now()) {
      await expireSsuVote(messageId).catch(() => {});
    } else {
      scheduleSsuExpiry(messageId, state);
    }
  }
}

function ssuContent(state) {
  const ping = `<@&${SSU.staffRoleId}>`;
  const count = state.voters.size;

  if (state.started) {
    return `${ping} ✅ **Server Start-Up confirmed** — **${count}/${state.required}** votes. **Join Up!**`;
  }

  if (state.expired) {
    return `⌛ **Server Start-Up vote expired** — only **${count}/${state.required}** votes. No start this time.`;
  }

  const remaining = Math.max(0, state.required - count);
  return `${ping} 🟢 **Server Start-Up vote** — we need **${state.required}** vote${
    state.required === 1 ? '' : 's'
  } to start the server (**${remaining}** to go).`;
}

function ssuEmbed(state) {
  const count = state.voters.size;
  const remaining = Math.max(0, state.required - count);
  const filled = Math.min(10, Math.round((count / state.required) * 10));
  const bar = `${'▰'.repeat(filled)}${'▱'.repeat(10 - filled)}`;
  const voters = [...state.voters].map((id) => `<@${id}>`);
  const closesAt = Math.floor(new Date(state.expiresAt).getTime() / 1000);

  let status = `${remaining} more needed`;
  if (state.started) status = '✅ Goal reached';
  else if (state.expired) status = '⌛ Expired';

  const fields = [
    { name: 'Votes', value: `${bar}\n**${count} / ${state.required}**`, inline: true },
    { name: 'Status', value: status, inline: true },
    {
      name: 'Started by',
      value: state.startedBy ? `<@${state.startedBy}>` : 'Unknown',
      inline: true,
    },
  ];

  if (voters.length) {
    let list = voters.join(', ');
    if (list.length > 1000) list = `${list.slice(0, 995)}…`;
    fields.push({ name: `Voters (${count})`, value: list });
  }

  const description = [state.note || 'Vote below to get the server started.'];

  if (state.started) {
    description.push('\n**Goal reached — Join Up!**');
  } else if (state.expired) {
    description.push(
      `\n**Voting closed — the ${SSU.durationMinutes}-minute window ended.**`,
    );
  } else {
    description.push(
      `⏳ **Expires <t:${closesAt}:R>** (<t:${closesAt}:t>) — ${SSU.durationMinutes} minutes to vote.`,
    );
  }

  return {
    color: state.started ? 0x57f287 : state.expired ? 0x99aab5 : 0x5865f2,
    title: state.started
      ? '🟢 Server Start-Up — Ready!'
      : state.expired
        ? '⌛ Server Start-Up — Expired'
        : '🟢 Server Start-Up',
    description: description.join('\n'),
    fields,
    footer: {
      text: state.started
        ? 'Voting closed'
        : state.expired
          ? `Vote closed after ${SSU.durationMinutes} minutes`
          : 'Click “Vote to start” — click it again to remove your vote',
    },
    timestamp: state.createdAt,
  };
}

function ssuComponents(state) {
  const closed = state.started || state.expired;
  const label = state.started
    ? 'Server is starting!'
    : state.expired
      ? 'Voting closed'
      : 'Vote to start';

  return [
    {
      type: 1,
      components: [
        {
          type: 2,
          style: closed ? 2 : 3,
          custom_id: SSU.voteButtonId,
          label,
          disabled: closed,
        },
      ],
    },
  ];
}

// Fires once, when the last needed vote lands: posts the join-up message in the
// SSU announcement channel and pings the Member role.
async function announceSsuStarted(interaction, state) {
  const announceChannel = await getTextChannel(interaction.guild, SSU.announceChannelId);
  if (!announceChannel) return;

  const rolePing = SSU.announceRoleId ? `<@&${SSU.announceRoleId}>` : '@everyone';

  await announceChannel
    .send({
      content: `A SSU Is Being Hosted, Join Up!\n\n||${rolePing}||`,
      allowedMentions: SSU.announceRoleId
        ? { roles: [SSU.announceRoleId] }
        : { parse: ['everyone'] },
    })
    .catch((error) => console.warn('Could not post the SSU hosted announcement:', error.message));
}

async function handleSsu(interaction) {
  if (!interaction.guild) {
    return interaction.reply({ content: 'Use this in a server.', ephemeral: true });
  }

  if (!hasOwnerRank(interaction.member, interaction.guild)) {
    return interaction.reply({
      content: 'Only the **Owner** role can start a Server Start-Up vote.',
      ephemeral: true,
    });
  }

  const required = interaction.options.getInteger('votes', true);
  const note = (interaction.options.getString('note') || '').trim();

  const channel = await getTextChannel(interaction.guild, SSU.channelId);
  if (!channel) {
    return interaction.reply({
      content: `I can't find the start-up channel (<#${SSU.channelId}>). Check the channel ID in \`config.js\`.`,
      ephemeral: true,
    });
  }

  const createdAt = new Date();
  const state = {
    required,
    note,
    voters: new Set(),
    started: false,
    expired: false,
    startedBy: interaction.user.id,
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + SSU.durationMinutes * 60000).toISOString(),
  };

  await interaction.deferReply({ ephemeral: true });

  let message;
  try {
    message = await channel.send({
      content: ssuContent(state),
      embeds: [ssuEmbed(state)],
      components: ssuComponents(state),
      allowedMentions: { roles: [SSU.staffRoleId] },
    });
  } catch (error) {
    console.error('Failed to post the SSU vote:', error);
    return interaction.editReply({
      content: `I couldn't post in <#${SSU.channelId}>. Check that I can **Send Messages** and **Embed Links** there.`,
    });
  }

  ssuVotes.set(message.id, state);
  saveSsuVotes();
  scheduleSsuExpiry(message.id, state);

  return interaction.editReply({
    content: `Start-up vote posted in <#${SSU.channelId}> — **${required}** vote${
      required === 1 ? '' : 's'
    } needed within **${SSU.durationMinutes} minutes**.\n${message.url}`,
  });
}

async function handleSsuVote(interaction) {
  const state = ssuVotes.get(interaction.message.id);

  if (!state) {
    return interaction.reply({
      content:
        'This start-up vote is no longer tracked (it was posted before the last restart and never saved). Ask staff to run `/ssu` again.',
      ephemeral: true,
    });
  }

  if (state.started) {
    return interaction.reply({
      content: 'Votes are closed — this start-up already reached its goal.',
      ephemeral: true,
    });
  }

  if (state.expired || new Date(state.expiresAt).getTime() <= Date.now()) {
    await expireSsuVote(interaction.message.id);
    return interaction.reply({
      content: `This vote expired after ${SSU.durationMinutes} minutes.`,
      ephemeral: true,
    });
  }

  const hadVote = state.voters.has(interaction.user.id);
  const wasStarted = state.started;
  if (hadVote) {
    state.voters.delete(interaction.user.id);
  } else {
    state.voters.add(interaction.user.id);
  }

  state.started = state.voters.size >= state.required;
  if (state.started) clearSsuTimer(interaction.message.id);
  saveSsuVotes();

  await interaction.update({
    content: ssuContent(state),
    embeds: [ssuEmbed(state)],
    components: ssuComponents(state),
  });

  if (!wasStarted && state.started) {
    await announceSsuStarted(interaction, state).catch((error) =>
      console.warn('Could not announce the SSU start:', error.message),
    );
  }

  const count = state.voters.size;
  await interaction
    .followUp({
      content: hadVote
        ? 'Your vote was removed.'
        : state.started
          ? `Vote counted — **${count}/${state.required}**. The start-up goal is reached!`
          : `Vote counted — **${count}/${state.required}**.`,
      ephemeral: true,
    })
    .catch(() => {});
}

loadSsuVotes();

async function handleRoleChange(interaction, action) {
  const user = interaction.options.getUser('user', true);
  const role = interaction.options.getRole('role', true);
  const member =
    interaction.options.getMember('user') ??
    (await interaction.guild.members.fetch(user.id).catch(() => null));

  if (!member) {
    return interaction.reply({ content: 'That user is not in this server.', ephemeral: true });
  }

  const invoker = interaction.member;
  const isOwner = interaction.guild.ownerId === invoker.id;

  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageRoles)) {
    return interaction.reply({
      content: 'You need the **Manage Roles** permission to use this command.',
      ephemeral: true,
    });
  }

  // Mirror Discord's hierarchy rules: the bot outranks everyone, so without
  // these checks a low-ranked staff member could use it to assign roles above
  // their own position (a privilege escalation).
  if (!isOwner) {
    const invokerHighest = invoker.roles.highest.position;

    if (role.position >= invokerHighest) {
      return interaction.reply({
        content: `You can't assign **${role.name}** — it's higher than or equal to your highest role.`,
        ephemeral: true,
      });
    }

    if (member.roles.highest.position >= invokerHighest) {
      return interaction.reply({
        content: `You can't change roles for **${user.tag}** — their highest role is higher than or equal to yours.`,
        ephemeral: true,
      });
    }
  }

  const botMember = interaction.guild.members.me;

  if (role.managed) {
    return interaction.reply({
      content: `**${role.name}** is managed by an integration and can't be assigned manually.`,
      ephemeral: true,
    });
  }

  if (role.position >= botMember.roles.highest.position) {
    return interaction.reply({
      content: `I can't manage **${role.name}** — it's higher than or equal to my highest role. Move my role above it in Server Settings → Roles.`,
      ephemeral: true,
    });
  }

  if (member.roles.highest.position >= botMember.roles.highest.position) {
    return interaction.reply({
      content: `I can't change roles for **${user.tag}** — their highest role is above or equal to mine.`,
      ephemeral: true,
    });
  }

  const hasRole = member.roles.cache.has(role.id);

  if (action === 'add' && hasRole) {
    return interaction.reply({
      content: `**${user.tag}** already has **${role.name}**.`,
      ephemeral: true,
    });
  }

  if (action === 'remove' && !hasRole) {
    return interaction.reply({
      content: `**${user.tag}** doesn't have **${role.name}**.`,
      ephemeral: true,
    });
  }

  try {
    if (action === 'add') {
      await member.roles.add(role, `Added by ${interaction.user.tag} via /addrole`);
    } else {
      await member.roles.remove(role, `Removed by ${interaction.user.tag} via /removerole`);
    }

    const verb = action === 'add' ? 'Added' : 'Removed';
    const preposition = action === 'add' ? 'to' : 'from';
    await interaction.reply({
      content: `${verb} **${role.name}** ${preposition} **${user.tag}**.`,
    });
  } catch (error) {
    console.error(`Failed to ${action} role:`, error);
    await interaction.reply({
      content: `Couldn't ${action} **${role.name}**. Make sure I have **Manage Roles** and that my role is above it.`,
      ephemeral: true,
    });
  }
}

// /ssu is limited to the Owner role (and the actual server owner).
function hasOwnerRank(member, guild) {
  if (!member) return false;
  if (guild && guild.ownerId === member.id) return true;
  return Boolean(member.roles?.cache?.has(SSU.ownerRoleId));
}

function isStaffMember(member) {
  if (!member || !member.permissions) return false;

  if (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageRoles)
  ) {
    return true;
  }

  return member.roles.cache.some((role) =>
    STAFF_ROLE_KEYWORDS.some((keyword) => role.name.toLowerCase().includes(keyword)),
  );
}

function resolveInfractionRole(guild, type) {
  if (type.roleId) {
    const role = guild.roles.cache.get(type.roleId);
    if (role) return role;
  }

  if (type.roleName) {
    const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '');
    const wanted = normalize(type.roleName);
    return (
      guild.roles.cache.find((role) => normalize(role.name) === wanted) ??
      guild.roles.cache.find((role) => normalize(role.name).includes(wanted)) ??
      null
    );
  }

  return null;
}

async function getTextChannel(guild, channelId) {
  const cached = guild.channels.cache.get(channelId);
  if (cached?.isTextBased()) return cached;

  const fetched = await guild.channels.fetch(channelId).catch(() => null);
  return fetched?.isTextBased() ? fetched : null;
}

async function sendInfractionReceipt(interaction, user, type, reason, isBan, extraFields = []) {
  const embed = {
    color: 0xe74c3c,
    title: isBan ? 'User Banned' : 'Infraction Issued',
    description: [
      `**User:** <@${user.id}> (${user.tag})`,
      `**Infraction:** ${type.label}`,
      `**Reason:** ${reason}`,
      `**Moderator:** <@${interaction.user.id}>`,
    ].join('\n'),
    fields: extraFields.length ? extraFields : undefined,
    timestamp: new Date().toISOString(),
  };

  await interaction.reply({
    content: `${isBan ? 'Banned' : 'Infraction issued'}: **${type.label}** for **${user.tag}** — posted in <#${CHANNELS.infractions}>`,
    ephemeral: true,
  });

  const channel = await getTextChannel(interaction.guild, CHANNELS.infractions);
  if (!channel) {
    console.error('Infractions channel not found');
    return;
  }

  await channel.send({ embeds: [embed] }).catch((error) => {
    console.error('Failed to post infraction:', error);
  });
}

async function handleInfract(interaction) {
  const user = interaction.options.getUser('user', true);
  const typeValue = interaction.options.getString('infraction', true);
  const reason = interaction.options.getString('reason', true).trim();
  const type = INFRACTIONS.find((entry) => entry.value === typeValue);

  if (!type) {
    return interaction.reply({ content: 'Unknown infraction type.', ephemeral: true });
  }

  if (!isStaffMember(interaction.member)) {
    return interaction.reply({ content: 'Only staff can use `/infract`.', ephemeral: true });
  }

  const guild = interaction.guild;
  const botMember = guild.members.me;

  if (user.id === client.user.id) {
    return interaction.reply({ content: "I can't infract myself.", ephemeral: true });
  }

  let member =
    interaction.options.getMember('user') ??
    (await guild.members.fetch(user.id).catch(() => null));

  if (member && type.value === 'staff_demotion') {
    member = await guild.members.fetch({ user: user.id, force: true }).catch(() => member);
  }

  if (member && member.roles.highest.position >= botMember.roles.highest.position) {
    return interaction.reply({
      content: `I can't manage **${user.tag}** — their highest role is at or above mine. Move my role above theirs in Server Settings → Roles.`,
      ephemeral: true,
    });
  }

  if (type.kind === 'ban') {
    try {
      await guild.members.ban(user.id, {
        reason: `${type.label} — ${reason} (by ${interaction.user.tag})`,
      });
    } catch (error) {
      console.error(`Failed to ban ${user.tag}:`, error);
      return interaction.reply({
        content: `Couldn't ban **${user.tag}**. Make sure I have **Ban Members** and that my role is above theirs.`,
        ephemeral: true,
      });
    }

    return sendInfractionReceipt(interaction, user, type, reason, true);
  }

  if (!member) {
    return interaction.reply({
      content:
        'That user is not in this server, so I can’t give them a role. Use the **Banned** type to ban someone who has left.',
      ephemeral: true,
    });
  }

  const role = resolveInfractionRole(guild, type);

  if (!role) {
    return interaction.reply({
      content: `The role for **${type.label}** was not found. Create it or update \`config.js\`.`,
      ephemeral: true,
    });
  }

  if (role.managed) {
    return interaction.reply({
      content: `**${role.name}** is managed by an integration and can't be assigned manually.`,
      ephemeral: true,
    });
  }

  if (role.position >= botMember.roles.highest.position) {
    return interaction.reply({
      content: `I can't assign **${role.name}** — it's at or above my highest role. Move my role above it in Server Settings → Roles.`,
      ephemeral: true,
    });
  }

  const auditReason = `${type.label} — ${reason} (by ${interaction.user.tag})`;
  const hasRole = member.roles.cache.has(role.id);

  if (hasRole && type.value !== 'staff_demotion') {
    return interaction.reply({
      content: `**${user.tag}** already has **${role.name}**.`,
      ephemeral: true,
    });
  }

  let rankChange = null;

  // A Staff Demotion infraction removes an actual rank, not just a tag.
  if (type.value === 'staff_demotion') {
    try {
      rankChange = await demoteMemberOneRank(member, auditReason);
    } catch (error) {
      console.error(`Failed to demote ${user.tag} with /infract:`, error);
      return interaction.reply({
        content: `Couldn't demote **${user.tag}**. Check that every staff rank role exists and my role is above them.`,
        ephemeral: true,
      });
    }

    if (!rankChange.changed && hasRole) {
      return interaction.reply({
        content: `**${user.tag}** already has **${role.name}** and has no staff rank to demote.`,
        ephemeral: true,
      });
    }
  }

  if (!hasRole) {
    try {
      await member.roles.add(role, auditReason);
    } catch (error) {
      console.error(`Failed to add infraction role to ${user.tag}:`, error);
      return interaction.reply({
        content: `Couldn't give **${role.name}** to **${user.tag}**. Check my **Manage Roles** permission and role position.`,
        ephemeral: true,
      });
    }
  }

  if (rankChange?.changed) {
    const prefix = rankChange.toIndex >= 0 ? PROMOTION_LADDER[rankChange.toIndex].prefix : null;
    await applyNicknamePrefix(member, prefix, `Staff demotion — ${reason}`);
  }

  return sendInfractionReceipt(
    interaction,
    user,
    type,
    reason,
    false,
    rankChange?.changed
      ? [
          {
            name: 'Rank',
            value: `**${rankChange.from}** → **${rankChange.to ?? 'No staff rank'}**`,
            inline: true,
          },
        ]
      : [],
  );
}

function hasPromotionAccess(interaction) {
  if (interaction.guild.ownerId === interaction.user.id) return true;
  return PROMOTION_MANAGER_ROLE_IDS.some((roleId) =>
    interaction.member.roles.cache.has(roleId),
  );
}

function currentRankIndex(member) {
  let index = -1;
  for (let i = 0; i < PROMOTION_LADDER.length; i++) {
    if (member.roles.cache.has(PROMOTION_LADDER[i].roleId)) index = i;
  }
  return index;
}

// Drops a staff member one rank. Used by the Staff Demotion infraction, so the
// punishment actually removes their rank instead of only tagging them.
async function demoteMemberOneRank(member, reason) {
  const guild = member.guild;
  const fromIndex = currentRankIndex(member);

  if (fromIndex === -1) {
    return { changed: false, fromIndex, toIndex: -1, from: null, to: null };
  }

  const toIndex = fromIndex - 1;
  const newRole = toIndex >= 0 ? guild.roles.cache.get(PROMOTION_LADDER[toIndex].roleId) : null;

  if (toIndex >= 0 && !newRole) {
    throw new Error(`Missing role for ${PROMOTION_LADDER[toIndex].name}`);
  }

  const rolesToRemove = PROMOTION_LADDER.map((rank, index) =>
    index !== toIndex ? guild.roles.cache.get(rank.roleId) : null,
  ).filter((role) => role && role.id !== newRole?.id && member.roles.cache.has(role.id));

  console.log(
    `[rank] infract demote ${member.user.tag}: ${fromIndex} -> ${toIndex}; remove [${
      rolesToRemove.map((role) => role.name).join(', ') || 'none'
    }]; add ${newRole?.name ?? 'none'}`,
  );

  if (rolesToRemove.length) await member.roles.remove(rolesToRemove, reason);
  if (newRole) await member.roles.add(newRole, reason);

  return {
    changed: true,
    fromIndex,
    toIndex,
    from: PROMOTION_LADDER[fromIndex].name,
    to: toIndex >= 0 ? PROMOTION_LADDER[toIndex].name : null,
  };
}

async function handleRankChange(interaction, action) {
  const user = interaction.options.getUser('user', true);
  const reason = (interaction.options.getString('reason') || 'No reason provided').trim();

  if (!hasPromotionAccess(interaction)) {
    return interaction.reply({
      content: 'Only the **Owner**, **Developer**, or **Community Manager** can manage promotions.',
      ephemeral: true,
    });
  }

  if (user.id === interaction.user.id) {
    return interaction.reply({
      content: "You can't change your own rank.",
      ephemeral: true,
    });
  }

  if (user.bot) {
    return interaction.reply({ content: "Bots don't have staff ranks.", ephemeral: true });
  }

  const guild = interaction.guild;

  if (user.id === guild.ownerId) {
    return interaction.reply({
      content: "The server owner can't be promoted or demoted.",
      ephemeral: true,
    });
  }

  let member =
    interaction.options.getMember('user') ??
    (await guild.members.fetch(user.id).catch(() => null));

  if (!member) {
    return interaction.reply({ content: 'That user is not in this server.', ephemeral: true });
  }

  // Force a fresh copy: a cached member can miss role changes made seconds
  // earlier, which makes demotions land on the wrong rank.
  member = await guild.members.fetch({ user: user.id, force: true }).catch(() => member);

  const invoker = interaction.member;
  const isOwner = guild.ownerId === interaction.user.id;
  const botMember = guild.members.me;

  if (member.roles.highest.position >= botMember.roles.highest.position) {
    return interaction.reply({
      content: `I can't manage **${user.tag}** — their highest role is above or equal to mine.`,
      ephemeral: true,
    });
  }

  if (!isOwner && member.roles.highest.position >= invoker.roles.highest.position) {
    return interaction.reply({
      content: `You can't change ranks for **${user.tag}** — their highest role is above or equal to yours.`,
      ephemeral: true,
    });
  }

  const fromIndex = currentRankIndex(member);
  let toIndex;

  if (action === 'promote') {
    if (fromIndex === PROMOTION_LADDER.length - 1) {
      return interaction.reply({
        content: `**${user.tag}** is already at the top rank (**${PROMOTION_LADDER[fromIndex].name}**).`,
        ephemeral: true,
      });
    }
    toIndex = fromIndex + 1;
  } else if (action === 'demote') {
    if (fromIndex === -1) {
      return interaction.reply({
        content: `**${user.tag}** has no staff rank to remove.`,
        ephemeral: true,
      });
    }
    toIndex = fromIndex - 1;
  } else {
    toIndex = Number(interaction.options.getString('rank', true));

    if (!Number.isInteger(toIndex) || toIndex < 0 || toIndex >= PROMOTION_LADDER.length) {
      return interaction.reply({ content: 'Unknown rank.', ephemeral: true });
    }

    if (toIndex === fromIndex) {
      return interaction.reply({
        content: `**${user.tag}** is already **${PROMOTION_LADDER[toIndex].name}**.`,
        ephemeral: true,
      });
    }
  }

  const newRank = toIndex >= 0 ? PROMOTION_LADDER[toIndex] : null;
  const newRole = newRank ? guild.roles.cache.get(newRank.roleId) : null;

  if (newRank && !newRole) {
    return interaction.reply({
      content: `The role for **${newRank.name}** is missing. Update \`config.js\`.`,
      ephemeral: true,
    });
  }

  if (newRole && newRole.position >= botMember.roles.highest.position) {
    return interaction.reply({
      content: `I can't assign **${newRole.name}** — it's above my highest role.`,
      ephemeral: true,
    });
  }

  if (newRole && !isOwner && newRole.position >= invoker.roles.highest.position) {
    return interaction.reply({
      content: `You can't assign **${newRole.name}** — it's at or above your own highest role.`,
      ephemeral: true,
    });
  }

  const rolesToRemove = PROMOTION_LADDER.filter((_, index) => index !== toIndex)
    .map((rank) => guild.roles.cache.get(rank.roleId))
    .filter((role) => role && role.id !== newRole?.id && member.roles.cache.has(role.id));

  const auditReason = `${action} by ${interaction.user.tag}: ${reason}`;

  console.log(
    `[rank] ${action} ${user.tag}: ${fromIndex} -> ${toIndex}; remove [${
      rolesToRemove.map((role) => role.name).join(', ') || 'none'
    }]; add ${newRole?.name ?? 'none'}`,
  );

  try {
    if (rolesToRemove.length) await member.roles.remove(rolesToRemove, auditReason);
    if (newRole) await member.roles.add(newRole, auditReason);
  } catch (error) {
    console.error(`Failed to ${action} ${user.tag}:`, error);
    return interaction.reply({
      content: `Couldn't update **${user.tag}**'s rank. Check my **Manage Roles** permission and role position.`,
      ephemeral: true,
    });
  }

  const fromLabel = fromIndex >= 0 ? PROMOTION_LADDER[fromIndex].name : 'No staff rank';
  const toLabel = newRank ? newRank.name : 'No staff rank';

  // Downward moves are punishments: post them in #infractions. Promotions stay
  // in #promotions. /setrank follows the direction of the change.
  const isDemotion = toIndex < fromIndex;
  const recordChannelId = isDemotion ? CHANNELS.infractions : CHANNELS.promotions;

  const embed = {
    color: isDemotion ? 0xed4245 : 0x57f287,
    title: isDemotion ? 'Staff Demotion' : 'Staff Promotion',
    description: `<@${user.id}> — **${fromLabel}** → **${toLabel}**`,
    fields: [
      { name: 'Reason', value: reason },
      { name: 'By', value: `<@${interaction.user.id}>`, inline: true },
    ],
    timestamp: new Date().toISOString(),
  };

  await interaction.reply({
    content: `${user.tag}: **${fromLabel}** → **${toLabel}** — posted in <#${recordChannelId}>`,
    ephemeral: true,
  });

  await applyNicknamePrefix(member, newRank?.prefix ?? null, auditReason);

  const recordChannel = await getTextChannel(guild, recordChannelId);
  if (recordChannel) {
    await recordChannel.send({ embeds: [embed] }).catch((error) => {
      console.error(`Failed to post ${isDemotion ? 'demotion' : 'promotion'}:`, error);
    });
  }

  const logChannel = await getTextChannel(guild, CHANNELS.staffLogs);
  if (logChannel) {
    await logChannel
      .send({ embeds: [{ ...embed, title: `${embed.title} — ${toLabel}` }] })
      .catch((error) => {
        console.error('Failed to post staff log:', error);
      });
  }
}

async function showRanks(interaction) {
  const description = PROMOTION_LADDER.map(
    (rank, index) => `**${index + 1}.** ${rank.name} — \`[${rank.prefix}]\``,
  ).join('\n');

  return interaction.reply({
    embeds: [
      {
        color: 0x5865f2,
        title: 'Staff Promotion Ladder',
        description,
        footer: { text: 'Use /promote, /demote, or /setrank' },
      },
    ],
    ephemeral: true,
  });
}

async function syncAllPrefixes(interaction) {
  const allowed =
    hasPromotionAccess(interaction) ||
    interaction.memberPermissions.has(PermissionFlagsBits.ManageNicknames);

  if (!allowed) {
    return interaction.reply({
      content:
        'Only the **Owner**, **Developer**, **Community Manager**, or someone with **Manage Nicknames** can sync prefixes.',
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: true });

  const guild = interaction.guild;
  let members;
  let fullList = true;

  try {
    members = await guild.members.fetch();
  } catch (error) {
    console.warn(
      'Could not list every member — falling back to the cache. Enable Server Members Intent for a full sync.',
      error.message,
    );
    fullList = false;
    members = guild.members.cache;
  }

  let checked = 0;
  let changed = 0;

  for (const member of members.values()) {
    checked += 1;
    const result = await syncRankPrefix(
      member,
      `Rank prefix sync by ${interaction.user.tag}`,
    );
    if (result.changed) changed += 1;
  }

  return interaction.editReply({
    content: [
      `Checked **${checked}** member${checked === 1 ? '' : 's'} — updated **${changed}** nickname${
        changed === 1 ? '' : 's'
      }.`,
      fullList
        ? null
        : '⚠️ I could only see members I already know. Enable **Server Members Intent** in the Discord Developer Portal for a full sync.',
    ]
      .filter(Boolean)
      .join('\n'),
  });
}

function formatUptime(milliseconds) {
  const totalMinutes = Math.max(0, Math.floor(milliseconds / 60000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  parts.push(`${minutes}m`);
  return parts.join(' ');
}

// Best-effort build commit. Works when the folder is a git checkout (Wispbyte
// Clone, local dev) and falls back to GIT_COMMIT when .git is not shipped.
function readBuildCommit() {
  if (process.env.GIT_COMMIT) return process.env.GIT_COMMIT.slice(0, 7);

  try {
    const gitDir = path.join(__dirname, '.git');
    const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();

    if (!head.startsWith('ref: ')) return head.slice(0, 7);

    const ref = head.slice(5).trim();
    const refFile = path.join(gitDir, ref);
    if (fs.existsSync(refFile)) return fs.readFileSync(refFile, 'utf8').trim().slice(0, 7);

    const packed = fs.readFileSync(path.join(gitDir, 'packed-refs'), 'utf8');
    const match = packed.split('\n').find((line) => line.endsWith(` ${ref}`));
    if (match) return match.split(' ')[0].slice(0, 7);
  } catch {
    // No git data on this host — that is fine.
  }

  return null;
}

async function showVersion(interaction) {
  const commit = readBuildCommit();
  const readyTimestamp = client.readyTimestamp;
  const uptime = readyTimestamp
    ? formatUptime(Date.now() - readyTimestamp)
    : 'starting up';

  const fields = [
    { name: 'Version', value: `v${BOT_VERSION}`, inline: true },
    { name: 'Commit', value: commit ? `\`${commit}\`` : 'unknown', inline: true },
    { name: 'Uptime', value: uptime, inline: true },
    { name: 'discord.js', value: discordJsVersion, inline: true },
    { name: 'Node', value: process.version, inline: true },
  ];

  if (readyTimestamp) {
    fields.push({
      name: 'Online since',
      value: `<t:${Math.floor(readyTimestamp / 1000)}:R>`,
      inline: true,
    });
  }

  return interaction.reply({
    embeds: [
      {
        color: 0x5865f2,
        title: 'RLRP Bot',
        description: 'Real Life Roleplay staff bot',
        fields,
        timestamp: new Date().toISOString(),
      },
    ],
    ephemeral: true,
  });
}

// ---------------------------------------------------------------------------
// Staff shifts: clock in, break, clock out (Trident-style).
// ---------------------------------------------------------------------------

const SHIFT_STATE_FILE = path.join(__dirname, 'data', 'shifts.json');
const shiftState = { active: {}, history: [] };

function loadShifts() {
  try {
    const raw = JSON.parse(fs.readFileSync(SHIFT_STATE_FILE, 'utf8'));
    shiftState.active = raw.active && typeof raw.active === 'object' ? raw.active : {};
    shiftState.history = Array.isArray(raw.history) ? raw.history : [];
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('Could not read the shift state:', error.message);
    }
  }
}

function saveShifts() {
  try {
    fs.mkdirSync(path.dirname(SHIFT_STATE_FILE), { recursive: true });
    if (shiftState.history.length > 5000) {
      shiftState.history = shiftState.history.slice(-5000);
    }
    fs.writeFileSync(SHIFT_STATE_FILE, JSON.stringify(shiftState, null, 2));
  } catch (error) {
    console.warn('Could not save the shift state:', error.message);
  }
}

function shiftKey(guildId, userId) {
  return `${guildId}:${userId}`;
}

function activeShift(guildId, userId) {
  return shiftState.active[shiftKey(guildId, userId)] || null;
}

// Shift length minus break time (an open break counts up to "now").
function activeShiftMs(record, now = Date.now()) {
  const breakMs = record.breakMs + (record.breakStartedAt ? now - record.breakStartedAt : 0);
  return Math.max(0, now - record.startAt - breakMs);
}

function formatShiftTime(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'less than a minute';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 1) return `${minutes}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

function canManageShifts(member, guild) {
  if (!member) return false;
  if (guild && guild.ownerId === member.id) return true;
  return SHIFTS.managerRoleIds.some((roleId) => member.roles.cache.has(roleId));
}

async function setShiftRoles(guild, member, mode) {
  const onShift = guild.roles.cache.get(SHIFTS.onShiftRoleId);
  const onBreak = guild.roles.cache.get(SHIFTS.onBreakRoleId);
  const reason = `${mode} — ${member.user.tag}`;

  try {
    if (mode === 'end') {
      const remove = [onShift, onBreak].filter(
        (role) => role && member.roles.cache.has(role.id),
      );
      if (remove.length) await member.roles.remove(remove, `Shift end — ${member.user.tag}`);
      return;
    }

    if (mode === 'break') {
      if (onShift && member.roles.cache.has(onShift.id)) await member.roles.remove(onShift, reason);
      if (onBreak) await member.roles.add(onBreak, reason);
      return;
    }

    if (onBreak && member.roles.cache.has(onBreak.id)) await member.roles.remove(onBreak, reason);
    if (onShift) await member.roles.add(onShift, reason);
  } catch (error) {
    console.warn('Could not update shift roles:', error.message);
  }
}

async function logShift(guild, { action, member, actor, duration }) {
  const channel = await getTextChannel(guild, SHIFTS.logChannelId);
  if (!channel) return;

  const color = /ended|Ended/.test(action)
    ? 0xed4245
    : /break/i.test(action)
      ? 0xfee75c
      : 0x57f287;

  await channel
    .send({
      embeds: [
        {
          color,
          title: action,
          description: [
            `**Member:** <@${member.id}> (${member.user.tag})`,
            duration != null ? `**Shift time:** ${formatShiftTime(duration)}` : null,
            `**By:** <@${actor.id}>`,
          ]
            .filter(Boolean)
            .join('\n'),
          timestamp: new Date().toISOString(),
        },
      ],
    })
    .catch((error) => console.warn('Could not log the shift:', error.message));
}

async function startShift(guild, member, actor) {
  const key = shiftKey(guild.id, member.id);
  if (shiftState.active[key]) {
    return { ok: false, message: `<@${member.id}> is already on shift.` };
  }

  shiftState.active[key] = {
    startAt: Date.now(),
    breakStartedAt: null,
    breakMs: 0,
    by: actor.id,
  };
  saveShifts();

  await setShiftRoles(guild, member, 'start');
  await logShift(guild, { action: 'Shift started', member, actor });
  return { ok: true, action: 'shift started' };
}

async function toggleShiftBreak(guild, member, actor) {
  const key = shiftKey(guild.id, member.id);
  const record = shiftState.active[key];
  if (!record) {
    return { ok: false, message: `<@${member.id}> is not on shift.` };
  }

  if (record.breakStartedAt) {
    record.breakMs += Date.now() - record.breakStartedAt;
    record.breakStartedAt = null;
    saveShifts();
    await setShiftRoles(guild, member, 'resume');
    await logShift(guild, { action: 'Break ended', member, actor });
    return { ok: true, action: 'break ended' };
  }

  record.breakStartedAt = Date.now();
  saveShifts();
  await setShiftRoles(guild, member, 'break');
  await logShift(guild, { action: 'Break started', member, actor });
  return { ok: true, action: 'break started' };
}

async function endShift(guild, member, actor) {
  const key = shiftKey(guild.id, member.id);
  const record = shiftState.active[key];
  if (!record) {
    return { ok: false, message: `<@${member.id}> is not on shift.` };
  }

  const now = Date.now();
  const duration = activeShiftMs(record, now);
  const breakMs = record.breakMs + (record.breakStartedAt ? now - record.breakStartedAt : 0);

  shiftState.history.push({
    guildId: guild.id,
    userId: member.id,
    startAt: record.startAt,
    endAt: now,
    breakMs,
    by: record.by,
  });
  delete shiftState.active[key];
  saveShifts();

  await setShiftRoles(guild, member, 'end');
  await logShift(guild, { action: 'Shift ended', member, actor, duration });
  return { ok: true, action: 'shift ended', duration };
}

async function takeShiftAction(guild, member, actor, action) {
  if (action === 'start') return startShift(guild, member, actor);
  if (action === 'break') return toggleShiftBreak(guild, member, actor);
  return endShift(guild, member, actor);
}

function shiftTotals(guildId) {
  const totals = new Map();
  const add = (userId, ms) => totals.set(userId, (totals.get(userId) || 0) + ms);

  for (const entry of shiftState.history) {
    if (entry.guildId !== guildId) continue;
    add(entry.userId, Math.max(0, entry.endAt - entry.startAt - (entry.breakMs || 0)));
  }

  const prefix = `${guildId}:`;
  for (const [key, record] of Object.entries(shiftState.active)) {
    if (!key.startsWith(prefix)) continue;
    add(key.slice(prefix.length), activeShiftMs(record));
  }

  return totals;
}

function shiftPanelPayload(guildId, userId) {
  const record = activeShift(guildId, userId);
  const onBreak = Boolean(record?.breakStartedAt);

  const status = !record
    ? '⚪ **Off shift** — press **Start shift** when you begin moderating.'
    : onBreak
      ? `🟡 **On break** — ${formatShiftTime(activeShiftMs(record))} on shift.`
      : `🟢 **On shift** — ${formatShiftTime(activeShiftMs(record))}.`;

  return {
    embeds: [
      {
        color: !record ? 0x95a5a6 : onBreak ? 0xfee75c : 0x57f287,
        title: '🕐 Staff Shift',
        description: status,
        footer: { text: 'Breaks pause your timer • RLRP' },
        timestamp: new Date().toISOString(),
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 3,
            custom_id: 'shift_start',
            label: 'Start shift',
            emoji: { name: '▶️' },
            disabled: Boolean(record),
          },
          {
            type: 2,
            style: onBreak ? 1 : 2,
            custom_id: 'shift_break',
            label: onBreak ? 'End break' : 'Break',
            emoji: { name: '☕' },
            disabled: !record,
          },
          {
            type: 2,
            style: 4,
            custom_id: 'shift_end',
            label: 'End shift',
            emoji: { name: '⏹️' },
            disabled: !record,
          },
        ],
      },
    ],
  };
}

async function handleShiftCommand(interaction) {
  const guild = interaction.guild;
  const sub = interaction.options.getSubcommand();

  if (sub === 'manage') {
    if (!isStaffMember(interaction.member)) {
      return interaction.reply({ content: 'Only staff can use shifts.', ephemeral: true });
    }

    return interaction.reply({
      ...shiftPanelPayload(guild.id, interaction.user.id),
      ephemeral: true,
    });
  }

  if (sub === 'active') {
    const prefix = `${guild.id}:`;
    const rows = Object.entries(shiftState.active)
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, record]) => ({ userId: key.slice(prefix.length), record }))
      .sort((a, b) => a.record.startAt - b.record.startAt);

    if (!rows.length) {
      return interaction.reply({ content: 'Nobody is on shift right now.', ephemeral: true });
    }

    return interaction.reply({
      embeds: [
        {
          color: 0x57f287,
          title: `🕐 On shift (${rows.length})`,
          description: rows
            .map(({ userId, record }) => {
              const state = record.breakStartedAt ? '🟡 on break' : '🟢 on shift';
              return `${state} — <@${userId}> — ${formatShiftTime(activeShiftMs(record))}`;
            })
            .join('\n'),
          timestamp: new Date().toISOString(),
        },
      ],
    });
  }

  if (sub === 'leaderboard') {
    const totals = shiftTotals(guild.id);
    if (!totals.size) {
      return interaction.reply({ content: 'No shifts recorded yet.', ephemeral: true });
    }

    const top = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

    return interaction.reply({
      embeds: [
        {
          color: 0xf1c40f,
          title: '🏆 Shift Leaderboard',
          description: top
            .map(
              ([userId, total], index) =>
                `**${index + 1}.** <@${userId}> — **${formatShiftTime(total)}**`,
            )
            .join('\n'),
          footer: { text: 'All-time total • active shifts included' },
          timestamp: new Date().toISOString(),
        },
      ],
    });
  }

  if (sub === 'stats') {
    const user = interaction.options.getUser('user') ?? interaction.user;
    const total = shiftTotals(guild.id).get(user.id) ?? 0;
    const finished = shiftState.history.filter(
      (entry) => entry.guildId === guild.id && entry.userId === user.id,
    ).length;
    const active = activeShift(guild.id, user.id);

    return interaction.reply({
      embeds: [
        {
          color: 0x5865f2,
          title: `🕐 Shift stats — ${user.tag}`,
          fields: [
            { name: 'Total time', value: formatShiftTime(total), inline: true },
            { name: 'Shifts finished', value: String(finished), inline: true },
            {
              name: 'Status',
              value: active
                ? active.breakStartedAt
                  ? '🟡 On break'
                  : '🟢 On shift'
                : '⚪ Off shift',
              inline: true,
            },
          ],
          timestamp: new Date().toISOString(),
        },
      ],
    });
  }

  if (sub === 'admin') {
    if (!canManageShifts(interaction.member, guild)) {
      return interaction.reply({
        content:
          'Only **Owner**, **Developer**, **Community Manager**, or **Head Moderator** can manage shifts.',
        ephemeral: true,
      });
    }

    const user = interaction.options.getUser('user', true);
    const action = interaction.options.getString('action', true);
    const member = await guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.reply({ content: 'That user is not in this server.', ephemeral: true });
    }

    const result = await takeShiftAction(guild, member, interaction.member, action);
    if (!result.ok) return interaction.reply({ content: result.message, ephemeral: true });

    return interaction.reply({
      content: `✅ **${user.tag}** — ${result.action}.${
        result.duration != null ? ` Shift time: **${formatShiftTime(result.duration)}**.` : ''
      }`,
      ephemeral: true,
    });
  }
}

async function handleShiftButton(interaction) {
  if (!interaction.guild) return;

  if (!isStaffMember(interaction.member)) {
    return interaction.reply({ content: 'Only staff can use shifts.', ephemeral: true });
  }

  const action = interaction.customId.replace('shift_', '');
  const member = await interaction.guild.members
    .fetch({ user: interaction.user.id, force: true })
    .catch(() => interaction.member);

  const result = await takeShiftAction(interaction.guild, member, { id: interaction.user.id }, action);

  if (!result.ok) {
    return interaction.reply({ content: result.message, ephemeral: true });
  }

  await interaction
    .update(shiftPanelPayload(interaction.guild.id, interaction.user.id))
    .catch(() => {});
  await interaction
    .followUp({ content: `✅ ${result.action}.`, ephemeral: true })
    .catch(() => {});
}

loadShifts();

// ---------------------------------------------------------------------------
// Support tickets: panel button -> private channel -> claim -> transcript.
// ---------------------------------------------------------------------------

const TICKET_STATE_FILE = path.join(__dirname, 'data', 'tickets.json');
const ticketState = { counter: 0, open: {} };

function loadTicketState() {
  try {
    const raw = JSON.parse(fs.readFileSync(TICKET_STATE_FILE, 'utf8'));
    ticketState.counter = Number(raw.counter) || 0;
    ticketState.open = raw.open && typeof raw.open === 'object' ? raw.open : {};
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('Could not read the ticket state:', error.message);
    }
  }
}

function saveTicketState() {
  try {
    fs.mkdirSync(path.dirname(TICKET_STATE_FILE), { recursive: true });
    fs.writeFileSync(TICKET_STATE_FILE, JSON.stringify(ticketState, null, 2));
  } catch (error) {
    console.warn('Could not save the ticket state:', error.message);
  }
}

function ticketNumberLabel(number) {
  return `#${String(number).padStart(4, '0')}`;
}

function findOpenTicket(guildId, userId) {
  for (const [channelId, ticket] of Object.entries(ticketState.open)) {
    if (ticket.guildId === guildId && ticket.userId === userId) {
      return { channelId, ticket };
    }
  }
  return null;
}

function canClaimTickets(member, guild) {
  if (!member) return false;
  if (guild && guild.ownerId === member.id) return true;
  return TICKETS.claimRoleIds.some((roleId) => member.roles.cache.has(roleId));
}

function ticketPanelPayload() {
  return {
    embeds: [
      {
        color: 0x5865f2,
        title: '🎫 Support Tickets',
        description: [
          'Need help with something? Open a private ticket and the staff team will answer as soon as they can.',
          '',
          '**Before opening a ticket**',
          '• Check the support channel first — your question may already be answered.',
          '• One ticket at a time.',
          '• Include names, links, or screenshots in your reason when they help.',
        ].join('\n'),
        footer: { text: 'RLRP Support' },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 1,
            custom_id: 'ticket_create',
            label: 'Create Ticket',
            emoji: { name: '🎫' },
          },
        ],
      },
    ],
  };
}

function ticketWelcomeMessage(ticket) {
  return {
    content: `<@${ticket.userId}>`,
    embeds: [
      {
        color: 0x5865f2,
        title: `🎫 Ticket ${ticketNumberLabel(ticket.number)}`,
        description: `**Opened by:** <@${ticket.userId}>\n**Reason:**\n${ticket.reason || 'No reason given.'}`,
        fields: ticket.claimedBy
          ? [{ name: 'Claimed by', value: `<@${ticket.claimedBy}>`, inline: true }]
          : [],
        footer: { text: 'RLRP Support — a staff member will be with you shortly' },
        timestamp: ticket.createdAt,
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 2,
            custom_id: 'ticket_claim',
            label: ticket.claimedBy ? 'Claimed' : 'Claim',
            emoji: { name: '🙋' },
            disabled: Boolean(ticket.claimedBy),
          },
          {
            type: 2,
            style: 4,
            custom_id: 'ticket_close',
            label: 'Close',
            emoji: { name: '🔒' },
          },
        ],
      },
    ],
  };
}

async function postTicketPanel(interaction) {
  if (!canClaimTickets(interaction.member, interaction.guild)) {
    return interaction.reply({
      content: 'Only Owner, Developer, Community Manager, or Head Moderator can post the panel.',
      ephemeral: true,
    });
  }

  const channel =
    interaction.guild.channels.cache.get(TICKETS.panelChannelId) ?? interaction.channel;

  if (!channel || !channel.isTextBased()) {
    return interaction.reply({
      content: 'I can’t find the ticket panel channel. Check `TICKETS.panelChannelId` in config.js.',
      ephemeral: true,
    });
  }

  await channel.send(ticketPanelPayload());
  return interaction.reply({
    content: `Ticket panel posted in <#${channel.id}>.`,
    ephemeral: true,
  });
}

async function handleTicketCreate(interaction) {
  if (!interaction.guild) return;

  const existing = findOpenTicket(interaction.guild.id, interaction.user.id);
  if (existing) {
    return interaction.reply({
      content: `You already have a ticket open: <#${existing.channelId}>`,
      ephemeral: true,
    });
  }

  const modal = new ModalBuilder().setCustomId('ticket_modal').setTitle('Open a Support Ticket');
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('ticket_reason')
        .setLabel('What do you need help with?')
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('Explain the issue — names, links, or screenshots help.')
        .setMaxLength(500)
        .setRequired(true),
    ),
  );

  await interaction.showModal(modal);
}

async function handleTicketModal(interaction) {
  const guild = interaction.guild;
  if (!guild) return;

  const reason = interaction.fields.getTextInputValue('ticket_reason').trim();
  const existing = findOpenTicket(guild.id, interaction.user.id);

  if (existing) {
    return interaction.reply({
      content: `You already have a ticket open: <#${existing.channelId}>`,
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: true });

  const number = ticketState.counter + 1;
  const slug =
    interaction.user.username
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '')
      .slice(0, 20) || 'user';

  let channel;
  try {
    channel = await guild.channels.create({
      name: `ticket-${String(number).padStart(4, '0')}-${slug}`,
      type: ChannelType.GuildText,
      parent: TICKETS.categoryId,
      topic: `Ticket ${ticketNumberLabel(number)} • ${interaction.user.tag}`,
      permissionOverwrites: [
        {
          id: guild.roles.everyone.id,
          type: OverwriteType.Role,
          deny: [PermissionFlagsBits.ViewChannel],
        },
        {
          id: interaction.user.id,
          type: OverwriteType.Member,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
          ],
        },
        {
          id: TICKETS.staffRoleId,
          type: OverwriteType.Role,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageMessages,
            PermissionFlagsBits.AttachFiles,
          ],
        },
        {
          id: interaction.client.user.id,
          type: OverwriteType.Member,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.ManageMessages,
            PermissionFlagsBits.AttachFiles,
          ],
        },
      ],
    });
  } catch (error) {
    console.error('Failed to create ticket channel:', error);
    return interaction.editReply({
      content: 'I couldn’t create the ticket channel. Check that I have **Manage Channels**.',
    });
  }

  ticketState.counter = number;
  ticketState.open[channel.id] = {
    guildId: guild.id,
    userId: interaction.user.id,
    number,
    reason,
    claimedBy: null,
    createdAt: new Date().toISOString(),
    welcomeMessageId: null,
  };
  saveTicketState();

  const welcome = await channel.send(ticketWelcomeMessage(ticketState.open[channel.id]));
  ticketState.open[channel.id].welcomeMessageId = welcome.id;
  saveTicketState();

  return interaction.editReply({ content: `🎫 Your ticket is ready: <#${channel.id}>` });
}

async function handleTicketClaim(interaction) {
  const ticket = ticketState.open[interaction.channelId];

  if (!ticket) {
    return interaction.reply({
      content: 'This channel is not an open ticket.',
      ephemeral: true,
    });
  }

  if (!canClaimTickets(interaction.member, interaction.guild)) {
    return interaction.reply({
      content:
        'Only **Owner**, **Developer**, **Community Manager**, or **Head Moderator** can claim tickets.',
      ephemeral: true,
    });
  }

  if (ticket.claimedBy && ticket.claimedBy !== interaction.user.id) {
    return interaction.reply({
      content: `This ticket is already claimed by <@${ticket.claimedBy}>.`,
      ephemeral: true,
    });
  }

  ticket.claimedBy = interaction.user.id;
  saveTicketState();

  await interaction.channel.permissionOverwrites
    .edit(
      interaction.user.id,
      {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
      },
      { reason: `Ticket claimed by ${interaction.user.tag}` },
    )
    .catch(() => {});

  if (ticket.welcomeMessageId) {
    const message = await interaction.channel.messages
      .fetch(ticket.welcomeMessageId)
      .catch(() => null);
    if (message) await message.edit(ticketWelcomeMessage(ticket)).catch(() => {});
  }

  return interaction.reply({ content: `🙋 Claimed by <@${interaction.user.id}>.` });
}

async function handleTicketClose(interaction) {
  const ticket = ticketState.open[interaction.channelId];
  const allowed =
    canClaimTickets(interaction.member, interaction.guild) ||
    (ticket && ticket.userId === interaction.user.id);

  if (!allowed) {
    return interaction.reply({
      content: 'Only staff or the ticket owner can close this ticket.',
      ephemeral: true,
    });
  }

  return interaction.reply({
    content: 'Close this ticket? A transcript will be saved to the staff logs.',
    ephemeral: true,
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 4, custom_id: 'ticket_close_confirm', label: 'Close ticket' },
          { type: 2, style: 2, custom_id: 'ticket_close_cancel', label: 'Cancel' },
        ],
      },
    ],
  });
}

async function buildTicketTranscript(channel) {
  const messages = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (!messages || messages.size === 0) return null;

  return [...messages.values()]
    .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
    .map((message) => {
      const time = new Date(message.createdTimestamp)
        .toISOString()
        .replace('T', ' ')
        .slice(0, 16);
      const files = message.attachments.size
        ? ` [files: ${[...message.attachments.values()].map((file) => file.name).join(', ')}]`
        : '';
      return `[${time}] ${message.author.tag}: ${message.content || ''}${files}`;
    })
    .join('\n');
}

async function handleTicketCloseConfirm(interaction) {
  const ticket = ticketState.open[interaction.channelId];

  if (!ticket) {
    return interaction
      .update({ content: 'This ticket is no longer open.', embeds: [], components: [] })
      .catch(() => {});
  }

  const allowed =
    canClaimTickets(interaction.member, interaction.guild) ||
    ticket.userId === interaction.user.id;

  if (!allowed) {
    return interaction.reply({
      content: 'Only staff or the ticket owner can close this ticket.',
      ephemeral: true,
    });
  }

  await interaction.deferUpdate().catch(() => {});

  const transcript = await buildTicketTranscript(interaction.channel);
  const logChannel = await getTextChannel(interaction.guild, CHANNELS.staffLogs);

  if (logChannel) {
    const files = transcript
      ? [
          new AttachmentBuilder(Buffer.from(transcript, 'utf8'), {
            name: `ticket-${String(ticket.number).padStart(4, '0')}.txt`,
          }),
        ]
      : [];

    await logChannel
      .send({
        embeds: [
          {
            color: 0xed4245,
            title: `🎫 Ticket ${ticketNumberLabel(ticket.number)} closed`,
            fields: [
              { name: 'Opened by', value: `<@${ticket.userId}>`, inline: true },
              {
                name: 'Claimed by',
                value: ticket.claimedBy ? `<@${ticket.claimedBy}>` : 'Nobody',
                inline: true,
              },
              { name: 'Closed by', value: `<@${interaction.user.id}>`, inline: true },
              { name: 'Reason', value: ticket.reason || 'No reason given.' },
            ],
            timestamp: new Date().toISOString(),
          },
        ],
        files,
      })
      .catch((error) => console.error('Failed to log ticket transcript:', error));
  }

  delete ticketState.open[interaction.channelId];
  saveTicketState();

  await interaction
    .editReply({ content: '🔒 Closing ticket in 4 seconds — transcript saved.', embeds: [], components: [] })
    .catch(() => {});

  setTimeout(
    () => interaction.channel.delete(`Ticket closed by ${interaction.user.tag}`).catch(() => {}),
    4000,
  );
}

async function showServerStats(interaction) {
  const { guild } = interaction;
  await interaction.deferReply({ ephemeral: true });

  const fetched = await guild.members.fetch().catch(() => null);
  const list = fetched ? [...fetched.values()] : [...guild.members.cache.values()];
  const humans = list.filter((member) => !member.user.bot).length;
  const bots = list.length - humans;

  const staffRole = guild.roles.cache.get(TICKETS.staffRoleId);
  const staff = staffRole ? staffRole.members.size : 0;
  const openTickets = Object.values(ticketState.open).filter(
    (ticket) => ticket.guildId === guild.id,
  ).length;
  const afk = [...afkMembers.keys()].filter((key) => key.startsWith(`${guild.id}:`)).length;

  await interaction.editReply({
    embeds: [
      {
        color: 0x5865f2,
        title: `📊 ${guild.name}`,
        fields: [
          { name: 'Members', value: String(guild.memberCount), inline: true },
          { name: 'Humans', value: String(humans), inline: true },
          { name: 'Bots', value: String(bots), inline: true },
          { name: 'Staff', value: String(staff), inline: true },
          { name: 'Open tickets', value: String(openTickets), inline: true },
          { name: 'AFK', value: String(afk), inline: true },
        ],
        footer: { text: `Boosts: ${guild.premiumSubscriptionCount ?? 0} • RLRP` },
        timestamp: new Date().toISOString(),
      },
    ],
  });
}

loadTicketState();

// ---------------------------------------------------------------------------
// AFK: .afk [reason] marks a member away. Mentioning or replying to them tells
// everyone how long they've been gone; their next message clears it.
// ---------------------------------------------------------------------------

const AFK_STATE_FILE = path.join(__dirname, 'data', 'afk.json');
const AFK_COMMAND = '.afk';
const afkMembers = new Map(); // `${guildId}:${userId}` -> { reason, since }

function afkKey(guildId, userId) {
  return `${guildId}:${userId}`;
}

function loadAfk() {
  try {
    const raw = JSON.parse(fs.readFileSync(AFK_STATE_FILE, 'utf8'));
    for (const [key, state] of Object.entries(raw)) {
      if (!state || typeof state.since !== 'number') continue;
      afkMembers.set(key, {
        reason: typeof state.reason === 'string' && state.reason ? state.reason : null,
        since: state.since,
      });
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('Could not read the AFK state:', error.message);
    }
  }
}

function saveAfk() {
  try {
    fs.mkdirSync(path.dirname(AFK_STATE_FILE), { recursive: true });
    const plain = {};
    for (const [key, state] of afkMembers) plain[key] = state;
    fs.writeFileSync(AFK_STATE_FILE, JSON.stringify(plain, null, 2));
  } catch (error) {
    console.warn('Could not save the AFK state:', error.message);
  }
}

function afkDuration(since) {
  const minutes = Math.max(0, Math.floor((Date.now() - since) / 60000));
  if (minutes < 1) return 'less than a minute';
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const mins = minutes % 60;
    return mins ? `${hours}h ${mins}m` : `${hours}h`;
  }

  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

function afkNotice(userId, state) {
  const reason = state.reason ? ` — ${state.reason}` : '';
  return `😴 <@${userId}> has been AFK for **${afkDuration(state.since)}**${reason}.`;
}

async function handleAfk(message) {
  if (!message.guild || message.author.bot) return;
  if (typeof message.content !== 'string') return;

  const content = message.content.trim();
  const lower = content.toLowerCase();
  const key = afkKey(message.guild.id, message.author.id);

  if (lower === AFK_COMMAND || lower.startsWith(`${AFK_COMMAND} `)) {
    const reason = content.slice(AFK_COMMAND.length).trim();
    const existed = afkMembers.has(key);
    afkMembers.set(key, { reason: reason || null, since: Date.now() });
    saveAfk();

    return message
      .reply({
        content: existed
          ? `😴 AFK timer restarted${reason ? ` — ${reason}` : ''}.`
          : reason
            ? `😴 You're now AFK — ${reason}. I'll tell anyone who pings or replies to you.`
            : "😴 You're now AFK. I'll tell anyone who pings or replies to you.",
        allowedMentions: { repliedUser: true },
      })
      .catch(() => {});
  }

  const own = afkMembers.get(key);
  if (own) {
    afkMembers.delete(key);
    saveAfk();
    await message
      .reply({
        content: `👋 Welcome back <@${message.author.id}>! You were AFK for **${afkDuration(own.since)}**.`,
        allowedMentions: { repliedUser: true },
      })
      .catch(() => {});
  }

  const targets = new Set();
  for (const user of message.mentions.users.values()) {
    if (user.id !== message.author.id && !user.bot) targets.add(user.id);
  }
  if (message.mentions.repliedUser && message.mentions.repliedUser.id !== message.author.id) {
    targets.add(message.mentions.repliedUser.id);
  }

  const notices = [];
  for (const id of [...targets].slice(0, 3)) {
    const state = afkMembers.get(afkKey(message.guild.id, id));
    if (state) notices.push(afkNotice(id, state));
  }

  if (notices.length) {
    await message
      .reply({
        content: notices.join('\n'),
        allowedMentions: { repliedUser: false, parse: [] },
      })
      .catch(() => {});
  }
}

loadAfk();

// ---------------------------------------------------------------------------
// Auto-replies: a message that is just "code" gets the private server code.
// ---------------------------------------------------------------------------
const autoReplyCooldowns = new Map();
const AUTO_REPLY_COOLDOWN_MS = 10_000;

function normaliseTrigger(content) {
  return String(content || '')
    .trim()
    .toLowerCase()
    .replace(/[!?.,]+$/g, '')
    .trim();
}

async function handleAutoReply(message) {
  if (!message.guild || message.author.bot) return;
  if (typeof message.content !== 'string' || !message.content.trim()) return;

  const text = normaliseTrigger(message.content);
  const entry = AUTO_REPLIES.find((reply) => reply.trigger === text);
  if (!entry) return;

  // One reply per channel every 10 seconds, so spamming "code" can't flood it.
  const key = `${message.channelId}:${entry.trigger}`;
  const now = Date.now();
  if ((autoReplyCooldowns.get(key) ?? 0) > now) return;
  autoReplyCooldowns.set(key, now + AUTO_REPLY_COOLDOWN_MS);

  await message
    .reply({ content: entry.message, allowedMentions: { repliedUser: true } })
    .catch(() => {});
}

// ---------------------------------------------------------------------------
// Temporary mutes: rl!tempmute @user 30m [reason]
// ---------------------------------------------------------------------------

const TEMPMUTE_STATE_FILE = path.join(__dirname, 'data', 'tempmutes.json');
const tempMutes = new Map(); // `${guildId}:${userId}` -> { expiresAt, mutedBy, reason }
const tempMuteTimers = new Map();

function loadTempMutes() {
  try {
    const raw = JSON.parse(fs.readFileSync(TEMPMUTE_STATE_FILE, 'utf8'));
    for (const [key, state] of Object.entries(raw)) {
      if (!state || typeof state.expiresAt !== 'number') continue;
      tempMutes.set(key, {
        expiresAt: state.expiresAt,
        mutedBy: state.mutedBy || null,
        reason: typeof state.reason === 'string' ? state.reason : '',
      });
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('Could not read the temp mute state:', error.message);
    }
  }
}

function saveTempMutes() {
  try {
    fs.mkdirSync(path.dirname(TEMPMUTE_STATE_FILE), { recursive: true });
    const plain = {};
    for (const [key, state] of tempMutes) plain[key] = state;
    fs.writeFileSync(TEMPMUTE_STATE_FILE, JSON.stringify(plain, null, 2));
  } catch (error) {
    console.warn('Could not save the temp mute state:', error.message);
  }
}

function clearTempMuteTimer(key) {
  const timer = tempMuteTimers.get(key);
  if (timer) clearTimeout(timer);
  tempMuteTimers.delete(key);
}

function scheduleTempMute(key, state) {
  clearTempMuteTimer(key);
  const delay = Math.max(0, state.expiresAt - Date.now());
  const timer = setTimeout(
    () => endTempMute(key).catch((error) => console.error('Temp mute expiry failed:', error)),
    Math.min(delay, 2 ** 31 - 1),
  );
  tempMuteTimers.set(key, timer);
}

async function endTempMute(key) {
  const state = tempMutes.get(key);
  if (!state) return;

  tempMutes.delete(key);
  saveTempMutes();
  clearTempMuteTimer(key);

  const [guildId, userId] = key.split(':');
  const guild = client?.guilds?.cache?.get(guildId);
  if (!guild) return;

  const roleId = modRoleId('muted');
  const role = roleId ? guild.roles.cache.get(roleId) : null;
  const member = await guild.members.fetch(userId).catch(() => null);

  if (member && role && member.roles.cache.has(role.id)) {
    await member.roles.remove(role, 'Temporary mute expired').catch(() => {});
  }

  const channel = await getTextChannel(guild, CHANNELS.infractions);
  if (channel) {
    await channel
      .send({
        embeds: [
          {
            color: 0x57f287,
            title: 'Temp Mute Expired',
            description: `<@${userId}> — mute lifted automatically.`,
            timestamp: new Date().toISOString(),
          },
        ],
      })
      .catch(() => {});
  }
}

function resumeTempMutes() {
  for (const [key, state] of tempMutes) {
    scheduleTempMute(key, state);
  }
}

loadTempMutes();

// ---------------------------------------------------------------------------
// Prefix moderation commands: rl!mute @user, rl!warn @user, rl!kick, ...
// ---------------------------------------------------------------------------

const MOD_PREFIX_COMMANDS = [
  'mute',
  'tempmute',
  'unmute',
  'warn',
  'clearwarns',
  'kick',
  'ban',
  'unban',
  'timeout',
  'purge',
  'slowmode',
  'lock',
  'unlock',
  'help',
];

function parseDuration(value) {
  const match = /^(\d{1,3})(s|m|h|d)$/i.exec(String(value || ''));
  if (!match) return null;
  const factor = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2].toLowerCase()];
  return Number(match[1]) * factor;
}

function formatDurationMs(ms) {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

function modRoleId(typeValue) {
  return INFRACTIONS.find((entry) => entry.value === typeValue)?.roleId;
}

async function resolveModTarget(message, args) {
  const mentioned = message.mentions.members.first();
  if (mentioned) return mentioned;

  const id = args.find((arg) => /^\d{17,20}$/.test(arg));
  if (!id) return null;
  return message.guild.members.fetch(id).catch(() => null);
}

async function postModerationLog(guild, { action, target, moderator, reason }) {
  const channel = await getTextChannel(guild, CHANNELS.infractions);
  if (!channel) return;

  await channel
    .send({
      embeds: [
        {
          color: 0xed4245,
          title: `Moderation — ${action}`,
          description: [
            `**User:** ${target}`,
            `**Reason:** ${reason}`,
            `**By:** ${moderator}`,
            `**Source:** prefix command`,
          ].join('\n'),
          timestamp: new Date().toISOString(),
        },
      ],
    })
    .catch((error) => console.error('Failed to post moderation log:', error));
}

async function handlePrefixCommand(message) {
  if (!message.guild || message.author.bot) return;
  if (typeof message.content !== 'string') return;
  if (!message.content.toLowerCase().startsWith(PREFIX)) return;

  const raw = message.content.slice(PREFIX.length).trim();
  if (!raw) return;

  const [first, ...args] = raw.split(/\s+/);
  const command = first.toLowerCase();
  if (!MOD_PREFIX_COMMANDS.includes(command)) return;

  const reply = (content) =>
    message.reply({ content, allowedMentions: { repliedUser: false } }).catch(() => {});

  if (!isStaffMember(message.member)) {
    return reply('Only staff can use moderation commands.');
  }

  const guild = message.guild;
  const botMember = guild.members.me;

  if (command === 'help') {
    return reply(
      [
        '**Moderation commands**',
        '`rl!mute @user [reason]` — add the Muted role',
        '`rl!tempmute @user 30m [reason]` — mute that lifts itself',
        '`rl!unmute @user` — remove Muted/Timeout',
        '`rl!warn @user [reason]` — next warning level (1 → 3)',
        '`rl!clearwarns @user` — remove every warning role',
        '`rl!timeout @user 10m [reason]` — Discord timeout',
        '`rl!kick @user [reason]`',
        '`rl!ban @user [reason]`',
        '`rl!unban <user id> [reason]`',
        '`rl!purge 25` — delete the last 25 messages',
        '`rl!slowmode 10s` / `rl!slowmode off` — channel slowmode',
        '`rl!lock` / `rl!unlock` — stop or allow @everyone from chatting here',
      ].join('\n'),
    );
  }

  if (command === 'purge') {
    const count = Number(args.find((arg) => /^\d+$/.test(arg)));
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      return reply('Give a number between 1 and 100 — e.g. `rl!purge 25`.');
    }

    const deleted = await message.channel
      .bulkDelete(count, true)
      .catch((error) => {
        console.error('Purge failed:', error);
        return null;
      });

    if (!deleted) {
      return reply('I couldn’t delete those messages. I need **Manage Messages** there.');
    }

    const notice = await message.channel
      .send(`🧹 Deleted **${deleted.size}** message${deleted.size === 1 ? '' : 's'}.`)
      .catch(() => null);
    if (notice) setTimeout(() => notice.delete().catch(() => {}), 4000);
    return;
  }

  if (command === 'unban') {
    const id = args.find((arg) => /^\d{17,20}$/.test(arg));
    if (!id) return reply('Give the banned user’s ID — e.g. `rl!unban 123456789012345678 appealed`.');
    const reason = args.filter((arg) => arg !== id).join(' ').trim() || 'No reason provided';

    try {
      await guild.bans.remove(id, `Unban by ${message.author.tag}: ${reason}`);
    } catch (error) {
      console.error('Unban failed:', error);
      return reply(`I couldn’t unban that ID — make sure it’s actually banned.`);
    }

    await postModerationLog(guild, {
      action: 'Unban',
      target: `<@${id}> (${id})`,
      moderator: `<@${message.author.id}>`,
      reason,
    });
    return reply(`✅ Unbanned \`${id}\`.`);
  }

  if (command === 'slowmode') {
    const token = args[0]?.toLowerCase();
    let seconds = 0;

    if (token && token !== 'off' && token !== '0') {
      const parsed = parseDuration(token) ?? (/^\d+$/.test(token) ? Number(token) * 1000 : null);
      if (!parsed) {
        return reply('Use `rl!slowmode 10s`, `rl!slowmode 2m`, `rl!slowmode 30` or `rl!slowmode off`.');
      }
      seconds = Math.round(parsed / 1000);
    }

    if (seconds > 21600) seconds = 21600;

    try {
      await message.channel.setRateLimitPerUser(seconds, `Slowmode by ${message.author.tag}`);
    } catch (error) {
      console.error('Slowmode failed:', error);
      return reply('I couldn’t set slowmode. Check that I have **Manage Channels** here.');
    }

    return reply(seconds === 0 ? '▶️ Slowmode off.' : `🐌 Slowmode set to **${seconds}s**.`);
  }

  if (command === 'lock' || command === 'unlock') {
    const locked = command === 'lock';

    const updated = await message.channel.permissionOverwrites
      .edit(
        guild.roles.everyone,
        { SendMessages: locked ? false : null },
        { reason: `${locked ? 'Lock' : 'Unlock'} by ${message.author.tag}` },
      )
      .catch((error) => {
        console.error(`${command} failed:`, error);
        return null;
      });

    if (!updated) {
      return reply('I couldn’t change permissions here. Check that I have **Manage Channels**.');
    }

    await postModerationLog(guild, {
      action: locked ? 'Channel locked' : 'Channel unlocked',
      target: `<#${message.channel.id}>`,
      moderator: `<@${message.author.id}>`,
      reason: args.join(' ').trim() || 'No reason provided',
    });

    return reply(locked ? '🔒 Channel locked.' : '🔓 Channel unlocked.');
  }

  const target = await resolveModTarget(message, args);
  if (!target) return reply('Mention a member (or give their ID) to use this command.');

  if (target.id === message.author.id) return reply('You can’t moderate yourself.');
  if (target.id === client.user.id) return reply('I can’t moderate myself.');
  if (target.id === guild.ownerId) return reply('You can’t moderate the server owner.');
  if (target.roles.highest.position >= botMember.roles.highest.position) {
    return reply(`I can’t manage **${target.user.tag}** — their highest role is at or above mine.`);
  }

  const reason =
    args
      .filter((arg) => !/^<@!?\d+>$/.test(arg) && !/^\d{17,20}$/.test(arg))
      .filter((arg) => !parseDuration(arg))
      .join(' ')
      .trim() || 'No reason provided';

  if (command === 'tempmute') {
    const durationToken = args.find((arg) => parseDuration(arg));
    if (!durationToken) {
      return reply('Give a duration — e.g. `rl!tempmute @user 30m spamming`.');
    }

    const duration = Math.min(parseDuration(durationToken), 28 * 86400000);
    const role = guild.roles.cache.get(modRoleId('muted'));
    if (!role) return reply('The **Muted** role is missing from the server.');

    await target.roles.add(role, `Temp mute by ${message.author.tag}: ${reason}`).catch(() => {});

    const key = `${guild.id}:${target.id}`;
    const state = {
      expiresAt: Date.now() + duration,
      mutedBy: message.author.id,
      reason,
    };
    tempMutes.set(key, state);
    saveTempMutes();
    scheduleTempMute(key, state);

    const label = formatDurationMs(duration);
    await postModerationLog(guild, {
      action: 'Temp mute',
      target: `<@${target.id}> (${target.user.tag})`,
      moderator: `<@${message.author.id}>`,
      reason: `${reason} — ${label}`,
    });

    return reply(`🔇 **${target.user.tag}** muted for **${label}** — ${reason}`);
  }

  if (command === 'mute') {
    const role = guild.roles.cache.get(modRoleId('muted'));
    if (!role) return reply('The **Muted** role is missing from the server.');

    const key = `${guild.id}:${target.id}`;
    if (tempMutes.delete(key)) {
      saveTempMutes();
      clearTempMuteTimer(key);
    }

    if (target.roles.cache.has(role.id)) {
      return reply(`**${target.user.tag}** is already muted — now permanent.`);
    }

    await target.roles.add(role, `Mute by ${message.author.tag}: ${reason}`);
    await postModerationLog(guild, {
      action: 'Mute',
      target: `<@${target.id}> (${target.user.tag})`,
      moderator: `<@${message.author.id}>`,
      reason,
    });
    return reply(`🔇 **${target.user.tag}** muted — ${reason}`);
  }

  if (command === 'unmute') {
    const ids = [modRoleId('muted'), modRoleId('timeout')].filter(Boolean);
    const held = ids
      .map((id) => guild.roles.cache.get(id))
      .filter((role) => role && target.roles.cache.has(role.id));

    const key = `${guild.id}:${target.id}`;
    if (tempMutes.delete(key)) {
      saveTempMutes();
      clearTempMuteTimer(key);
    }

    await target.timeout(null, `Unmute by ${message.author.tag}`).catch(() => {});

    if (!held.length) return reply(`**${target.user.tag}** isn’t muted.`);

    await target.roles.remove(held, `Unmute by ${message.author.tag}`);
    await postModerationLog(guild, {
      action: 'Unmute',
      target: `<@${target.id}> (${target.user.tag})`,
      moderator: `<@${message.author.id}>`,
      reason: 'Mute lifted',
    });
    return reply(`🔊 **${target.user.tag}** unmuted.`);
  }

  if (command === 'warn') {
    const warnRoles = ['warning_1', 'warning_2', 'warning_3']
      .map((value) => modRoleId(value))
      .filter(Boolean);
    const nextId = warnRoles.find((id) => !target.roles.cache.has(id));
    const nextRole = nextId ? guild.roles.cache.get(nextId) : null;

    if (!nextRole) {
      return reply(`**${target.user.tag}** already has all three warnings.`);
    }

    await target.roles.add(nextRole, `Warning by ${message.author.tag}: ${reason}`);
    await postModerationLog(guild, {
      action: nextRole.name,
      target: `<@${target.id}> (${target.user.tag})`,
      moderator: `<@${message.author.id}>`,
      reason,
    });
    return reply(`⚠️ **${target.user.tag}** — **${nextRole.name}** applied.`);
  }

  if (command === 'clearwarns') {
    const warnRoles = ['warning_1', 'warning_2', 'warning_3']
      .map((value) => modRoleId(value))
      .map((id) => (id ? guild.roles.cache.get(id) : null))
      .filter((role) => role && target.roles.cache.has(role.id));

    if (!warnRoles.length) {
      return reply(`**${target.user.tag}** has no warnings.`);
    }

    await target.roles.remove(warnRoles, `Warnings cleared by ${message.author.tag}`);
    await postModerationLog(guild, {
      action: 'Warnings cleared',
      target: `<@${target.id}> (${target.user.tag})`,
      moderator: `<@${message.author.id}>`,
      reason: warnRoles.map((role) => role.name).join(', '),
    });

    return reply(`🧽 Cleared **${warnRoles.length}** warning(s) for **${target.user.tag}**.`);
  }

  if (command === 'timeout') {
    const durationToken = args.find((arg) => parseDuration(arg));
    const duration = Math.min(
      parseDuration(durationToken) ?? 10 * 60000,
      28 * 86400000,
    );

    try {
      await target.timeout(duration, `Timeout by ${message.author.tag}: ${reason}`);
    } catch (error) {
      console.error('Timeout failed:', error);
      return reply('I couldn’t time them out. Check that I have **Moderate Members**.');
    }

    await postModerationLog(guild, {
      action: 'Timeout',
      target: `<@${target.id}> (${target.user.tag})`,
      moderator: `<@${message.author.id}>`,
      reason: `${reason} — ${Math.round(duration / 60000)} min`,
    });
    return reply(
      `⏳ **${target.user.tag}** timed out for **${Math.round(duration / 60000)} min** — ${reason}`,
    );
  }

  if (command === 'kick') {
    try {
      await target.kick(`Kick by ${message.author.tag}: ${reason}`);
    } catch (error) {
      console.error('Kick failed:', error);
      return reply('I couldn’t kick them. Check that I have **Kick Members** and a higher role.');
    }

    await postModerationLog(guild, {
      action: 'Kick',
      target: `<@${target.id}> (${target.user.tag})`,
      moderator: `<@${message.author.id}>`,
      reason,
    });
    return reply(`👢 **${target.user.tag}** kicked — ${reason}`);
  }

  if (command === 'ban') {
    try {
      await guild.members.ban(target.id, {
        reason: `Ban by ${message.author.tag}: ${reason}`,
      });
    } catch (error) {
      console.error('Ban failed:', error);
      return reply('I couldn’t ban them. Check that I have **Ban Members** and a higher role.');
    }

    await postModerationLog(guild, {
      action: 'Ban',
      target: `<@${target.id}> (${target.user.tag})`,
      moderator: `<@${message.author.id}>`,
      reason,
    });
    return reply(`🔨 **${target.user.tag}** banned — ${reason}`);
  }
}

async function shutdown() {
  console.log('Shutting down...');
  await client.destroy();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

function createClient({ members = false, content = true } = {}) {
  const intents = [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages];
  if (members) intents.push(GatewayIntentBits.GuildMembers);
  if (content) intents.push(GatewayIntentBits.MessageContent);
  return new Client({ intents });
}

function warnMembersIntent() {
  console.warn(
    'Server Members intent is not enabled in the Developer Portal — starting without it.\n' +
      'Enable it at https://discord.com/developers/applications/1581324996112945356/bot ' +
      'to rename every member at once and to react to manual role changes.',
  );
}

function warnContentIntent() {
  console.warn(
    'Message Content intent is not enabled in the Developer Portal — prefix commands (rl!mute, rl!warn, …) are off.\n' +
      'Enable it at https://discord.com/developers/applications/1581324996112945356/bot → Bot → ' +
      'Privileged Gateway Intents → Message Content Intent.',
  );
}

// ---------------------------------------------------------------------------
// #updates: announce each newly deployed version once per server.
// ---------------------------------------------------------------------------

const UPDATE_STATE_FILE = path.join(__dirname, 'data', 'updates.json');

function readUpdateState() {
  try {
    return JSON.parse(fs.readFileSync(UPDATE_STATE_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveUpdateState(state) {
  try {
    fs.mkdirSync(path.dirname(UPDATE_STATE_FILE), { recursive: true });
    fs.writeFileSync(UPDATE_STATE_FILE, JSON.stringify(state, null, 2));
  } catch (error) {
    console.warn('Could not save the update state:', error.message);
  }
}

async function fetchCommitSummary(commit) {
  if (!commit) return null;

  try {
    const response = await fetch(
      `https://api.github.com/repos/Reyanskk/rlrp-bot/commits/${commit}`,
      { headers: { 'User-Agent': 'rlrp-bot' } },
    );
    if (!response.ok) return null;
    const data = await response.json();
    return data.commit?.message?.split('\n')[0]?.trim() || null;
  } catch {
    return null;
  }
}

async function announceVersionUpdate() {
  if (!CHANNELS.updates) return;
  if (process.env.SKIP_UPDATE_ANNOUNCE === '1') return;

  const commit = readBuildCommit();
  const signature = `${BOT_VERSION}:${commit ?? 'nogit'}`;
  const state = readUpdateState();
  const summary = await fetchCommitSummary(commit);

  let changed = false;

  for (const guild of client.guilds.cache.values()) {
    if (state[guild.id] === signature) continue;

    const channel = await getTextChannel(guild, CHANNELS.updates);
    if (!channel) continue;

    await channel
      .send({
        embeds: [
          {
            color: 0x57f287,
            title: '📢 Bot Update',
            description:
              summary ||
              (commit
                ? `A new build is live — [view the commit](https://github.com/Reyanskk/rlrp-bot/commit/${commit}).`
                : 'A new build is live.'),
            fields: [
              { name: 'Version', value: `v${BOT_VERSION}`, inline: true },
              { name: 'Commit', value: commit ? `\`${commit}\`` : 'unknown', inline: true },
            ],
            timestamp: new Date().toISOString(),
            footer: { text: 'RLRP | Real Life Roleplay' },
          },
        ],
      })
      .catch((error) => console.warn(`Could not post the update in ${guild.name}:`, error.message));

    state[guild.id] = signature;
    changed = true;
  }

  if (changed) saveUpdateState(state);
}

async function start() {
  const plans = [
    { members: true, content: true },
    { members: false, content: true },
    { members: false, content: false },
  ];

  for (let index = 0; index < plans.length; index++) {
    const plan = plans[index];
    client = createClient(plan);
    registerClientHandlers(client);

    try {
      await client.login(token);

      if (!plan.members) warnMembersIntent();
      if (!plan.content) warnContentIntent();
      return;
    } catch (error) {
      if (!/disallowed intents/i.test(String(error?.message || ''))) throw error;

      console.warn(
        `Discord rejected privileged intents (attempt ${index + 1}/${plans.length}) — retrying with fewer.`,
      );
      await client.destroy().catch(() => {});
    }
  }

  throw new Error(
    'Discord rejected every intent combination. Check the Developer Portal → Bot → Privileged Gateway Intents.',
  );
}

start().catch((error) => {
  console.error('Failed to start the bot:', error);
  process.exit(1);
});
