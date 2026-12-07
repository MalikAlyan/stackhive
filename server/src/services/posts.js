// Shared helpers for loading and shaping questions, answers and comments.
const { query, placeholders } = require('../db');
const { HttpError } = require('../middleware/validate');

const TAG_RE = /^[a-z0-9][a-z0-9.+#-]{0,23}$/;

function excerpt(markdown, max = 180) {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[#>*_|[\]()-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max).trim()}…` : text;
}

function author(row, prefix = '') {
  return {
    id: row[`${prefix}author_id`],
    username: row[`${prefix}username`],
    displayName: row[`${prefix}display_name`],
    reputation: row[`${prefix}reputation`],
    avatarColor: row[`${prefix}avatar_color`],
  };
}

async function tagsFor(questionIds) {
  const map = {};
  if (!questionIds.length) return map;
  const rows = await query(
    `SELECT qt.question_id, t.name FROM question_tags qt JOIN tags t ON t.id = qt.tag_id
     WHERE qt.question_id IN (${placeholders(questionIds.length)}) ORDER BY t.name`,
    questionIds
  );
  for (const r of rows) (map[r.question_id] ||= []).push(r.name);
  return map;
}

const QUESTION_SELECT = `
  SELECT q.id, q.title, q.body, q.score, q.views, q.answer_count, q.accepted_answer_id, q.is_closed,
         q.closed_reason, q.created_at, q.updated_at, q.last_activity_at,
         u.id AS author_id, u.username, u.display_name, u.reputation, u.avatar_color
  FROM questions q JOIN users u ON u.id = q.user_id`;

async function shapeQuestions(rows) {
  const tags = await tagsFor(rows.map((r) => r.id));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    excerpt: excerpt(r.body),
    score: r.score,
    views: r.views,
    answerCount: r.answer_count,
    hasAccepted: r.accepted_answer_id !== null,
    isClosed: r.is_closed,
    createdAt: r.created_at,
    lastActivityAt: r.last_activity_at,
    tags: tags[r.id] || [],
    author: author(r),
  }));
}

const SORTS = {
  newest: 'q.created_at DESC',
  active: 'q.last_activity_at DESC',
  votes: 'q.score DESC, q.created_at DESC',
  views: 'q.views DESC',
  trending: '(q.score * 4 + q.answer_count * 3 + q.views / 25) DESC, q.created_at DESC',
  unanswered: 'q.created_at DESC',
};

// Parses search text like "jwt [express] is:unanswered user:sara_dev".
function parseSearch(raw = '') {
  const out = { words: [], tags: [], flags: new Set(), user: null };
  for (const token of raw.trim().split(/\s+/).filter(Boolean)) {
    const tag = token.match(/^\[(.+)\]$/);
    if (tag) out.tags.push(tag[1].toLowerCase());
    else if (/^is:(answered|unanswered|accepted|closed)$/i.test(token)) out.flags.add(token.slice(3).toLowerCase());
    else if (/^user:\w+$/i.test(token)) out.user = token.slice(5);
    else out.words.push(token);
  }
  return out;
}

async function listQuestions({ search = '', tag, sort = 'active', page = 1, limit = 15, userId, bookmarkedBy }) {
  const where = [];
  const params = [];
  // Every "?" in a clause refers to the same new parameter.
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.split('?').join(`$${params.length}`));
  };
  const s = parseSearch(search);
  for (const word of s.words) add('(q.title ILIKE ? OR q.body ILIKE ?)', `%${word}%`);
  for (const t of [...s.tags, ...(tag ? [tag] : [])]) {
    add('q.id IN (SELECT qt.question_id FROM question_tags qt JOIN tags t ON t.id = qt.tag_id WHERE t.name = ?)', t);
  }
  if (s.user) add('LOWER(u.username) = LOWER(?)', s.user);
  if (userId) add('q.user_id = ?', userId);
  if (bookmarkedBy) add('q.id IN (SELECT question_id FROM bookmarks WHERE user_id = ?)', bookmarkedBy);
  if (sort === 'unanswered' || s.flags.has('unanswered')) where.push('q.answer_count = 0');
  if (s.flags.has('answered')) where.push('q.answer_count > 0');
  if (s.flags.has('accepted')) where.push('q.accepted_answer_id IS NOT NULL');
  if (s.flags.has('closed')) where.push('q.is_closed = TRUE');
  const fixedWhere = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const order = SORTS[sort] || SORTS.active;
  const safeLimit = Math.min(Math.max(Number(limit) || 15, 1), 50);
  const safePage = Math.max(Number(page) || 1, 1);

  const [{ total }] = await query(
    `SELECT COUNT(*)::int AS total FROM questions q JOIN users u ON u.id = q.user_id ${fixedWhere}`,
    params
  );
  const rows = await query(
    `${QUESTION_SELECT} ${fixedWhere} ORDER BY ${order} LIMIT ${safeLimit} OFFSET ${(safePage - 1) * safeLimit}`,
    params
  );
  return {
    questions: await shapeQuestions(rows),
    total,
    page: safePage,
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

// Replaces a question's tags, creating any tags that don't exist yet.
async function setTags(questionId, names) {
  const clean = [...new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean))];
  for (const name of clean) {
    if (!TAG_RE.test(name)) throw new HttpError(400, `"${name}" is not a valid tag. Use lowercase letters, numbers and . + # -`);
  }
  await query('DELETE FROM question_tags WHERE question_id = $1', [questionId]);
  for (const name of clean) {
    let rows = await query('SELECT id FROM tags WHERE name = $1', [name]);
    if (!rows.length) rows = await query('INSERT INTO tags (name) VALUES ($1) RETURNING id', [name]);
    await query('INSERT INTO question_tags (question_id, tag_id) VALUES ($1, $2)', [questionId, rows[0].id]);
  }
  return clean;
}

async function commentsFor(postType, postIds) {
  const map = {};
  if (!postIds.length) return map;
  const rows = await query(
    `SELECT c.id, c.post_id, c.body, c.created_at, u.id AS author_id, u.username, u.display_name, u.reputation, u.avatar_color
     FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.post_type = $1 AND c.post_id IN (${placeholders(postIds.length, 1)})
     ORDER BY c.created_at ASC`,
    [postType, ...postIds]
  );
  for (const r of rows) {
    (map[r.post_id] ||= []).push({ id: r.id, body: r.body, createdAt: r.created_at, author: author(r) });
  }
  return map;
}

// Deletes votes and comments that point at posts (they have no foreign key).
async function deletePostExtras(postType, ids) {
  if (!ids.length) return;
  const ph = placeholders(ids.length, 1);
  await query(`DELETE FROM votes WHERE post_type = $1 AND post_id IN (${ph})`, [postType, ...ids]);
  await query(`DELETE FROM comments WHERE post_type = $1 AND post_id IN (${ph})`, [postType, ...ids]);
}

module.exports = {
  excerpt, author, tagsFor, shapeQuestions, listQuestions, setTags, commentsFor,
  deletePostExtras, parseSearch, QUESTION_SELECT, TAG_RE,
};
