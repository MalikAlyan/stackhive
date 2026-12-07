// End-to-end API tests. They run against the in-memory Postgres (pg-mem)
// seeded with the demo community, so no database setup is needed.
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
process.env.NODE_ENV = 'test';
// CI sets TEST_DATABASE_URL to also run the suite against a real Postgres.
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else delete process.env.DATABASE_URL;
const app = require('../src/app');

const api = () => request(app);
const login = async (login, password = 'Demo123!') => {
  const res = await api().post('/api/auth/login').send({ login, password });
  expect(res.status).toBe(200);
  return res.body.token;
};
const auth = (token) => ({ Authorization: `Bearer ${token}` });

let demo; let mike; let admin; let fresh;

beforeAll(async () => {
  demo = await login('demo@stackhive.dev');
  mike = await login('mike_js');
  admin = await login('admin', 'Admin123!');
});

describe('auth', () => {
  it('registers a new user and returns a token', async () => {
    const res = await api().post('/api/auth/register').send({
      username: 'new_dev', displayName: 'New Dev', email: 'new@example.com', password: 'Secret123',
    });
    expect(res.status).toBe(201);
    expect(res.body.user.reputation).toBe(1);
    fresh = res.body.token;
  });

  it('rejects duplicate emails and weak passwords', async () => {
    const dup = await api().post('/api/auth/register').send({
      username: 'other', displayName: 'Other', email: 'new@example.com', password: 'Secret123',
    });
    expect(dup.status).toBe(409);
    const weak = await api().post('/api/auth/register').send({
      username: 'weakling', displayName: 'Weak', email: 'weak@example.com', password: 'short',
    });
    expect(weak.status).toBe(400);
    expect(weak.body.field).toBe('password');
  });

  it('rejects a wrong password', async () => {
    const res = await api().post('/api/auth/login').send({ login: 'demo', password: 'nope' });
    expect(res.status).toBe(401);
  });

  it('returns the current user with an unread count', async () => {
    const res = await api().get('/api/auth/me').set(auth(demo));
    expect(res.body.user.username).toBe('demo');
    expect(res.body.unreadNotifications).toBeGreaterThan(0);
  });
});

describe('questions', () => {
  let qid;

  it('lists, sorts and paginates questions', async () => {
    const res = await api().get('/api/questions?sort=votes&limit=5');
    expect(res.status).toBe(200);
    expect(res.body.questions).toHaveLength(5);
    const scores = res.body.questions.map((q) => q.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });

  it('supports [tag] and is:unanswered search syntax', async () => {
    const res = await api().get('/api/questions').query({ search: '[postgresql]' });
    expect(res.body.questions.every((q) => q.tags.includes('postgresql'))).toBe(true);
    const un = await api().get('/api/questions').query({ search: 'is:unanswered' });
    expect(un.body.questions.every((q) => q.answerCount === 0)).toBe(true);
  });

  it('requires login to ask and validates input', async () => {
    expect((await api().post('/api/questions').send({})).status).toBe(401);
    const bad = await api().post('/api/questions').set(auth(demo)).send({ title: 'short', body: 'x', tags: [] });
    expect(bad.status).toBe(400);
  });

  it('creates a question with new and existing tags', async () => {
    const res = await api().post('/api/questions').set(auth(fresh)).send({
      title: 'How do I debounce a search input in React?',
      body: 'Every keystroke triggers a fetch. How can I wait until the user stops typing?',
      tags: ['react', 'debounce'],
    });
    expect(res.status).toBe(201);
    expect(res.body.badges).toContain('Curious');
    qid = res.body.id;
    const detail = await api().get(`/api/questions/${qid}`);
    expect(detail.body.question.tags).toEqual(['debounce', 'react']);
  });

  it("stops other users editing someone else's question", async () => {
    const res = await api().put(`/api/questions/${qid}`).set(auth(mike)).send({
      title: 'Hijacked title that is long enough', body: 'Some new body text that is long enough to pass.', tags: ['react'],
    });
    expect(res.status).toBe(403);
  });

  it('answers, notifies the asker, and accepts the answer with reputation', async () => {
    const ans = await api().post(`/api/questions/${qid}/answers`).set(auth(mike))
      .send({ body: 'Wrap the fetch in a setTimeout inside useEffect and clear it in the cleanup function.' });
    expect(ans.status).toBe(201);

    const notes = await api().get('/api/notifications').set(auth(fresh));
    expect(notes.body.notifications.some((n) => n.type === 'answer')).toBe(true);

    const before = (await api().get('/api/users/mike_js')).body.user.reputation;
    const acc = await api().post(`/api/answers/${ans.body.id}/accept`).set(auth(fresh));
    expect(acc.body.acceptedAnswerId).toBe(ans.body.id);
    const after = (await api().get('/api/users/mike_js')).body.user.reputation;
    expect(after - before).toBe(15);

    // Toggling removes the accept and the reputation.
    await api().post(`/api/answers/${ans.body.id}/accept`).set(auth(fresh));
    expect((await api().get('/api/users/mike_js')).body.user.reputation).toBe(before);
  });

  it('lets moderators close and reopen questions', async () => {
    expect((await api().post(`/api/questions/${qid}/close`).set(auth(demo)).send({ reason: 'duplicate' })).status).toBe(403);
    const closed = await api().post(`/api/questions/${qid}/close`).set(auth(admin)).send({ reason: 'duplicate' });
    expect(closed.body.isClosed).toBe(true);
    const blocked = await api().post(`/api/questions/${qid}/answers`).set(auth(demo))
      .send({ body: 'Trying to answer a closed question here.' });
    expect(blocked.status).toBe(409);
    await api().post(`/api/questions/${qid}/reopen`).set(auth(admin));
  });
});

describe('votes and reputation', () => {
  it('upvotes, switches and removes a vote, keeping score and reputation in sync', async () => {
    const before = (await api().get('/api/users/sara_dev')).body.user.reputation;
    const q = (await api().get('/api/questions/8')).body.question; // asked by sara_dev
    const up = await api().post('/api/votes').set(auth(demo)).send({ postType: 'question', postId: 8, value: 1 });
    expect(up.body.score).toBe(q.score + 1);
    expect((await api().get('/api/users/sara_dev')).body.user.reputation).toBe(before + 5);

    const down = await api().post('/api/votes').set(auth(demo)).send({ postType: 'question', postId: 8, value: -1 });
    expect(down.body.score).toBe(q.score - 1);
    expect((await api().get('/api/users/sara_dev')).body.user.reputation).toBe(before - 2);

    const clear = await api().post('/api/votes').set(auth(demo)).send({ postType: 'question', postId: 8, value: 0 });
    expect(clear.body.score).toBe(q.score);
    expect((await api().get('/api/users/sara_dev')).body.user.reputation).toBe(before);
  });

  it('blocks voting on your own post and downvoting with low reputation', async () => {
    const own = await api().post('/api/votes').set(auth(demo)).send({ postType: 'question', postId: 3, value: 1 });
    expect(own.status).toBe(403);
    const low = await api().post('/api/votes').set(auth(fresh)).send({ postType: 'question', postId: 1, value: -1 });
    expect(low.status).toBe(403);
    expect(low.body.message).toMatch(/15 reputation/);
  });
});

describe('comments, bookmarks and profiles', () => {
  it('needs 5 reputation to comment on other posts', async () => {
    const res = await api().post('/api/comments').set(auth(fresh)).send({ postType: 'question', postId: 1, body: 'Nice question!' });
    expect(res.status).toBe(403);
    const ok = await api().post('/api/comments').set(auth(demo)).send({ postType: 'question', postId: 1, body: 'Great explanation in the answer.' });
    expect(ok.status).toBe(201);
    expect(ok.body.comment.author.username).toBe('demo');
  });

  it('toggles bookmarks', async () => {
    expect((await api().post('/api/bookmarks/2').set(auth(demo))).body.bookmarked).toBe(true);
    expect((await api().get('/api/bookmarks').set(auth(demo))).body.questions.map((q) => q.id)).toContain(2);
    expect((await api().post('/api/bookmarks/2').set(auth(demo))).body.bookmarked).toBe(false);
  });

  it('updates the profile with validation', async () => {
    const bad = await api().put('/api/users/me').set(auth(demo)).send({ displayName: 'Demo', website: 'not a url' });
    expect(bad.status).toBe(400);
    const ok = await api().put('/api/users/me').set(auth(demo)).send({ displayName: 'Demo Person', bio: 'Hello', website: 'https://example.com' });
    expect(ok.status).toBe(200);
    expect((await api().get('/api/users/demo')).body.user.displayName).toBe('Demo Person');
  });
});

describe('admin', () => {
  it('shows stats only to staff', async () => {
    expect((await api().get('/api/admin/stats').set(auth(demo))).status).toBe(403);
    const res = await api().get('/api/admin/stats').set(auth(admin));
    expect(res.body.activity).toHaveLength(14);
    expect(res.body.totals.users).toBeGreaterThan(8);
  });

  it('lets admins change roles but not their own', async () => {
    const users = (await api().get('/api/admin/users').set(auth(admin))).body.users;
    const target = users.find((u) => u.username === 'new_dev');
    const res = await api().patch(`/api/admin/users/${target.id}/role`).set(auth(admin)).send({ role: 'moderator' });
    expect(res.body.role).toBe('moderator');
    const me = users.find((u) => u.username === 'admin');
    expect((await api().patch(`/api/admin/users/${me.id}/role`).set(auth(admin)).send({ role: 'user' })).status).toBe(400);
  });
});
