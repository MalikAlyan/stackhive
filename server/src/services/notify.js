const { query } = require('../db');

async function notify(userId, type, message, link = '') {
  await query(
    'INSERT INTO notifications (user_id, type, message, link) VALUES ($1, $2, $3, $4)',
    [userId, type, message, link]
  );
}

module.exports = { notify };
