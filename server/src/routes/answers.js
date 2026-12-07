const express = require('express');
const { z } = require('zod');
const { query, one } = require('../db');
const { requireAuth, isStaff } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/validate');
const { deletePostExtras } = require('../services/posts');
const { checkBadges } = require('../services/badges');
const { notify } = require('../services/notify');
const { REP, changeReputation } = require('../services/reputation');

const router = express.Router();
const answerSchema = z.object({
  body: z.string().trim().min(20, 'must be at least 20 characters').max(20000),
});

// POST /api/questions/:id/answers
router.post('/questions/:id/answers', requireAuth, validate(answerSchema), async (req, res) => {
  const qid = Number(req.params.id);
  const q = await one('SELECT id, user_id, title, is_closed FROM questions WHERE id = $1', [qid]);
  if (!q) throw new HttpError(404, 'That question does not exist.');
  if (q.is_closed) throw new HttpError(409, 'This question is closed and no longer accepts answers.');

  const row = await one('INSERT INTO answers (question_id, user_id, body) VALUES ($1, $2, $3) RETURNING id', [qid, req.user.id, req.body.body]);
  await query('UPDATE questions SET answer_count = answer_count + 1, last_activity_at = NOW() WHERE id = $1', [qid]);
  if (q.user_id !== req.user.id) {
    await notify(q.user_id, 'answer', `${req.user.display_name} answered your question "${q.title}".`, `/questions/${qid}#answer-${row.id}`);
  }
  const badges = await checkBadges(req.user.id);
  res.status(201).json({ id: row.id, badges });
});

async function loadAnswer(id) {
  const a = await one(
    `SELECT a.*, q.user_id AS question_owner, q.title AS question_title, q.accepted_answer_id
     FROM answers a JOIN questions q ON q.id = a.question_id WHERE a.id = $1`,
    [id]
  );
  if (!a) throw new HttpError(404, 'That answer does not exist.');
  return a;
}

router.put('/answers/:id', requireAuth, validate(answerSchema), async (req, res) => {
  const a = await loadAnswer(Number(req.params.id));
  if (a.user_id !== req.user.id && !isStaff(req.user)) throw new HttpError(403, 'You can only edit your own answers.');
  await query('UPDATE answers SET body = $1, updated_at = NOW() WHERE id = $2', [req.body.body, a.id]);
  await query('UPDATE questions SET last_activity_at = NOW() WHERE id = $1', [a.question_id]);
  res.json({ id: a.id });
});

async function unaccept(answer, questionOwner) {
  await query('UPDATE answers SET is_accepted = FALSE WHERE id = $1', [answer.id]);
  await query('UPDATE questions SET accepted_answer_id = NULL WHERE id = $1', [answer.question_id]);
  if (answer.user_id !== questionOwner) {
    const link = `/questions/${answer.question_id}#answer-${answer.id}`;
    await changeReputation(answer.user_id, -REP.ANSWER_ACCEPTED, 'accept removed', link);
    await changeReputation(questionOwner, -REP.ACCEPTED_AN_ANSWER, 'unaccepted an answer', link);
  }
}

router.delete('/answers/:id', requireAuth, async (req, res) => {
  const a = await loadAnswer(Number(req.params.id));
  if (a.user_id !== req.user.id && !isStaff(req.user)) throw new HttpError(403, 'You can only delete your own answers.');
  if (a.is_accepted) await unaccept(a, a.question_owner);
  await deletePostExtras('answer', [a.id]);
  await query('DELETE FROM answers WHERE id = $1', [a.id]);
  await query('UPDATE questions SET answer_count = answer_count - 1 WHERE id = $1', [a.question_id]);
  res.json({ deleted: true });
});

// Toggles the accepted answer. Only the question's author can accept.
router.post('/answers/:id/accept', requireAuth, async (req, res) => {
  const a = await loadAnswer(Number(req.params.id));
  if (a.question_owner !== req.user.id) throw new HttpError(403, 'Only the person who asked can accept an answer.');

  if (a.is_accepted) {
    await unaccept(a, a.question_owner);
    return res.json({ acceptedAnswerId: null });
  }
  if (a.accepted_answer_id) {
    const previous = await one('SELECT * FROM answers WHERE id = $1', [a.accepted_answer_id]);
    if (previous) await unaccept(previous, a.question_owner);
  }
  await query('UPDATE answers SET is_accepted = TRUE WHERE id = $1', [a.id]);
  await query('UPDATE questions SET accepted_answer_id = $1, last_activity_at = NOW() WHERE id = $2', [a.id, a.question_id]);

  const link = `/questions/${a.question_id}#answer-${a.id}`;
  if (a.user_id !== req.user.id) {
    // Accepting your own answer earns no reputation.
    await changeReputation(a.user_id, REP.ANSWER_ACCEPTED, 'answer accepted', link);
    await changeReputation(req.user.id, REP.ACCEPTED_AN_ANSWER, 'accepted an answer', link);
    await notify(a.user_id, 'accepted', `Your answer to "${a.question_title}" was accepted. +${REP.ANSWER_ACCEPTED} reputation.`, link);
    await checkBadges(a.user_id);
  }
  await checkBadges(req.user.id);
  res.json({ acceptedAnswerId: a.id });
});

module.exports = router;
