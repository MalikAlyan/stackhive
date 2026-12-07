import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../auth';
import QuestionItem from '../components/QuestionItem';
import Sidebar from '../components/Sidebar';
import { Empty, ErrorBox, Honeycomb, ListSkeleton, Pager, useTitle } from '../ui';

const SORTS = [
  ['active', 'Active'],
  ['newest', 'Newest'],
  ['trending', 'Trending'],
  ['votes', 'Top voted'],
  ['unanswered', 'Unanswered'],
];

export default function Questions({ home = false }) {
  const { tag } = useParams();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const search = params.get('q') || '';
  const sort = params.get('sort') || (home ? 'trending' : 'active');
  const page = Number(params.get('page') || 1);

  const tagInfo = useQuery({ queryKey: ['tag', tag], queryFn: () => api(`/tags/${encodeURIComponent(tag)}`), enabled: !!tag });
  const list = useQuery({
    queryKey: ['questions', { search, sort, page, tag }],
    queryFn: () => api('/questions', { params: { search, sort, page, tag, limit: home ? 10 : 15 } }),
    placeholderData: keepPreviousData,
  });

  const title = tag ? `Questions tagged [${tag}]` : search ? `Search results` : home ? '' : 'All questions';
  useTitle(title);

  const set = (next) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v === undefined || v === '' || v === null) p.delete(k); else p.set(k, v);
    }
    setParams(p);
  };

  return (
    <main className="main" id="main">
      <section>
        {home && (
          <div className="hero">
            <Honeycomb className="honeycomb" />
            <div>
              <h1>{user ? `Welcome back, ${user.displayName.split(' ')[0]}` : 'Every developer question, answered by the hive'}</h1>
              <p>Ask about code, share what you know, and earn reputation when your answers help someone.</p>
            </div>
            <div><Link className="btn primary" to="/ask">Ask a question</Link></div>
          </div>
        )}
        <div className="page-head">
          <div>
            <h1 style={{ fontSize: home ? 22 : 28 }}>{home ? 'Trending questions' : title}</h1>
            {tagInfo.data?.tag.description && <p>{tagInfo.data.tag.description}</p>}
            {search && <p>Showing results for <b>“{search}”</b>. Tip: use <code>[tag]</code>, <code>is:unanswered</code>, <code>is:accepted</code> or <code>user:name</code>.</p>}
          </div>
          {!home && <Link className="btn primary" to="/ask">Ask a question</Link>}
        </div>

        <div className="toolbar" style={{ marginBottom: 0 }}>
          <span className="muted small">{list.data ? `${list.data.total.toLocaleString()} ${list.data.total === 1 ? 'question' : 'questions'}` : ' '}</span>
          <div className="tabs" role="tablist" style={{ border: 0 }}>
            {SORTS.map(([key, label]) => (
              <button key={key} role="tab" aria-selected={sort === key} className={sort === key ? 'on' : ''} onClick={() => set({ sort: key, page: '' })}>{label}</button>
            ))}
          </div>
        </div>
        <div style={{ borderTop: '1px solid var(--line)' }} />

        {list.isLoading && <ListSkeleton />}
        {list.error && <ErrorBox error={list.error} retry={list.refetch} />}
        {list.data && !list.data.questions.length && (
          <Empty title={search ? 'No questions match that search' : 'No questions here yet'}
            action={<Link className="btn primary" to="/ask">Ask the first one</Link>}>
            {search ? 'Try fewer words, or remove a filter.' : 'Be the first to ask.'}
          </Empty>
        )}
        {list.data && (
          <div className="qlist" style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.data.questions.map((q) => <QuestionItem key={q.id} q={q} />)}
          </div>
        )}
        {list.data && !home && <Pager page={list.data.page} pages={list.data.pages} onPage={(p) => { set({ page: p }); window.scrollTo(0, 0); }} />}
        {home && list.data && <p style={{ marginTop: 18 }}><Link to="/questions">Browse all {list.data.total} questions</Link></p>}
      </section>
      <Sidebar />
    </main>
  );
}
