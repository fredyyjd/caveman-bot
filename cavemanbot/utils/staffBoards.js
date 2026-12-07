const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const points = require('./points');
const schematics = require('./schematics');
const giveawayStats = require('./giveawayStats');
const schematicCfg = require('../schematicConfig');
const { isStaff } = require('./permissions');
const config = require('../config');

function updatedText() {
  let when;
  try {
    when = new Date().toLocaleString('en-US', {
      timeZone: config.timezone || undefined,
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    when = new Date().toLocaleString('en-US');
  }
  return `Updated ${when}`;
}

const MEDALS = ['🥇', '🥈', '🥉'];

function rankLines(entries, format) {
  return entries.map((entry, i) => {
    const rank = MEDALS[i] || `**${i + 1}.**`;
    return `${rank} <@${entry.userId}> — ${format(entry)}`;
  });
}

const PAGES = [
  { key: 'points', id: 'staff_lb_points', label: 'Staff Points' },
  { key: 'schematics', id: 'staff_lb_schematics', label: 'Schematic Posts' },
  { key: 'giveaways', id: 'staff_lb_giveaways', label: 'Giveaways' },
];

function navRow(active) {
  const index = Math.max(0, PAGES.findIndex((p) => p.key === active));
  const prev = PAGES[(index - 1 + PAGES.length) % PAGES.length];
  const next = PAGES[(index + 1) % PAGES.length];
  const current = PAGES[index];

  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(prev.id)
      .setEmoji('◀️')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('staff_lb_current')
      .setLabel(`${current.label} (${index + 1}/${PAGES.length})`)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId(next.id)
      .setEmoji('▶️')
      .setStyle(ButtonStyle.Primary)
  );
}

function buildPointsBoard() {
  const list = Object.entries(points.getAll())
    .map(([userId, pts]) => ({ userId, pts }))
    .filter((entry) => entry.pts > 0)
    .sort((a, b) => b.pts - a.pts);

  const description = list.length
    ? rankLines(list, (entry) => `${entry.pts} pts`).join('\n').slice(0, 4096)
    : 'No one has earned any points yet.';

  const embed = new EmbedBuilder()
    .setTitle('🏆 Staff Leaderboard')
    .setDescription(description)
    .setColor(0x2b2d31)
    .setFooter({ text: `Earn points in tickets — Rename: 3 pts, Close: 2 pts - ${updatedText()}` });

  return { embeds: [embed], components: [navRow('points')] };
}

function pointsFor(userId, posts) {
  const custom = (schematicCfg.pointsPerPostOverrides || {})[String(userId)];
  const rate = typeof custom === 'number' ? custom : schematicCfg.pointsPerPost;
  return Math.round(posts * rate * 100) / 100;
}

function buildSchematicBoard() {
  const perPost = schematicCfg.pointsPerPost;
  const list = Object.entries(schematics.getWeekly())
    .map(([userId, posts]) => ({ userId, posts, pts: pointsFor(userId, posts) }))
    .filter((entry) => entry.posts > 0)
    .sort((a, b) => b.pts - a.pts || b.posts - a.posts);

  const description = list.length
    ? rankLines(list, (entry) => `${entry.posts} ${entry.posts === 1 ? 'post' : 'posts'} — ${entry.pts} pts`)
        .join('\n')
        .slice(0, 4096)
    : 'No schematics have been posted this week.';

  const embed = new EmbedBuilder()
    .setTitle('Schematic Posts Leaderboard')
    .setDescription(description)
    .setColor(0x2b2d31)
    .setFooter({ text: `Each schematic post earns ${perPost} pts - ${updatedText()}` });

  return { embeds: [embed], components: [navRow('schematics')] };
}

function buildGiveawayBoard() {
  const list = Object.entries(giveawayStats.getWeekly())
    .map(([userId, count]) => ({ userId, count }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);

  const description = list.length
    ? rankLines(list, (entry) => `${entry.count} ${entry.count === 1 ? 'giveaway' : 'giveaways'}`)
        .join('\n')
        .slice(0, 4096)
    : 'No giveaways have been hosted this week.';

  const embed = new EmbedBuilder()
    .setTitle('Giveaways Leaderboard')
    .setDescription(description)
    .setColor(0x2b2d31)
    .setFooter({ text: `Counts giveaways you host - ${updatedText()}` });

  return { embeds: [embed], components: [navRow('giveaways')] };
}

async function handleStaffBoardButton(interaction) {
  if (!isStaff(interaction.member)) {
    return interaction.reply({ content: 'You do not have permission to use this.', ephemeral: true });
  }
  let board;
  if (interaction.customId === 'staff_lb_schematics') board = buildSchematicBoard();
  else if (interaction.customId === 'staff_lb_giveaways') board = buildGiveawayBoard();
  else board = buildPointsBoard();
  await interaction.update(board);
}

module.exports = { buildPointsBoard, buildSchematicBoard, buildGiveawayBoard, handleStaffBoardButton };
