// Sample community content for the demo. Every account uses the password
// "Demo123!" except the admin, which uses "Admin123!".

const users = [
  { username: 'admin', email: 'admin@stackhive.dev', display_name: 'Hive Admin', role: 'admin', avatar_color: '#17181C',
    bio: 'Keeps the hive tidy. Moderator account for the StackHive demo.', location: 'Internet' },
  { username: 'demo', email: 'demo@stackhive.dev', display_name: 'Demo User', role: 'user', avatar_color: '#0B7A75',
    bio: 'Try StackHive with this account: ask, answer, vote and comment.', location: 'Multan, Pakistan' },
  { username: 'sara_dev', email: 'sara@stackhive.dev', display_name: 'Sara Khan', role: 'moderator', avatar_color: '#C2410C',
    bio: 'Backend engineer. Postgres, Node and too much coffee.', location: 'Lahore, Pakistan', website: 'https://example.com' },
  { username: 'mike_js', email: 'mike@stackhive.dev', display_name: 'Mike Turner', role: 'user', avatar_color: '#4338CA',
    bio: 'Frontend developer who loves React and accessible UI.', location: 'Toronto, Canada' },
  { username: 'ayesha_codes', email: 'ayesha@stackhive.dev', display_name: 'Ayesha Malik', role: 'user', avatar_color: '#BE185D',
    bio: 'CS student learning full-stack development.', location: 'Islamabad, Pakistan' },
  { username: 'li_wei', email: 'li@stackhive.dev', display_name: 'Li Wei', role: 'user', avatar_color: '#15803D',
    bio: 'DevOps and cloud. Docker, CI pipelines, Linux.', location: 'Singapore' },
  { username: 'omar_py', email: 'omar@stackhive.dev', display_name: 'Omar Farooq', role: 'user', avatar_color: '#A16207',
    bio: 'Python and data engineering, slowly converting to TypeScript.', location: 'Dubai, UAE' },
  { username: 'nina_ux', email: 'nina@stackhive.dev', display_name: 'Nina Petrova', role: 'user', avatar_color: '#7C3AED',
    bio: 'Designer who codes. CSS layout nerd.', location: 'Berlin, Germany' },
];

const tags = [
  ['javascript', 'The language of the web. Use for questions about core JavaScript (ES2015+) behaviour.'],
  ['react', 'A library for building user interfaces from components. Include your React version.'],
  ['node.js', 'JavaScript runtime for servers, tools and scripts.'],
  ['express', 'Minimal web framework for Node.js: routing, middleware and HTTP APIs.'],
  ['postgresql', 'Open-source relational database. Include your schema and the query you ran.'],
  ['sql', 'Structured Query Language questions that are not tied to one database.'],
  ['css', 'Styling and layout: flexbox, grid, selectors, animations.'],
  ['typescript', 'Typed superset of JavaScript that compiles to plain JavaScript.'],
  ['authentication', 'Sign-in, sessions, tokens, OAuth and password storage.'],
  ['jwt', 'JSON Web Tokens for stateless authentication.'],
  ['git', 'Version control with Git: branches, merges, rebases, remotes.'],
  ['docker', 'Containers: images, Dockerfiles, compose files.'],
  ['performance', 'Making code, queries or pages faster. Show measurements.'],
  ['python', 'General-purpose language. Mention your Python version.'],
  ['html', 'Markup for web pages, semantics and accessibility.'],
  ['vite', 'Fast frontend build tool and dev server.'],
];

// votes: arrays of usernames who voted up / down
const questions = [
  {
    author: 'ayesha_codes', days: 1, views: 312, tags: ['react', 'javascript'],
    title: 'Why does my useEffect run twice in development?',
    body: `I have a component that fetches data when it mounts:

\`\`\`jsx
useEffect(() => {
  console.log('fetching');
  fetch('/api/posts').then(r => r.json()).then(setPosts);
}, []);
\`\`\`

In the console I see **"fetching" twice** every time the page loads. In production it only runs once. Is this a bug in my code or in React?`,
    votes: { up: ['mike_js', 'sara_dev', 'li_wei', 'omar_py', 'nina_ux', 'demo'], down: [] },
    comments: [{ author: 'mike_js', body: 'Are you rendering inside `<React.StrictMode>` in main.jsx?' }],
    answers: [
      {
        author: 'mike_js', accepted: true, votes: { up: ['sara_dev', 'ayesha_codes', 'li_wei', 'omar_py', 'nina_ux', 'demo', 'admin'], down: [] },
        body: `This is expected. In development, **React 18+ Strict Mode mounts every component twice** (mount → unmount → mount) to help you find effects that are missing a cleanup.

It does not happen in production builds.

The fix is not to remove Strict Mode, but to make the effect safe to run twice. For fetches, ignore the stale response:

\`\`\`jsx
useEffect(() => {
  let ignore = false;
  fetch('/api/posts')
    .then(r => r.json())
    .then(data => { if (!ignore) setPosts(data); });
  return () => { ignore = true; };
}, []);
\`\`\`

Or use an \`AbortController\` and call \`controller.abort()\` in the cleanup. A data library such as TanStack Query handles this for you.`,
        comments: [{ author: 'ayesha_codes', body: 'That was it, thank you! The AbortController version works great.' }],
      },
      {
        author: 'omar_py', votes: { up: ['li_wei'], down: [] },
        body: 'Quick check: open `main.jsx` and look for `<React.StrictMode>`. If you remove it the double call goes away, but the accepted answer explains why you should keep it and add a cleanup instead.',
      },
    ],
  },
  {
    author: 'omar_py', days: 2, views: 188, tags: ['postgresql', 'sql', 'performance'],
    title: 'Postgres query with LIKE is slow on a table with 2 million rows',
    body: `I'm searching product names with:

\`\`\`sql
SELECT id, name FROM products WHERE name ILIKE '%wireless%' LIMIT 20;
\`\`\`

It takes about **1.8 seconds**. I added a normal B-tree index on \`name\` but \`EXPLAIN\` still shows a sequential scan. How can I speed this up?`,
    votes: { up: ['sara_dev', 'li_wei', 'mike_js'], down: [] },
    comments: [],
    answers: [
      {
        author: 'sara_dev', accepted: true, votes: { up: ['omar_py', 'li_wei', 'mike_js', 'ayesha_codes', 'nina_ux', 'demo', 'admin', 'admin'], down: [] },
        body: `A B-tree index can't help with a **leading wildcard** (\`'%wireless%'\`), because the index is sorted from the first character.

Use a **trigram index** from the \`pg_trgm\` extension, which supports \`LIKE\`/\`ILIKE\` with wildcards on both sides:

\`\`\`sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX products_name_trgm ON products USING gin (name gin_trgm_ops);
\`\`\`

Run \`EXPLAIN ANALYZE\` again and you should see a *Bitmap Index Scan*. On a similar table this took the query from seconds to a few milliseconds.

If you need ranking by relevance or word stemming, look at full-text search (\`tsvector\` + \`to_tsquery\`) instead.`,
        comments: [
          { author: 'omar_py', body: 'Down to 9 ms. Incredible, thanks Sara.' },
          { author: 'li_wei', body: 'Worth noting the GIN index makes inserts a bit slower, usually a fine trade-off.' },
        ],
      },
    ],
  },
  {
    author: 'demo', days: 3, views: 97, tags: ['express', 'node.js', 'authentication', 'jwt'],
    title: 'Where should I store a JWT in a React + Express app?',
    body: `My Express API returns a JWT after login. Right now I store it in \`localStorage\` and send it in the \`Authorization\` header.

I've read that \`localStorage\` is vulnerable to XSS. Should I move the token to a cookie? What's the safer setup for a small project?`,
    votes: { up: ['ayesha_codes', 'mike_js'], down: [] },
    comments: [],
    answers: [
      {
        author: 'sara_dev', votes: { up: ['demo', 'mike_js', 'li_wei'], down: [] },
        body: `Both options have trade-offs:

| Storage | XSS risk | CSRF risk |
|---|---|---|
| \`localStorage\` | Any injected script can read the token | None, you add the header yourself |
| \`httpOnly\` cookie | Scripts **cannot** read it | Needs \`SameSite\` or a CSRF token |

For most apps an **\`httpOnly\`, \`Secure\`, \`SameSite=Lax\` cookie** is the safer default:

\`\`\`js
res.cookie('token', token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});
\`\`\`

Then read it in middleware with \`cookie-parser\`. Whatever you choose, the real protection against XSS is escaping user content and a Content Security Policy.`,
        comments: [{ author: 'demo', body: 'The table makes it really clear. Going with the cookie.' }],
      },
      {
        author: 'mike_js', votes: { up: ['ayesha_codes'], down: [] },
        body: 'For a small learning project `localStorage` is fine. Just keep the token short-lived (for example 15 minutes) and add a refresh flow later when you need it.',
      },
    ],
  },
  {
    author: 'nina_ux', days: 4, views: 420, tags: ['css', 'html'],
    title: 'How do I center a div both horizontally and vertically?',
    body: `I know this is a classic, but which approach is considered best in 2026? I want a card centered in the viewport and it should work on mobile.`,
    votes: { up: ['mike_js', 'ayesha_codes', 'demo', 'omar_py'], down: ['li_wei'] },
    comments: [{ author: 'mike_js', body: 'A rite of passage for every web developer 😄' }],
    answers: [
      {
        author: 'mike_js', accepted: true, votes: { up: ['nina_ux', 'ayesha_codes', 'demo', 'omar_py', 'sara_dev', 'li_wei', 'admin', 'admin', 'admin', 'admin', 'admin'], down: [] },
        body: `Use **grid** on the parent. Two lines:

\`\`\`css
.wrapper {
  display: grid;
  place-items: center;
  min-height: 100dvh; /* dvh avoids the mobile address-bar jump */
}
\`\`\`

Flexbox works too:

\`\`\`css
.wrapper { display: flex; align-items: center; justify-content: center; min-height: 100dvh; }
\`\`\`

Avoid the old \`position: absolute; transform: translate(-50%, -50%)\` trick unless you really need the element taken out of the layout.`,
      },
    ],
  },
  {
    author: 'li_wei', days: 5, views: 143, tags: ['docker', 'node.js'],
    title: 'Docker image for my Node app is 1.2 GB. How do I make it smaller?',
    body: `My Dockerfile:

\`\`\`dockerfile
FROM node:22
WORKDIR /app
COPY . .
RUN npm install
CMD ["node", "server.js"]
\`\`\`

The final image is **1.2 GB**. What are the usual ways to shrink it?`,
    votes: { up: ['sara_dev', 'omar_py'], down: [] },
    comments: [],
    answers: [
      {
        author: 'sara_dev', accepted: true, votes: { up: ['li_wei', 'omar_py', 'mike_js', 'demo'], down: [] },
        body: `Three changes usually get a Node image under 200 MB:

1. **Use a slim base**: \`node:22-alpine\` or \`node:22-slim\`.
2. **Install only production deps**: \`npm ci --omit=dev\`.
3. **Add a \`.dockerignore\`** so \`node_modules\`, \`.git\` and logs aren't copied.

\`\`\`dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
USER node
CMD ["node", "server.js"]
\`\`\`

Copying \`package*.json\` first also means Docker caches the install layer, so rebuilds are much faster.`,
      },
    ],
  },
  {
    author: 'mike_js', days: 6, views: 76, tags: ['typescript', 'react'],
    title: 'How do I type an onChange event for an input in React with TypeScript?',
    body: `This gives me an implicit \`any\` error:

\`\`\`tsx
function handleChange(e) {
  setName(e.target.value);
}
\`\`\`

What type should \`e\` be?`,
    votes: { up: ['ayesha_codes', 'nina_ux'], down: [] },
    comments: [],
    answers: [
      {
        author: 'nina_ux', accepted: true, votes: { up: ['mike_js', 'ayesha_codes', 'demo'], down: [] },
        body: `Use React's event type with the element as the generic:

\`\`\`tsx
function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
  setName(e.target.value);
}
\`\`\`

If you write the handler inline (\`onChange={e => setName(e.target.value)}\`) TypeScript infers the type for you.`,
      },
    ],
  },
  {
    author: 'ayesha_codes', days: 8, views: 64, tags: ['git'],
    title: 'I committed to main by mistake. How do I move the commit to a new branch?',
    body: `I made two commits on \`main\` that should have been on a feature branch. I haven't pushed yet. How can I move them?`,
    votes: { up: ['li_wei', 'demo'], down: [] },
    comments: [],
    answers: [
      {
        author: 'li_wei', accepted: true, votes: { up: ['ayesha_codes', 'demo', 'mike_js'], down: [] },
        body: `Since you haven't pushed, this is safe:

\`\`\`bash
git branch feature/login     # new branch points at your current commit
git reset --hard HEAD~2      # move main back two commits
git switch feature/login     # your work is here
\`\`\`

Run \`git log --oneline\` before the reset to double-check the number of commits.`,
        comments: [{ author: 'sara_dev', body: 'Make sure you have no uncommitted changes before `reset --hard`.' }],
      },
    ],
  },
  {
    author: 'sara_dev', days: 9, views: 51, tags: ['express', 'node.js'],
    title: 'Do I still need try/catch in every async Express route?',
    body: `In Express 4 I wrapped every async handler in \`try/catch\` or a helper like \`asyncHandler\`. Is that still needed?`,
    votes: { up: ['mike_js', 'li_wei', 'omar_py'], down: [] },
    comments: [],
    answers: [
      {
        author: 'omar_py', votes: { up: ['sara_dev', 'li_wei'], down: [] },
        body: `Not with **Express 5**. Rejected promises from route handlers and middleware are now forwarded to your error handler automatically:

\`\`\`js
app.get('/users/:id', async (req, res) => {
  const user = await db.findUser(req.params.id); // throws? goes to error handler
  res.json(user);
});

app.use((err, req, res, next) => {
  res.status(err.status || 500).json({ message: err.message });
});
\`\`\``,
      },
    ],
  },
  {
    author: 'omar_py', days: 11, views: 39, tags: ['python', 'javascript'],
    title: 'What is the JavaScript equivalent of Python list comprehensions?',
    body: `In Python I write \`[x * 2 for x in nums if x > 3]\`. What's the idiomatic JavaScript version?`,
    votes: { up: ['ayesha_codes'], down: [] },
    comments: [],
    answers: [
      {
        author: 'mike_js', accepted: true, votes: { up: ['omar_py', 'ayesha_codes'], down: [] },
        body: 'Chain `filter` and `map`:\n\n```js\nconst result = nums.filter(x => x > 3).map(x => x * 2);\n```\n\nFor very large arrays you can do both in one pass with `reduce` or a plain `for...of` loop, but the chained version is the most readable.',
      },
    ],
  },
  {
    author: 'demo', days: 12, views: 28, tags: ['vite', 'react'],
    title: 'Environment variables are undefined in my Vite React app',
    body: 'I added `API_URL=http://localhost:5000` to `.env` but `import.meta.env.API_URL` is `undefined`. What am I missing?',
    votes: { up: ['mike_js'], down: [] },
    comments: [],
    answers: [],
  },
  {
    author: 'nina_ux', days: 14, views: 22, tags: ['css'],
    title: 'CSS grid: how to make cards wrap without media queries?',
    body: 'I want a grid of cards that shows as many 250px-wide columns as fit, and wraps on small screens. Can grid do that without media queries?',
    votes: { up: ['ayesha_codes', 'mike_js'], down: [] },
    comments: [],
    answers: [
      {
        author: 'mike_js', votes: { up: ['nina_ux'], down: [] },
        body: 'Yes, with `auto-fill` and `minmax`:\n\n```css\n.cards {\n  display: grid;\n  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));\n  gap: 16px;\n}\n```\n\nUse `auto-fit` instead if you want the cards to stretch when there are only a few of them.',
      },
    ],
  },
  {
    author: 'ayesha_codes', days: 15, views: 18, tags: ['sql', 'postgresql'],
    title: 'Difference between WHERE and HAVING in SQL?',
    body: 'Both filter rows, so when should I use `HAVING` instead of `WHERE`?',
    votes: { up: [], down: [] },
    comments: [],
    answers: [],
  },
];

module.exports = { users, tags, questions };
