require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { getMode } = require('./db');

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }));
app.use(express.json({ limit: '200kb' }));

const isTest = process.env.NODE_ENV === 'test';

// Limits brute-force attempts on sign-in and sign-up.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in 15 minutes.' },
});
// General write limiter: generous, but stops scripted spam.
const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isTest ? 10000 : 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => req.method === 'GET',
  message: { message: 'You are doing that too often. Wait a minute and try again.' },
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'stackhive-api', database: getMode(), time: new Date().toISOString() });
});

app.use('/api/auth', authLimiter, require('./routes/auth').router);
app.use('/api', writeLimiter);
app.use('/api/questions', require('./routes/questions'));
app.use('/api', require('./routes/answers'));
app.use('/api', require('./routes/interactions'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/community'));

app.use('/api', (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// When the React build exists (single-server deploys), serve it too.
const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get(/^\/(?!api(\/|$)).*/, (req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
}

// Express 5 forwards rejected promises from async handlers here.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Request body is not valid JSON.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Something went wrong on the server.' : err.message });
});

module.exports = app;
