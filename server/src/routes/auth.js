const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { query, one } = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/validate');

const router = express.Router();
const COLORS = ['#0B7A75', '#C2410C', '#4338CA', '#BE185D', '#15803D', '#A16207', '#7C3AED', '#0369A1'];

const registerSchema = z.object({
  username: z.string().trim().min(3, 'must be at least 3 characters').max(24, 'must be 24 characters or fewer')
    .regex(/^[a-zA-Z0-9_]+$/, 'can only use letters, numbers and underscores'),
  displayName: z.string().trim().min(2, 'must be at least 2 characters').max(40),
  email: z.string().trim().toLowerCase().email('must be a valid email address'),
  password: z.string().min(8, 'must be at least 8 characters').max(100)
    .regex(/[0-9]/, 'must include a number').regex(/[A-Za-z]/, 'must include a letter'),
});

const loginSchema = z.object({
  login: z.string().trim().min(1, 'enter your email or username'),
  password: z.string().min(1, 'enter your password'),
});

function publicUser(u) {
  return {
    id: u.id, username: u.username, displayName: u.display_name, role: u.role,
    reputation: u.reputation, avatarColor: u.avatar_color,
  };
}

router.post('/register', validate(registerSchema), async (req, res) => {
  const { username, displayName, email, password } = req.body;
  const taken = await one('SELECT username, email FROM users WHERE LOWER(username) = LOWER($1) OR email = $2', [username, email]);
  if (taken) {
    throw new HttpError(409, taken.email === email ? 'An account with that email already exists.' : 'That username is taken.');
  }
  const hash = await bcrypt.hash(password, 10);
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const user = await one(
    `INSERT INTO users (username, email, password_hash, display_name, avatar_color)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [username, email, hash, displayName, color]
  );
  await query(
    `INSERT INTO notifications (user_id, type, message, link) VALUES ($1, 'welcome', $2, '/')`,
    [user.id, `Welcome to StackHive, ${displayName}! Start by asking a question or answering one.`]
  );
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', validate(loginSchema), async (req, res) => {
  const { login, password } = req.body;
  const user = await one('SELECT * FROM users WHERE email = LOWER($1) OR LOWER(username) = LOWER($1)', [login]);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, 'Email/username or password is incorrect.');
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await one('SELECT * FROM users WHERE id = $1', [req.user.id]);
  const unread = await one('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND is_read = FALSE', [req.user.id]);
  res.json({ user: publicUser(user), unreadNotifications: unread.n });
});

module.exports = { router, publicUser };
