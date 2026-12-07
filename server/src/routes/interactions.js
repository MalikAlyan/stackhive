// Votes, comments and bookmarks.
const express = require('express');
const { z } = require('zod');
const { query, one } = require('../db');
const { requireAuth, isStaff } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/validate');
const { listQuestions, author } = require('../services/posts');
const { PRIVILEGES, changeReputation, repForVote } = require('../services/reputation');
const { checkBadges } = require('../services/badges');
const { notify } = require('../services/notify');

const router = express.Router();
const postType = z.enum(['question', 'answer']);

async function loadPost(type, id) {
  const table = type === 'question' ? 'questions' : 'answers';
  const post = await one(`SELECT id, user_id, score${type === 'answer' ? ', question_id' : ', title'} FROM ${table} WHERE id = $1`, [id]);
  if (!post) throw new HttpError(404, `That ${type} does not exist.`);
  post.link = type === 'question' ? `/questions/${post.id}` : `/questions/${post.question_id}#answer-${post.id}`;
  post.table = table;
  return post;
}

const voteSchema = z.object({
  postType,
  postId: z.number().int().positive(),
  value: z.union([z.literal(1), z.literal(-1), z.literal(0)]),
});

router.post('/votes', requireAuth, validate(voteSchema), async (req, res) => {
  const { postType: type, postId, value } = req.body;
  const post = await loadPost(type, postId);
  if (post.user_id === req.user.id) throw new HttpError(403, "You can't vote on your own post.");
  if (value === -1 && req.user.reputation < PRIVILEGES.DOWNVOTE) {
    throw new HttpError(403, `You need ${PRIVILEGES.DOWNVOTE} reputation to downvote.`);
  }

  const existing = await one('SELECT id, value FROM votes WHERE user_id = $1 AND post_type = $2 AND post_id = $3', [req.user.id, type, postId]);
  const old = existing ? existing.value : 0;
  if (old === value) return res.json({ score: post.score, myVote: value });

  if (existing && value === 0) await query('DELETE FROM votes WHERE id = $1', [existing.id]);
  else if (existing) await query('UPDATE votes SET value = $1, created_at = NOW() WHERE id = $2', [value, existing.id]);
  else await query('INSERT INTO votes (user_id, post_type, post_id, value) VALUES ($1, $2, $3, $4)', [req.user.id, type, postId, value]);

  const diff = value - old;
  await query(`UPDATE ${post.table} SET score = score + $1 WHERE id = $2`, [diff, postId]);

  // Undo the reputation from the old vote, then apply the new one.
  if (old) await changeReputation(post.user_id, -repForVote(type, old), `${type} vote removed`, post.link);
  if (value) await changeReputation(post.user_id, repForVote(type, value), `${type} ${value > 0 ? 'upvoted' : 'downvoted'}`, post.link);
  await checkBadges(post.user_id);

  res.json({ score: post.score + diff, myVote: value });
});

const commentSchema = z.object({
  postType,
  postId: z.number().int().positive(),
  body: z.string().trim().min(5, 'must be at least 5 characters').max(600, 'must be 600 characters or fewer'),
});

router.post('/comments', requireAuth, validate(commentSchema), async (req, res) => {
  const { postType: type, postId, body } = req.body;
  const post = await loadPost(type, postId);
  let ownsThread = post.user_id === req.user.id;
  if (type === 'answer' && !ownsThread) {
    const q = await one('SELECT user_id FROM questions WHERE id = $1', [post.question_id]);
    ownsThread = q.user_id === req.user.id;
  }
  if (!ownsThread && req.user.reputation < PRIVILEGES.COMMENT_ANYWHERE && !isStaff(req.user)) {
    throw new HttpError(403, `You need ${PRIVILEGES.COMMENT_ANYWHERE} reputation to comment on other people's posts.`);
  }
  const c = await one(
    'INSERT INTO comments (post_type, post_id, user_id, body) VALUES ($1, $2, $3, $4) RETURNING id, created_at',
    [type, postId, req.user.id, body]
  );
  const qid = type === 'question' ? postId : post.question_id;
  await query('UPDATE questions SET last_activity_at = NOW() WHERE id = $1', [qid]);
  if (post.user_id !== req.user.id) {
    await notify(post.user_id, 'comment', `${req.user.display_name} commented on your ${type}: "${body.slice(0, 80)}"`, post.link);
  }
  await checkBadges(req.user.id);
  const me = await one('SELECT id AS author_id, username, display_name, reputation, avatar_color FROM users WHERE id = $1', [req.user.id]);
  res.status(201).json({ comment: { id: c.id, body, createdAt: c.created_at, author: author(me) } });
});

router.delete('/comments/:id', requireAuth, async (req, res) => {
  const c = await one('SELECT * FROM comments WHERE id = $1', [Number(req.params.id)]);
  if (!c) throw new HttpError(404, 'That comment does not exist.');
  if (c.user_id !== req.user.id && !isStaff(req.user)) throw new HttpError(403, 'You can only delete your own comments.');
  await query('DELETE FROM comments WHERE id = $1', [c.id]);
  res.json({ deleted: true });
});

router.get('/bookmarks', requireAuth, async (req, res) => {
  res.json(await listQuestions({ bookmarkedBy: req.user.id, sort: 'newest', page: req.query.page, limit: 20 }));
});

router.post('/bookmarks/:questionId', requireAuth, async (req, res) => {
  const qid = Number(req.params.questionId);
  if (!(await one('SELECT id FROM questions WHERE id = $1', [qid]))) throw new HttpError(404, 'That question does not exist.');
  const existing = await one('SELECT 1 AS x FROM bookmarks WHERE user_id = $1 AND question_id = $2', [req.user.id, qid]);
  if (existing) await query('DELETE FROM bookmarks WHERE user_id = $1 AND question_id = $2', [req.user.id, qid]);
  else await query('INSERT INTO bookmarks (user_id, question_id) VALUES ($1, $2)', [req.user.id, qid]);
  res.json({ bookmarked: !existing });
});

module.exports = router;
