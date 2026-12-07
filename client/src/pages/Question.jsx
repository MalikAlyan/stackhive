import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../auth';
import { announceBadges, useToast } from '../toast';
import Markdown from '../components/Markdown';
import MarkdownEditor from '../components/MarkdownEditor';
import VoteBox from '../components/VoteBox';
import Comments from '../components/Comments';
import { Avatar, Empty, ErrorBox, Icon, Modal, TagChip, TimeAgo, compact, useTitle } from '../ui';

const CLOSE_REASONS = {
  duplicate: 'Duplicate: this has been asked and answered before.',
  'off-topic': 'Off-topic: not about software development.',
  'needs-details': 'Needs details: add code, errors and what you tried.',
  'opinion-based': 'Opinion-based: answers would be mostly opinions.',
};

function AuthorCard({ verb, date, user, asker }) {
  return (
    <div className={`authorcard ${asker ? 'asker' : ''}`}>
      <span className="when">{verb} <TimeAgo date={date} /></span>
      <Avatar user={user} size={34} />
      <Link to={`/users/${user.username}`}>{user.displayName}</Link>
      <span className="rep">{compact(user.reputation)} reputation</span>
    </div>
  );
}

function useViewCount(id) {
  // Count one view per question per browser session.
  useEffect(() => {
    const key = `sh_viewed_${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch { /* ignore */ }
    api(`/questions/${id}/view`, { method: 'POST' }).catch(() => {});
  }, [id]);
}

export default function Question() {
  const { id } = useParams();
  const { user, isStaff, refresh } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [answer, setAnswer] = useState('');
  const [posting, setPosting] = useState(false);
  const [answerSort, setAnswerSort] = useState('votes');
  const [closing, setClosing] = useState(false);
  const [editing, setEditing] = useState(null); // { id, body }

  useViewCount(id);
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['question', id], queryFn: () => api(`/questions/${id}`) });
  useTitle(data?.question.title);

  // Scroll to #answer-N after load.
  useEffect(() => {
    if (data && location.hash) document.querySelector(location.hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [data, location.hash]);

  if (isLoading) return <main className="main wide"><div className="skeleton" style={{ height: 300 }} /></main>;
  if (error) {
    return (
      <main className="main wide">
        {error.status === 404
          ? <Empty title="Question not found" action={<Link className="btn primary" to="/questions">Browse questions</Link>}>It may have been deleted.</Empty>
          : <ErrorBox error={error} retry={refetch} />}
      </main>
    );
  }

  const { question: q, answers, related } = data;
  const isAsker = user?.id === q.author.id;
  const reload = () => qc.invalidateQueries({ queryKey: ['question', id] });

  const sorted = [...answers].sort((a, b) => {
    if (a.isAccepted !== b.isAccepted) return a.isAccepted ? -1 : 1;
    if (answerSort === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
    if (answerSort === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
    return b.score - a.score;
  });

  async function postAnswer(e) {
    e.preventDefault();
    if (answer.trim().length < 20) { toast('Answers need at least 20 characters.', 'error'); return; }
    setPosting(true);
    try {
      const res = await api(`/questions/${q.id}/answers`, { method: 'POST', body: { body: answer } });
      setAnswer('');
      toast('Your answer was posted.');
      announceBadges(toast, res.badges);
      await reload();
      refresh();
      setTimeout(() => document.getElementById(`answer-${res.id}`)?.scrollIntoView({ behavior: 'smooth' }), 200);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setPosting(false);
    }
  }

  async function accept(answerId) {
    try {
      const res = await api(`/answers/${answerId}/accept`, { method: 'POST' });
      toast(res.acceptedAnswerId ? 'Answer accepted. Thanks for closing the loop!' : 'Accept removed.');
      reload();
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function toggleBookmark() {
    if (!user) { navigate('/login'); return; }
    try {
      const res = await api(`/bookmarks/${q.id}`, { method: 'POST' });
      toast(res.bookmarked ? 'Saved to your bookmarks.' : 'Removed from bookmarks.');
      reload();
      qc.invalidateQueries({ queryKey: ['bookmarks'] });
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function deleteQuestion() {
    if (!window.confirm('Delete this question? This cannot be undone.')) return;
    try {
      await api(`/questions/${q.id}`, { method: 'DELETE' });
      toast('Question deleted.');
      qc.invalidateQueries({ queryKey: ['questions'] });
      navigate('/questions');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function deleteAnswer(answerId) {
    if (!window.confirm('Delete this answer? This cannot be undone.')) return;
    try {
      await api(`/answers/${answerId}`, { method: 'DELETE' });
      toast('Answer deleted.');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function saveAnswerEdit() {
    try {
      await api(`/answers/${editing.id}`, { method: 'PUT', body: { body: editing.body } });
      toast('Answer updated.');
      setEditing(null);
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function closeQuestion(reason) {
    try {
      await api(`/questions/${q.id}/close`, { method: 'POST', body: { reason } });
      toast('Question closed.');
      setClosing(false);
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function reopen() {
    await api(`/questions/${q.id}/reopen`, { method: 'POST' });
    toast('Question reopened.');
    reload();
  }

  function share(path) {
    const url = `${window.location.origin}${path}`;
    navigator.clipboard?.writeText(url).then(() => toast('Link copied to clipboard.'), () => toast(url));
  }

  return (
    <main className="main" id="main">
      <article>
        <header className="qhead">
          <div className="page-head" style={{ marginBottom: 8 }}>
            <h1>{q.title}{q.isClosed && <span className="closed-pill">closed</span>}</h1>
            <Link className="btn primary" to="/ask">Ask a question</Link>
          </div>
          <div className="facts">
            <span>Asked <b><TimeAgo date={q.createdAt} /></b></span>
            <span>Active <b><TimeAgo date={q.lastActivityAt} /></b></span>
            <span>Viewed <b>{compact(q.views)} times</b></span>
          </div>
        </header>

        {q.isClosed && (
          <div className="notice warn" style={{ marginBottom: 20 }}>
            <b>Closed.</b> {CLOSE_REASONS[q.closedReason] || 'This question is closed.'} It no longer accepts answers.
          </div>
        )}

        <div className="post">
          <VoteBox key={`q${q.id}`} postType="question" postId={q.id} score={q.score} myVote={q.myVote} isOwn={isAsker}>
            <button className={`bm ${q.bookmarked ? 'on' : ''}`} onClick={toggleBookmark} aria-pressed={q.bookmarked} aria-label={q.bookmarked ? 'Remove bookmark' : 'Bookmark this question'} title="Bookmark">
              <Icon name="bookmark" />
            </button>
          </VoteBox>
          <div>
            <Markdown>{q.body}</Markdown>
            <div className="tags" style={{ marginTop: 18 }}>{q.tags.map((t) => <TagChip key={t} name={t} />)}</div>
            <div className="post-foot">
              <div className="post-actions">
                <button className="linkbtn" onClick={() => share(`/questions/${q.id}`)}>Share</button>
                {(isAsker || isStaff) && <Link className="linkbtn" to={`/questions/${q.id}/edit`}>Edit</Link>}
                {(isAsker || isStaff) && <button className="linkbtn danger" onClick={deleteQuestion}>Delete</button>}
                {isStaff && !q.isClosed && <button className="linkbtn" onClick={() => setClosing(true)}>Close</button>}
                {isStaff && q.isClosed && <button className="linkbtn" onClick={reopen}>Reopen</button>}
              </div>
              <AuthorCard verb={new Date(q.updatedAt) - new Date(q.createdAt) > 60000 ? 'edited' : 'asked'} date={q.updatedAt} user={q.author} asker />
            </div>
            <Comments key={`qc${q.id}`} postType="question" postId={q.id} initial={q.comments} />
          </div>
        </div>

        <div className="answers-head">
          <h2>{answers.length} {answers.length === 1 ? 'answer' : 'answers'}</h2>
          {answers.length > 1 && (
            <div className="seg" role="group" aria-label="Sort answers">
              {[['votes', 'Highest score'], ['newest', 'Newest'], ['oldest', 'Oldest']].map(([k, l]) => (
                <button key={k} className={answerSort === k ? 'on' : ''} onClick={() => setAnswerSort(k)}>{l}</button>
              ))}
            </div>
          )}
        </div>

        {sorted.map((a) => (
          <section key={a.id} id={`answer-${a.id}`} className={`answer ${a.isAccepted ? 'accepted' : ''}`}>
            <div className="post">
              <VoteBox key={`a${a.id}`} postType="answer" postId={a.id} score={a.score} myVote={a.myVote} isOwn={user?.id === a.author.id}>
                {(isAsker || a.isAccepted) && (
                  <button
                    className={`tick ${a.isAccepted ? 'on' : ''}`}
                    onClick={isAsker ? () => accept(a.id) : undefined}
                    disabled={!isAsker}
                    aria-pressed={a.isAccepted}
                    aria-label={a.isAccepted ? (isAsker ? 'Unaccept this answer' : 'Accepted answer') : 'Accept this answer'}
                    title={isAsker ? 'Mark this answer as the one that solved your problem' : 'The asker accepted this answer'}
                  >
                    <Icon name="check" />
                  </button>
                )}
              </VoteBox>
              <div>
                {a.isAccepted && <div className="accepted-label"><Icon name="check" width="14" height="14" /> Accepted answer</div>}
                {editing?.id === a.id ? (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <MarkdownEditor value={editing.body} onChange={(body) => setEditing({ ...editing, body })} minLength={20} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn primary sm" onClick={saveAnswerEdit}>Save edit</button>
                      <button className="btn ghost sm" onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                  </div>
                ) : <Markdown>{a.body}</Markdown>}
                <div className="post-foot">
                  <div className="post-actions">
                    <button className="linkbtn" onClick={() => share(`/questions/${q.id}#answer-${a.id}`)}>Share</button>
                    {(user?.id === a.author.id || isStaff) && <button className="linkbtn" onClick={() => setEditing({ id: a.id, body: a.body })}>Edit</button>}
                    {(user?.id === a.author.id || isStaff) && <button className="linkbtn danger" onClick={() => deleteAnswer(a.id)}>Delete</button>}
                  </div>
                  <AuthorCard verb="answered" date={a.createdAt} user={a.author} asker={a.author.id === q.author.id} />
                </div>
                <Comments key={`ac${a.id}`} postType="answer" postId={a.id} initial={a.comments} />
              </div>
            </div>
          </section>
        ))}

        <section style={{ marginTop: 30 }}>
          <h2 style={{ marginBottom: 12 }}>Your answer</h2>
          {q.isClosed ? (
            <div className="notice">This question is closed, so new answers are turned off.</div>
          ) : user ? (
            <form onSubmit={postAnswer} style={{ display: 'grid', gap: 12 }}>
              <MarkdownEditor value={answer} onChange={setAnswer} minLength={20} id="answer-body"
                placeholder="Explain the solution. Code blocks with ``` get syntax highlighting." />
              <div><button className="btn primary" disabled={posting}>{posting ? 'Posting…' : 'Post your answer'}</button></div>
            </form>
          ) : (
            <div className="notice"><Link to="/login">Log in</Link> or <Link to="/register">sign up</Link> to post an answer.</div>
          )}
        </section>
      </article>

      <aside className="aside">
        {related.length > 0 && (
          <div className="widget">
            <h3>Related questions</h3>
            <div className="body">
              {related.map((r) => (
                <Link key={r.id} to={`/questions/${r.id}`} style={{ display: 'flex', gap: 10 }}>
                  <span className={`score-chip ${r.answerCount ? '' : ''}`}>{r.score}</span>
                  <span style={{ color: 'var(--ink)' }}>{r.title}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
        <div className="widget">
          <h3>How voting works</h3>
          <div className="body muted">
            <p>Upvote posts that are useful. Authors earn +10 for an upvoted answer and +5 for a question. Accepted answers earn +15.</p>
            <Link to="/help">Reputation and badges</Link>
          </div>
        </div>
      </aside>

      {closing && (
        <Modal title="Why should this question be closed?" onClose={() => setClosing(false)}>
          <div style={{ display: 'grid', gap: 8 }}>
            {Object.entries(CLOSE_REASONS).map(([key, label]) => (
              <button key={key} className="btn ghost" style={{ justifyContent: 'flex-start', whiteSpace: 'normal', height: 'auto', padding: 12, textAlign: 'left' }} onClick={() => closeQuestion(key)}>{label}</button>
            ))}
          </div>
          <div className="modal-actions"><button className="btn ghost" onClick={() => setClosing(false)}>Cancel</button></div>
        </Modal>
      )}
    </main>
  );
}
