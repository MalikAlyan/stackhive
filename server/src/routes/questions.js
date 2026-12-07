const express = require('express');
const { z } = require('zod');
const { query, one } = require('../db');
const { optionalAuth, requireAuth, requireStaff, isStaff } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/validate');
const posts = require('../services/posts');
const { checkBadges } = require('../services/badges');
const { notify } = require('../services/notify');

const router = express.Router();

const listSchema = z.object({
  search: z.string().max(200).optional().default(''),
  tag: z.string().max(30).optional(),
  sort: z.enum(['newest', 'active', 'votes', 'views', 'trending', 'unanswered']).optional().default('active'),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});

const tagList = z.array(z.string().trim().min(1).max(24)).min(1, 'add at least one tag').max(5, 'use at most 5 tags');
const questionSchema = z.object({
  title: z.string().trim().min(15, 'must be at least 15 characters').max(150, 'must be 150 characters or fewer'),
  body: z.string().trim().min(30, 'must be at least 30 characters').max(20000),
  tags: tagList,
});

const closeSchema = z.object({
  reason: z.enum(['duplicate', 'off-topic', 'needs-details', 'opinion-based']),
});

router.get('/', validate(listSchema, 'query'), async (req, res) => {
  res.json(await posts.listQuestions(req.valid));
});

// Titles of existing questions similar to a draft title, for the Ask page.
router.get('/similar', async (req, res) => {
  const words = String(req.query.title || '').toLowerCase().match(/[a-z0-9.#+]{4,}/g) || [];
  if (!words.length) return res.json({ questions: [] });
  const params = words.slice(0, 6).map((w) => `%${w}%`);
  const score = params.map((_, i) => `(CASE WHEN q.title ILIKE $${i + 1} THEN 1 ELSE 0 END)`).join(' + ');
  const rows = await query(
    `SELECT q.id, q.title, q.score, q.answer_count, q.accepted_answer_id, (${score}) AS hits
     FROM questions q WHERE (${score}) >= ${Math.min(2, params.length)}
     ORDER BY hits DESC, q.score DESC LIMIT 5`,
    params
  );
  res.json({
    questions: rows.map((r) => ({ id: r.id, title: r.title, score: r.score, answerCount: r.answer_count, hasAccepted: r.accepted_answer_id !== null })),
  });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await one(`${posts.QUESTION_SELECT} WHERE q.id = $1`, [id]);
  if (!row) throw new HttpError(404, 'That question does not exist or was deleted.');

  const answers = await query(
    `SELECT a.id, a.body, a.score, a.is_accepted, a.created_at, a.updated_at,
            u.id AS author_id, u.username, u.display_name, u.reputation, u.avatar_color
     FROM answers a JOIN users u ON u.id = a.user_id
     WHERE a.question_id = $1
     ORDER BY a.is_accepted DESC, a.score DESC, a.created_at ASC`,
    [id]
  );
  const answerIds = answers.map((a) => a.id);
  const [tags, qComments, aComments] = await Promise.all([
    posts.tagsFor([id]),
    posts.commentsFor('question', [id]),
    posts.commentsFor('answer', answerIds),
  ]);

  let myVotes = {};
  let bookmarked = false;
  if (req.user) {
    const votes = await query(
      `SELECT post_type, post_id, value FROM votes WHERE user_id = $1 AND
       ((post_type = 'question' AND post_id = $2) OR post_type = 'answer')`,
      [req.user.id, id]
    );
    for (const v of votes) myVotes[`${v.post_type}:${v.post_id}`] = v.value;
    bookmarked = !!(await one('SELECT 1 AS x FROM bookmarks WHERE user_id = $1 AND question_id = $2', [req.user.id, id]));
  }

  const related = await query(
    `SELECT q.id, q.title, q.score, q.answer_count FROM questions q
     WHERE q.id <> $1 AND q.id IN (
       SELECT question_id FROM question_tags WHERE tag_id IN (SELECT tag_id FROM question_tags WHERE question_id = $1)
     ) ORDER BY q.score DESC LIMIT 6`,
    [id]
  );

  res.json({
    question: {
      id: row.id, title: row.title, body: row.body, score: row.score, views: row.views,
      answerCount: row.answer_count, acceptedAnswerId: row.accepted_answer_id,
      isClosed: row.is_closed, closedReason: row.closed_reason,
      createdAt: row.created_at, updatedAt: row.updated_at, lastActivityAt: row.last_activity_at,
      tags: tags[id] || [], author: posts.author(row), comments: qComments[id] || [],
      myVote: myVotes[`question:${id}`] || 0, bookmarked,
    },
    answers: answers.map((a) => ({
      id: a.id, body: a.body, score: a.score, isAccepted: a.is_accepted,
      createdAt: a.created_at, updatedAt: a.updated_at, author: posts.author(a),
      comments: aComments[a.id] || [], myVote: myVotes[`answer:${a.id}`] || 0,
    })),
    related: related.map((r) => ({ id: r.id, title: r.title, score: r.score, answerCount: r.answer_count })),
  });
});

// Counted separately so a page refresh in development doesn't double count.
router.post('/:id/view', async (req, res) => {
  await query('UPDATE questions SET views = views + 1 WHERE id = $1', [Number(req.params.id)]);
  res.json({ ok: true });
});

router.post('/', requireAuth, validate(questionSchema), async (req, res) => {
  const { title, body, tags } = req.body;
  const row = await one('INSERT INTO questions (user_id, title, body) VALUES ($1, $2, $3) RETURNING id', [req.user.id, title, body]);
  try {
    await posts.setTags(row.id, tags);
  } catch (err) {
    await query('DELETE FROM questions WHERE id = $1', [row.id]);
    throw err;
  }
  const badges = await checkBadges(req.user.id);
  res.status(201).json({ id: row.id, badges });
});

async function loadOwned(table, id, user) {
  const row = await one(`SELECT * FROM ${table} WHERE id = $1`, [id]);
  if (!row) throw new HttpError(404, 'Not found.');
  if (row.user_id !== user.id && !isStaff(user)) throw new HttpError(403, 'You can only change your own posts.');
  return row;
}

router.put('/:id', requireAuth, validate(questionSchema), async (req, res) => {
  const id = Number(req.params.id);
  await loadOwned('questions', id, req.user);
  const { title, body, tags } = req.body;
  await query('UPDATE questions SET title = $1, body = $2, updated_at = NOW(), last_activity_at = NOW() WHERE id = $3', [title, body, id]);
  await posts.setTags(id, tags);
  res.json({ id });
});

router.delete('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const q = await loadOwned('questions', id, req.user);
  if (q.answer_count > 0 && !isStaff(req.user)) {
    throw new HttpError(409, 'Questions with answers can only be deleted by a moderator.');
  }
  const answerIds = (await query('SELECT id FROM answers WHERE question_id = $1', [id])).map((a) => a.id);
  await posts.deletePostExtras('answer', answerIds);
  await posts.deletePostExtras('question', [id]);
  await query('DELETE FROM questions WHERE id = $1', [id]);
  res.json({ deleted: true });
});

router.post('/:id/close', requireAuth, requireStaff, validate(closeSchema), async (req, res) => {
  const id = Number(req.params.id);
  const q = await one('SELECT id, user_id, title FROM questions WHERE id = $1', [id]);
  if (!q) throw new HttpError(404, 'Not found.');
  await query('UPDATE questions SET is_closed = TRUE, closed_reason = $1 WHERE id = $2', [req.body.reason, id]);
  if (q.user_id !== req.user.id) {
    await notify(q.user_id, 'closed', `Your question "${q.title}" was closed as ${req.body.reason}.`, `/questions/${id}`);
  }
  res.json({ isClosed: true, closedReason: req.body.reason });
});

router.post('/:id/reopen', requireAuth, requireStaff, async (req, res) => {
  const id = Number(req.params.id);
  await query("UPDATE questions SET is_closed = FALSE, closed_reason = '' WHERE id = $1", [id]);
  res.json({ isClosed: false });
});

module.exports = router;
