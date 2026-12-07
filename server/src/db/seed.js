// Fills an empty database with the demo community from seedData.js.
const bcrypt = require('bcryptjs');
const data = require('./seedData');

const DAY = 24 * 60 * 60 * 1000;

function ago(days, minutes = 0) {
  return new Date(Date.now() - days * DAY - minutes * 60 * 1000).toISOString();
}

async function seed(pool) {
  const q = async (text, params) => (await pool.query(text, params)).rows;
  const demoHash = await bcrypt.hash('Demo123!', 8);
  const adminHash = await bcrypt.hash('Admin123!', 8);

  const userIds = {};
  for (const [i, u] of data.users.entries()) {
    const rows = await q(
      `INSERT INTO users (username, email, password_hash, display_name, bio, location, website, role, avatar_color, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [u.username, u.email, u.role === 'admin' ? adminHash : demoHash, u.display_name, u.bio || '',
       u.location || '', u.website || '', u.role, u.avatar_color, ago(60 - i * 5)]
    );
    userIds[u.username] = rows[0].id;
  }

  const tagIds = {};
  for (const [name, description] of data.tags) {
    const rows = await q('INSERT INTO tags (name, description) VALUES ($1, $2) RETURNING id', [name, description]);
    tagIds[name] = rows[0].id;
  }

  const rep = {}; // username -> [{delta, reason, link, at}]
  const addRep = (user, delta, reason, link, at) => {
    (rep[user] ||= []).push({ delta, reason, link, at });
  };

  // Votes: duplicates in the seed lists stand for votes from people outside
  // the demo accounts, so they raise the score without creating vote rows.
  async function applyVotes(postType, postId, author, votes, link, at) {
    let score = 0;
    const seen = new Set();
    for (const [list, value] of [[votes.up, 1], [votes.down, -1]]) {
      for (const voter of list) {
        score += value;
        const delta = value > 0 ? (postType === 'answer' ? 10 : 5) : -2;
        addRep(author, delta, value > 0 ? `${postType} upvoted` : `${postType} downvoted`, link, at);
        if (voter === author || seen.has(voter)) continue;
        seen.add(voter);
        await q('INSERT INTO votes (user_id, post_type, post_id, value) VALUES ($1, $2, $3, $4)',
          [userIds[voter], postType, postId, value]);
      }
    }
    return score;
  }

  async function addComments(postType, postId, comments, days) {
    for (const [i, c] of (comments || []).entries()) {
      await q('INSERT INTO comments (post_type, post_id, user_id, body, created_at) VALUES ($1, $2, $3, $4, $5)',
        [postType, postId, userIds[c.author], c.body, ago(days, -60 * (i + 1))]);
    }
  }

  for (const question of data.questions) {
    const createdAt = ago(question.days, 30);
    const [{ id: qid }] = await q(
      `INSERT INTO questions (user_id, title, body, views, created_at, updated_at, last_activity_at)
       VALUES ($1, $2, $3, $4, $5, $5, $5) RETURNING id`,
      [userIds[question.author], question.title, question.body, question.views, createdAt]
    );
    const link = `/questions/${qid}`;
    for (const t of question.tags) {
      await q('INSERT INTO question_tags (question_id, tag_id) VALUES ($1, $2)', [qid, tagIds[t]]);
    }
    const qScore = await applyVotes('question', qid, question.author, question.votes, link, createdAt);
    await addComments('question', qid, question.comments, question.days);

    let acceptedId = null;
    let lastActivity = createdAt;
    for (const [i, a] of question.answers.entries()) {
      const at = ago(question.days, -90 * (i + 1));
      lastActivity = at;
      const [{ id: aid }] = await q(
        `INSERT INTO answers (question_id, user_id, body, is_accepted, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $5) RETURNING id`,
        [qid, userIds[a.author], a.body, !!a.accepted, at]
      );
      const aScore = await applyVotes('answer', aid, a.author, a.votes, `${link}#answer-${aid}`, at);
      await q('UPDATE answers SET score = $1 WHERE id = $2', [aScore, aid]);
      await addComments('answer', aid, a.comments, question.days);
      if (a.accepted) {
        acceptedId = aid;
        addRep(a.author, 15, 'answer accepted', `${link}#answer-${aid}`, at);
        addRep(question.author, 2, 'accepted an answer', link, at);
      }
    }
    await q(
      'UPDATE questions SET score = $1, answer_count = $2, accepted_answer_id = $3, last_activity_at = $4 WHERE id = $5',
      [qScore, question.answers.length, acceptedId, lastActivity, qid]
    );
  }

  for (const [username, events] of Object.entries(rep)) {
    const total = 1 + events.reduce((s, e) => s + e.delta, 0);
    await q('UPDATE users SET reputation = $1 WHERE id = $2', [Math.max(1, total), userIds[username]]);
    for (const e of events) {
      await q('INSERT INTO reputation_events (user_id, delta, reason, link, created_at) VALUES ($1, $2, $3, $4, $5)',
        [userIds[username], e.delta, e.reason, e.link, e.at]);
    }
  }

  // Award badges quietly, then leave one welcome notification for the demo user.
  const { checkBadges } = require('../services/badges');
  for (const id of Object.values(userIds)) await checkBadges(id, { silent: true, run: q });
  await q(
    `INSERT INTO notifications (user_id, type, message, link) VALUES ($1, 'welcome', $2, '/')`,
    [userIds.demo, 'Welcome to StackHive! Ask a question, answer one, or vote on posts you find useful.']
  );
}

module.exports = { seed };
