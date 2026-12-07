const jwt = require('jsonwebtoken');
const { one } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'stackhive_demo_secret_change_me';

function signToken(user) {
  return jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

async function loadUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    return await one('SELECT id, username, display_name, role, reputation, avatar_color FROM users WHERE id = $1', [payload.id]);
  } catch {
    return null;
  }
}

// Attaches req.user when a valid token is sent, but never blocks the request.
async function optionalAuth(req, res, next) {
  req.user = await loadUser(req);
  next();
}

async function requireAuth(req, res, next) {
  req.user = await loadUser(req);
  if (!req.user) return res.status(401).json({ message: 'Log in to do that.' });
  next();
}

const isStaff = (user) => user && (user.role === 'admin' || user.role === 'moderator');

function requireStaff(req, res, next) {
  if (!isStaff(req.user)) return res.status(403).json({ message: 'Only moderators can do that.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ message: 'Only admins can do that.' });
  next();
}

module.exports = { signToken, optionalAuth, requireAuth, requireStaff, requireAdmin, isStaff };
