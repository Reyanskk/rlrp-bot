// Infraction types mapped to the roles in the RLRP server.
// kind: 'role' adds the role, 'ban' bans the user.
const INFRACTIONS = [
  { value: 'verbal_warning', label: 'Verbal Warning', kind: 'role', roleId: '1581046198092038344' },
  { value: 'warning_1', label: 'Warning 1', kind: 'role', roleId: '1581046314526056482' },
  { value: 'warning_2', label: 'Warning 2', kind: 'role', roleId: '1581046454083125378' },
  { value: 'warning_3', label: 'Warning 3 (Final)', kind: 'role', roleId: '1581046502480937161' },
  { value: 'muted', label: 'Muted', kind: 'role', roleId: '1581046540628267049' },
  { value: 'timeout', label: 'Timeout', kind: 'role', roleId: '1581046592285184091' },
  { value: 'suspended', label: 'Suspended', kind: 'role', roleId: '1581046628423434280' },
  { value: 'banned', label: 'Banned', kind: 'ban' },
  { value: 'staff_strike_1', label: 'Staff Strike 1', kind: 'role', roleId: '1581047467489886329' },
  { value: 'staff_strike_2', label: 'Staff Strike 2', kind: 'role', roleId: '1581047505985077468' },
  { value: 'staff_strike_3', label: 'Staff Strike 3', kind: 'role', roleId: '1581336423267832010' },
  { value: 'staff_demotion', label: 'Staff Demotion', kind: 'role', roleId: '1581048051441602741' },
  { value: 'staff_suspension', label: 'Staff Suspension', kind: 'role', roleId: '1581048068462223552' },
  { value: 'staff_termination', label: 'Staff Termination (Ban)', kind: 'ban' },
];

// Anyone with one of these words in a role name can use /infract.
const STAFF_ROLE_KEYWORDS = [
  'moderator',
  'administrator',
  'community manager',
  'owner',
  'developer',
  'staff',
];

// Staff promotion ladder, bottom → top. These are the roles /promote and
// /demote move through. IDs match the RLRP server.
// `prefix` is shown in front of the member's nickname: [SA] Username.
const PROMOTION_LADDER = [
  { name: 'Trial Moderator', roleId: '1580962274250592330', prefix: 'TM' },
  { name: 'Junior Moderator', roleId: '1580962522138157156', prefix: 'JM' },
  { name: 'Moderator', roleId: '1580963037937017003', prefix: 'M' },
  { name: 'Senior Moderator', roleId: '1580963600103776439', prefix: 'SM' },
  { name: 'Head Moderator', roleId: '1580963479077003305', prefix: 'HM' },
  { name: 'Junior Administrator', roleId: '1581412624103374848', prefix: 'JA' },
  { name: 'Administrator', roleId: '1580963549927309413', prefix: 'ADM' },
  { name: 'Senior Administrator', roleId: '1581412232950972550', prefix: 'SA' },
  { name: 'Head Administrator', roleId: '1582007097695019123', prefix: 'HA' },
  { name: 'Community Manager', roleId: '1580963748469018714', prefix: 'CM' },
  { name: 'Developer', roleId: '1580980326157783171', prefix: 'DEV' },
  { name: 'Owner', roleId: '1580963848339460136', prefix: 'OWN' },
];

// The only roles that can promote/demote (the server owner can always do it).
const PROMOTION_MANAGER_ROLE_IDS = [
  '1580963748469018714', // Community Manager
  '1580980326157783171', // Developer
  '1580963848339460136', // Owner
];

// Only these ranks can run the rl! text moderation commands.
const MOD_PREFIX_ROLE_IDS = [
  '1580963848339460136', // Owner
  '1580980326157783171', // Developer
  '1580963748469018714', // Community Manager
  '1582007097695019123', // Head Administrator
];

// Leave of Absence (/loa). Requests are posted in #loa-request and decided by
// the four manager ranks.
const LOA = {
  roleId: '1581199918947639397', // On LOA
  requestChannelId: '1581199467854696531', // 🟥・loa-request
  logChannelId: '1580998271063564450', // 📝・ownership-logs
  managerRoleIds: MOD_PREFIX_ROLE_IDS,
  maxDays: 180,
};

// Staff applications. The #become-staff button opens a form, and submissions
// land in the managers-only review channel.
const STAFF_APPLICATIONS = {
  reviewChannelId: '1582010011134066768', // 📋・staff-applications
  managerRoleIds: MOD_PREFIX_ROLE_IDS,
  cooldownDays: 7,
};

// Weekly staff quotas (/quota).
const QUOTAS = {
  managerRoleIds: MOD_PREFIX_ROLE_IDS,
  defaultWeeklyHours: 3,
  minWeeklyHours: 1,
  maxWeeklyHours: 40,
};

// Prefix used for text moderation commands (rl!mute @user, rl!warn @user, ...)
const PREFIX = 'rl!';

// Messages that are just one of these words get an instant reply.
// Matching ignores case and trailing punctuation, so "code", "Code?" and
// "CODE!" all trigger.
const AUTO_REPLIES = [
  {
    trigger: 'code',
    message:
      '🚨 **Emergency Hamburg private server code:** `rd0ev5ei`\nJump in and join the crew!',
  },
];

// Channels where public records are posted.
const CHANNELS = {
  infractions: '1581207782491955230', // 📉・infractions
  promotions: '1581209360569208832', // 📈・promotions
  staffLogs: '1580998271063564450', // 📝・staff-logs
};

// Trial Moderator + Staff roles handed out by the #become-staff button.
const STAFF_APPLY_ROLE_IDS = ['1580962274250592330', '1581205979050283038'];
const STAFF_APPLY_BUTTON_ID = 'become_staff_apply';

// Support tickets.
const TICKETS = {
  categoryId: '1581601919628091392', // 🎫・Tickets
  panelChannelId: '1581694886476914853', // 🎫・create-a-ticket
  staffRoleId: '1581205979050283038', // Staff
  // Only these ranks can claim a ticket.
  claimRoleIds: [
    '1580963848339460136', // Owner
    '1580980326157783171', // Developer
    '1580963748469018714', // Community Manager
    '1580963479077003305', // Head Moderator
  ],
};

// Staff shifts.
const SHIFTS = {
  onShiftRoleId: '1580971366671192104', // On Shift
  onBreakRoleId: '1581012658935562382', // On break
  logChannelId: '1581700054232735906', // 🕐・shift-logs
  managerRoleIds: [
    '1580963848339460136', // Owner
    '1580980326157783171', // Developer
    '1580963748469018714', // Community Manager
    '1580963479077003305', // Head Moderator
  ],
};

// Server Start-Up votes (/ssu).
const SSU = {
  channelId: '1581190046437081162', // 📣・staff-sub-announcement
  announceChannelId: '1581699873588387901', // 🎉・ssu-hosted
  announceRoleId: '1580999348714479779', // Member — pinged when an SSU is hosted
  staffRoleId: '1581205979050283038', // Staff
  ownerRoleId: '1580963848339460136', // Owner
  voteButtonId: 'ssu_vote',
  durationMinutes: 30,
};

module.exports = {
  INFRACTIONS,
  STAFF_ROLE_KEYWORDS,
  PROMOTION_LADDER,
  PROMOTION_MANAGER_ROLE_IDS,
  MOD_PREFIX_ROLE_IDS,
  LOA,
  STAFF_APPLICATIONS,
  QUOTAS,
  CHANNELS,
  STAFF_APPLY_ROLE_IDS,
  STAFF_APPLY_BUTTON_ID,
  SSU,
  PREFIX,
  AUTO_REPLIES,
  TICKETS,
  SHIFTS,
};
