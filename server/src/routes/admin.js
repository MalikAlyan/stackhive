const express = require('express');
const { z } = require('zod');
const { query, one } = require('../db');
const { requireAuth, requireStaff, requireAdmin } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/validate');

const router = express.Router();
router.use(requireAuth, requireStaff);

function lastDays(n) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

function perDay(rows, days) {
  const counts = Object.fromEntries(days.map((d) => [d, 0]));
  for (const r of rows) {
    const day = new Date(r.created_at).toISOString().slice(0, 10);
    if (day in counts) counts[day] += 1;
  }
  return days.map((d) => ({ date: d, count: counts[d] }));
}

router.get('/stats', async (req, res) => {
  const days = lastDays(14);
  const since = `${days[0]}T00:00:00Z`;
  const [totals, qRows, aRows, uRows, topTags, newest, unanswered, closed] = await Promise.all([
    Promise.all(['users', 'questions', 'answers', 'comments', 'votes'].map((t) => one(`SELECT COUNT(*)::int AS n FROM ${t}`))),
    query('SELECT created_at FROM questions WHERE created_at >= $1', [since]),
    query('SELECT created_at FROM answers WHERE created_at >= $1', [since]),
    query('SELECT created_at FROM users WHERE created_at >= $1', [since]),
    query(`SELECT t.name, COUNT(qt.question_id)::int AS n FROM tags t JOIN question_tags qt ON qt.tag_id = t.id
           GROUP BY t.name ORDER BY n DESC LIMIT 6`),
    query('SELECT id, username, display_name, avatar_color, created_at FROM users ORDER BY created_at DESC LIMIT 5'),
    one('SELECT COUNT(*)::int AS n FROM questions WHERE answer_count = 0'),
    query(`SELECT q.id, q.title, q.closed_reason FROM questions q WHERE q.is_closed = TRUE ORDER BY q.created_at DESC LIMIT 10`),
  ]);
  const [users, questions, answers, comments, votes] = totals.map((t) => t.n);
  res.json({
    totals: { users, questions, answers, comments, votes, unanswered: unanswered.n },
    activity: days.map((date, i) => ({
      date,
      questions: perDay(qRows, days)[i].count,
      answers: perDay(aRows, days)[i].count,
      users: perDay(uRows, days)[i].count,
    })),
    topTags: topTags.map((t) => ({ name: t.name, count: t.n })),
    newestUsers: newest.map((u) => ({ id: u.id, username: u.username, displayName: u.display_name, avatarColor: u.avatar_color, createdAt: u.created_at })),
    closedQuestions: closed.map((q) => ({ id: q.id, title: q.title, reason: q.closed_reason })),
  });
});

router.get('/users', requireAdmin, async (req, res) => {
  const rows = await query(
    `SELECT id, username, display_name, email, role, reputation, avatar_color, created_at FROM users
     WHERE username ILIKE $1 OR email ILIKE $1 OR display_name ILIKE $1 ORDER BY created_at DESC LIMIT 100`,
    [`%${String(req.query.search || '')}%`]
  );
  res.json({
    users: rows.map((u) => ({
      id: u.id, username: u.username, displayName: u.display_name, email: u.email, role: u.role,
      reputation: u.reputation, avatarColor: u.avatar_color, createdAt: u.created_at,
    })),
  });
});

router.patch('/users/:id/role', requireAdmin, validate(z.object({ role: z.enum(['user', 'moderator', 'admin']) })), async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) throw new HttpError(400, "You can't change your own role.");
  const u = await one('SELECT id FROM users WHERE id = $1', [id]);
  if (!u) throw new HttpError(404, 'That user does not exist.');
  await query('UPDATE users SET role = $1 WHERE id = $2', [req.body.role, id]);
  res.json({ id, role: req.body.role });
});

module.exports = router;
