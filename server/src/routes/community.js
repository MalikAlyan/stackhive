// Tags, users, profiles, notifications and public stats.
const express = require('express');
const { z } = require('zod');
const { query, one, placeholders } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/validate');
const { BADGES } = require('../services/badges');
const { REP, PRIVILEGES } = require('../services/reputation');
const { listQuestions } = require('../services/posts');

const router = express.Router();

router.get('/stats', async (req, res) => {
  const [q, a, u, answered, t] = await Promise.all([
    one('SELECT COUNT(*)::int AS n FROM questions'),
    one('SELECT COUNT(*)::int AS n FROM answers'),
    one('SELECT COUNT(*)::int AS n FROM users'),
    one('SELECT COUNT(*)::int AS n FROM questions WHERE answer_count > 0'),
    one('SELECT COUNT(*)::int AS n FROM tags'),
  ]);
  res.json({
    questions: q.n, answers: a.n, users: u.n, tags: t.n,
    answeredPercent: q.n ? Math.round((answered.n / q.n) * 100) : 0,
  });
});

router.get('/meta', (req, res) => {
  res.json({
    reputation: REP, privileges: PRIVILEGES,
    badges: BADGES.map(({ name, tier, description }) => ({ name, tier, description })),
  });
});

const tagQuery = z.object({
  search: z.string().max(40).optional().default(''),
  sort: z.enum(['popular', 'name']).optional().default('popular'),
});

router.get('/tags', validate(tagQuery, 'query'), async (req, res) => {
  const { search, sort } = req.valid;
  const rows = await query(
    `SELECT t.id, t.name, t.description, COUNT(qt.question_id)::int AS question_count
     FROM tags t LEFT JOIN question_tags qt ON qt.tag_id = t.id
     WHERE t.name ILIKE $1
     GROUP BY t.id, t.name, t.description
     ORDER BY ${sort === 'name' ? 't.name ASC' : 'question_count DESC, t.name ASC'}`,
    [`%${search}%`]
  );
  res.json({ tags: rows.map((r) => ({ name: r.name, description: r.description, questionCount: r.question_count })) });
});

router.get('/tags/:name', async (req, res) => {
  const tag = await one('SELECT id, name, description FROM tags WHERE name = $1', [req.params.name.toLowerCase()]);
  if (!tag) throw new HttpError(404, 'That tag does not exist.');
  const count = await one('SELECT COUNT(*)::int AS n FROM question_tags WHERE tag_id = $1', [tag.id]);
  res.json({ tag: { name: tag.name, description: tag.description, questionCount: count.n } });
});

const userQuery = z.object({
  search: z.string().max(40).optional().default(''),
  sort: z.enum(['reputation', 'newest', 'name']).optional().default('reputation'),
  page: z.coerce.number().int().min(1).optional().default(1),
});
const USER_SORT = { reputation: 'reputation DESC, id ASC', newest: 'created_at DESC', name: 'display_name ASC' };

router.get('/users', validate(userQuery, 'query'), async (req, res) => {
  const { search, sort, page } = req.valid;
  const limit = 24;
  const params = [`%${search}%`];
  const where = 'WHERE username ILIKE $1 OR display_name ILIKE $1';
  const total = await one(`SELECT COUNT(*)::int AS n FROM users ${where}`, params);
  const users = await query(
    `SELECT id, username, display_name, reputation, avatar_color, location, role, created_at FROM users ${where}
     ORDER BY ${USER_SORT[sort]} LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
    params
  );
  const ids = users.map((u) => u.id);
  const counts = {};
  if (ids.length) {
    const ph = placeholders(ids.length);
    const [qs, as] = await Promise.all([
      query(`SELECT user_id, COUNT(*)::int AS n FROM questions WHERE user_id IN (${ph}) GROUP BY user_id`, ids),
      query(`SELECT user_id, COUNT(*)::int AS n FROM answers WHERE user_id IN (${ph}) GROUP BY user_id`, ids),
    ]);
    for (const r of qs) (counts[r.user_id] ||= {}).questions = r.n;
    for (const r of as) (counts[r.user_id] ||= {}).answers = r.n;
  }
  res.json({
    users: users.map((u) => ({
      id: u.id, username: u.username, displayName: u.display_name, reputation: u.reputation,
      avatarColor: u.avatar_color, location: u.location, role: u.role, createdAt: u.created_at,
      questions: counts[u.id]?.questions || 0, answers: counts[u.id]?.answers || 0,
    })),
    total: total.n, page, pages: Math.max(1, Math.ceil(total.n / limit)),
  });
});

router.get('/users/:username', async (req, res) => {
  const u = await one('SELECT * FROM users WHERE LOWER(username) = LOWER($1)', [req.params.username]);
  if (!u) throw new HttpError(404, 'That user does not exist.');
  const [qCount, aCount, accepted, rank, badges, topAnswers, repEvents, tagRows] = await Promise.all([
    one('SELECT COUNT(*)::int AS n FROM questions WHERE user_id = $1', [u.id]),
    one('SELECT COUNT(*)::int AS n FROM answers WHERE user_id = $1', [u.id]),
    one('SELECT COUNT(*)::int AS n FROM answers WHERE user_id = $1 AND is_accepted = TRUE', [u.id]),
    one('SELECT COUNT(*)::int AS n FROM users WHERE reputation > $1', [u.reputation]),
    query('SELECT name, tier, awarded_at FROM badges WHERE user_id = $1 ORDER BY awarded_at DESC', [u.id]),
    query(
      `SELECT a.id, a.score, a.is_accepted, a.created_at, q.id AS question_id, q.title
       FROM answers a JOIN questions q ON q.id = a.question_id WHERE a.user_id = $1
       ORDER BY a.score DESC, a.created_at DESC LIMIT 10`,
      [u.id]
    ),
    query('SELECT delta, reason, link, created_at FROM reputation_events WHERE user_id = $1 ORDER BY created_at DESC LIMIT 40', [u.id]),
    query(
      `SELECT t.name, COUNT(*)::int AS n FROM question_tags qt JOIN tags t ON t.id = qt.tag_id
       WHERE qt.question_id IN (SELECT id FROM questions WHERE user_id = $1)
          OR qt.question_id IN (SELECT question_id FROM answers WHERE user_id = $1)
       GROUP BY t.name ORDER BY n DESC, t.name ASC LIMIT 8`,
      [u.id]
    ),
  ]);
  const questions = await listQuestions({ userId: u.id, sort: 'votes', limit: 10 });
  res.json({
    user: {
      id: u.id, username: u.username, displayName: u.display_name, bio: u.bio, location: u.location,
      website: u.website, role: u.role, reputation: u.reputation, avatarColor: u.avatar_color, createdAt: u.created_at,
    },
    stats: { questions: qCount.n, answers: aCount.n, accepted: accepted.n, rank: rank.n + 1 },
    badges: badges.map((b) => ({ name: b.name, tier: b.tier, awardedAt: b.awarded_at })),
    topTags: tagRows.map((t) => ({ name: t.name, count: t.n })),
    questions: questions.questions,
    answers: topAnswers.map((a) => ({
      id: a.id, score: a.score, isAccepted: a.is_accepted, createdAt: a.created_at, questionId: a.question_id, title: a.title,
    })),
    reputationHistory: repEvents.map((e) => ({ delta: e.delta, reason: e.reason, link: e.link, createdAt: e.created_at })),
  });
});

const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'must be at least 2 characters').max(40),
  bio: z.string().trim().max(400).optional().default(''),
  location: z.string().trim().max(60).optional().default(''),
  website: z.union([z.literal(''), z.string().trim().url('must be a full URL starting with https://').max(200)]).optional().default(''),
});

router.put('/users/me', requireAuth, validate(profileSchema), async (req, res) => {
  const { displayName, bio, location, website } = req.body;
  await query('UPDATE users SET display_name = $1, bio = $2, location = $3, website = $4 WHERE id = $5',
    [displayName, bio, location, website, req.user.id]);
  res.json({ ok: true });
});

router.get('/notifications', requireAuth, async (req, res) => {
  const rows = await query(
    'SELECT id, type, message, link, is_read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 50',
    [req.user.id]
  );
  res.json({
    notifications: rows.map((n) => ({ id: n.id, type: n.type, message: n.message, link: n.link, isRead: n.is_read, createdAt: n.created_at })),
    unread: rows.filter((n) => !n.is_read).length,
  });
});

router.post('/notifications/read-all', requireAuth, async (req, res) => {
  await query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [req.user.id]);
  res.json({ ok: true });
});

router.post('/notifications/:id/read', requireAuth, async (req, res) => {
  await query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2', [Number(req.params.id), req.user.id]);
  res.json({ ok: true });
});

module.exports = router;
