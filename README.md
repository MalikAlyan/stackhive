# 🐝 StackHive

A full-stack **developer Q&A platform**, similar to a focused Stack Overflow. People ask questions, post answers with Markdown and syntax-highlighted code, vote, earn reputation and badges, and moderators keep the community tidy.

**Live demo:** https://stackhive-beta.vercel.app

| Account | Login | Password |
|---|---|---|
| Regular user | `demo@stackhive.dev` | `Demo123!` |
| Admin / moderator | `admin` | `Admin123!` |

The login page also has one-click demo buttons.

![StackHive home page](docs/home.jpg)

---

## ✨ Features

**Questions and answers**
- Ask, edit and delete questions with a **Markdown editor** (toolbar, keyboard shortcuts, live preview)
- **Syntax highlighting** for code blocks, plus GitHub-style tables
- Tags with autocomplete (up to 5 per question); new tags are created on the fly
- **Similar questions** appear while you type a title, to prevent duplicates
- Drafts are saved automatically while you write
- Answers sorted by score, newest or oldest, with the accepted answer pinned on top
- Comments on questions and answers, with inline `code`

**Voting, reputation and badges**
- Up and down votes with optimistic UI updates and rollback on error
- Reputation rules: +10 upvoted answer, +5 upvoted question, +15 accepted answer, +2 for accepting, -2 for a downvote
- **Privileges unlocked by reputation**: downvoting at 15, commenting anywhere at 5
- 10 **automatic badges** in bronze, silver and gold (Curious, Solved, Nice Answer, Great Answer, Trusted…)
- Full reputation history and a reputation-over-time chart on every profile

**Discovery**
- Search with operators: `[react]`, `is:unanswered`, `is:accepted`, `is:closed`, `user:name`
- Sort by active, newest, trending (a weighted score of votes, answers and views), top voted or unanswered
- Pagination, tag pages, user leaderboard, related questions
- Press <kbd>/</kbd> anywhere to jump to search

**Community**
- User profiles: stats, global rank, badges, top tags, top posts, editable bio
- **Notifications** for new answers, comments, accepted answers, badges and moderation, with an unread counter
- Bookmarks
- **Moderation dashboard**: KPIs, 14-day activity chart, top tags, closed questions
- Moderators can close and reopen questions and remove any post; admins can manage user roles

**Quality**
- Light and dark mode, fully responsive, keyboard accessible
- Input validation on both client and server (zod)
- Rate limiting on sign-in, sign-up and writes; secure headers with Helmet
- **18 API integration tests** (Vitest + Supertest), run in CI against both in-memory and real PostgreSQL 16
- Code-split frontend: rarely visited pages and the Markdown engine load on demand

| Question page | Profile |
|---|---|
| ![Question page](docs/question.jpg) | ![Profile](docs/profile.jpg) |
| **Moderation dashboard** | **Dark mode** |
| ![Moderation dashboard](docs/admin.jpg) | ![Dark mode](docs/dark.jpg) |

---

## 🧱 Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 6, TanStack Query, Vite |
| Markdown | react-markdown, remark-gfm, rehype-highlight |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL (`pg`), with [pg-mem](https://github.com/oguimbal/pg-mem) as a zero-setup fallback |
| Auth & security | JWT, bcrypt, zod validation, Helmet, express-rate-limit |
| Testing & CI | Vitest, Supertest, GitHub Actions |
| Hosting | Vercel (static frontend + Express as a serverless function) |

## 🗂 Architecture

```
stackhive/
├── api/index.js              # Vercel serverless entry → Express app
├── client/                   # React frontend (Vite)
│   └── src/
│       ├── pages/            # Questions, Question, Ask, Profile, Admin, Tags, Users…
│       ├── components/       # Layout, VoteBox, MarkdownEditor, TagInput, Comments…
│       ├── api.js            # fetch wrapper with auth + error handling
│       └── auth.jsx          # auth context, notification polling
├── server/
│   ├── src/
│   │   ├── app.js            # Express app, middleware, routes
│   │   ├── db/               # schema.sql, seed data, pg / pg-mem pool
│   │   ├── routes/           # auth, questions, answers, interactions, community, admin
│   │   ├── services/         # reputation, badges, notifications, post helpers
│   │   └── middleware/       # JWT auth, roles, zod validation
│   └── tests/api.test.js     # integration tests
└── .github/workflows/ci.yml  # tests on in-memory + Postgres, client build
```

**Data model:** `users`, `questions`, `answers`, `comments`, `votes`, `tags`, `question_tags`, `bookmarks`, `badges`, `notifications`, `reputation_events`. Scores and answer counts are denormalised on the post rows so list pages stay fast, and every reputation change is logged as an event, so a user's history is fully auditable.

## 🚀 Running locally

Needs Node.js 18+.

```bash
git clone https://github.com/MalikAlyan/stackhive.git
cd stackhive
npm run install:all

# terminal 1: API on http://localhost:5000
cd server && npm run dev

# terminal 2: React app on http://localhost:5173
cd client && npm run dev
```

No database setup is needed: without `DATABASE_URL`, the API runs on an in-memory PostgreSQL seeded with a demo community. To use a real database, copy `server/.env.example` to `server/.env` and set `DATABASE_URL`. The schema and demo data are created on first start.

```bash
cd server && npm test   # 18 integration tests
```

## ☁️ Deploying

**Vercel:** import the repo, set **Application Preset** to **Other**, and deploy. `vercel.json` builds the client and serves the Express API from `api/index.js`.

For permanent data, add a free Postgres database (for example Neon from the Vercel Storage tab) and set `DATABASE_URL` and `JWT_SECRET` in the project's environment variables. Without it, the demo runs in memory and resets when the serverless function restarts.

## 📄 License

MIT © Alyan Riaz
