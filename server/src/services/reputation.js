const { query } = require('../db');

// Reputation rules, shared by the API and the docs page in the client.
const REP = {
  QUESTION_UPVOTED: 5,
  ANSWER_UPVOTED: 10,
  POST_DOWNVOTED: -2,
  ANSWER_ACCEPTED: 15,
  ACCEPTED_AN_ANSWER: 2,
};

// Privileges unlocked by reputation.
const PRIVILEGES = {
  DOWNVOTE: 15,
  COMMENT_ANYWHERE: 5,
};

async function changeReputation(userId, delta, reason, link = '') {
  if (!delta) return;
  await query('UPDATE users SET reputation = reputation + $1 WHERE id = $2', [delta, userId]);
  // Reputation never drops below 1.
  await query('UPDATE users SET reputation = 1 WHERE id = $1 AND reputation < 1', [userId]);
  await query(
    'INSERT INTO reputation_events (user_id, delta, reason, link) VALUES ($1, $2, $3, $4)',
    [userId, delta, reason, link]
  );
}

// Reputation earned by a post's author for a vote of `value` on that post.
function repForVote(postType, value) {
  if (value > 0) return postType === 'answer' ? REP.ANSWER_UPVOTED : REP.QUESTION_UPVOTED;
  if (value < 0) return REP.POST_DOWNVOTED;
  return 0;
}

module.exports = { REP, PRIVILEGES, changeReputation, repForVote };
