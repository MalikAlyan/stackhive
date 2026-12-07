const { query } = require('../db');
const { notify } = require('./notify');

// Each badge has a SQL check that returns a row when the user has earned it.
const BADGES = [
  { name: 'Curious', tier: 'bronze', description: 'Asked a first question',
    check: 'SELECT 1 FROM questions WHERE user_id = $1 LIMIT 1' },
  { name: 'Helper', tier: 'bronze', description: 'Posted a first answer',
    check: 'SELECT 1 FROM answers WHERE user_id = $1 LIMIT 1' },
  { name: 'Scholar', tier: 'bronze', description: 'Accepted an answer on your own question',
    check: 'SELECT 1 FROM questions WHERE user_id = $1 AND accepted_answer_id IS NOT NULL LIMIT 1' },
  { name: 'Teacher', tier: 'bronze', description: 'Answer scored 1 or more',
    check: 'SELECT 1 FROM answers WHERE user_id = $1 AND score >= 1 LIMIT 1' },
  { name: 'Commentator', tier: 'bronze', description: 'Left 5 comments',
    check: 'SELECT 1 FROM (SELECT COUNT(*)::int AS n FROM comments WHERE user_id = $1) c WHERE c.n >= 5' },
  { name: 'Solved', tier: 'silver', description: 'Answer was accepted',
    check: 'SELECT 1 FROM answers WHERE user_id = $1 AND is_accepted = TRUE LIMIT 1' },
  { name: 'Nice Answer', tier: 'silver', description: 'Answer scored 5 or more',
    check: 'SELECT 1 FROM answers WHERE user_id = $1 AND score >= 5 LIMIT 1' },
  { name: 'Popular Question', tier: 'silver', description: 'Question reached 250 views',
    check: 'SELECT 1 FROM questions WHERE user_id = $1 AND views >= 250 LIMIT 1' },
  { name: 'Great Answer', tier: 'gold', description: 'Answer scored 10 or more',
    check: 'SELECT 1 FROM answers WHERE user_id = $1 AND score >= 10 LIMIT 1' },
  { name: 'Trusted', tier: 'gold', description: 'Reached 500 reputation',
    check: 'SELECT 1 FROM users WHERE id = $1 AND reputation >= 500' },
];

// Awards any badges the user has newly earned. Returns their names.
async function checkBadges(userId, { silent = false, run } = {}) {
  // `run` lets the seed script pass its own query function while the pool is starting.
  const exec = run || query;
  const owned = await exec('SELECT name FROM badges WHERE user_id = $1', [userId]);
  const have = new Set(owned.map((b) => b.name));
  const awarded = [];
  for (const badge of BADGES) {
    if (have.has(badge.name)) continue;
    const hit = (await exec(badge.check, [userId]))[0];
    if (hit) {
      await exec('INSERT INTO badges (user_id, name, tier) VALUES ($1, $2, $3)', [userId, badge.name, badge.tier]);
      awarded.push(badge.name);
      if (!silent) {
        await notify(userId, 'badge', `You earned the ${badge.tier} badge "${badge.name}": ${badge.description}.`, '/users/me');
      }
    }
  }
  return awarded;
}

module.exports = { BADGES, checkBadges };
