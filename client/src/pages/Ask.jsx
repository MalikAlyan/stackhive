import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../auth';
import { announceBadges, useToast } from '../toast';
import MarkdownEditor from '../components/MarkdownEditor';
import TagInput from '../components/TagInput';
import { useTitle } from '../ui';

const DRAFT_KEY = 'sh_ask_draft';

function loadDraft() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY)) || null; } catch { return null; }
}

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export default function Ask() {
  const { id } = useParams(); // present when editing
  const editing = !!id;
  const { user, ready, refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const draft = !editing ? loadDraft() : null;
  const [title, setTitle] = useState(draft?.title || '');
  const [body, setBody] = useState(draft?.body || '');
  const [tags, setTags] = useState(draft?.tags || []);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useTitle(editing ? 'Edit question' : 'Ask a question');

  const existing = useQuery({ queryKey: ['question', id], queryFn: () => api(`/questions/${id}`), enabled: editing });
  useEffect(() => {
    if (existing.data) {
      setTitle(existing.data.question.title);
      setBody(existing.data.question.body);
      setTags(existing.data.question.tags);
    }
  }, [existing.data]);

  // Save a draft as you type, so a refresh doesn't lose your question.
  useEffect(() => {
    if (editing) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, body, tags })); } catch { /* ignore */ }
  }, [editing, title, body, tags]);

  const debouncedTitle = useDebounced(title, 400);
  const similar = useQuery({
    queryKey: ['similar', debouncedTitle],
    queryFn: () => api('/questions/similar', { params: { title: debouncedTitle } }),
    enabled: !editing && debouncedTitle.trim().length >= 12,
  });

  if (ready && !user) return <Navigate to="/login" replace state={{ from: '/ask' }} />;

  function validate() {
    const e = {};
    if (title.trim().length < 15) e.title = 'Make the title at least 15 characters so people can tell what you are asking.';
    if (body.trim().length < 30) e.body = 'Add more detail: at least 30 characters. Include code and the error you see.';
    if (!tags.length) e.tags = 'Add at least one tag so the right people find your question.';
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function submit(e) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = { title, body, tags };
      const res = editing
        ? await api(`/questions/${id}`, { method: 'PUT', body: payload })
        : await api('/questions', { method: 'POST', body: payload });
      if (!editing) {
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
        announceBadges(toast, res.badges);
      }
      toast(editing ? 'Question updated.' : 'Your question is live.');
      qc.invalidateQueries({ queryKey: ['questions'] });
      qc.invalidateQueries({ queryKey: ['question', String(res.id)] });
      refresh();
      navigate(`/questions/${res.id}`);
    } catch (err) {
      if (err.field) setErrors({ [err.field]: err.message });
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="main wide" id="main">
      <div className="page-head">
        <div>
          <h1>{editing ? 'Edit your question' : 'Ask a public question'}</h1>
          <p>{editing ? 'Improve the question so it is easier to answer.' : 'Clear, specific questions with code get answered fastest.'}</p>
        </div>
      </div>
      <div className="ask-grid">
        <form className="card" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="title">Title</label>
            <span className="hint">Be specific, as if you were asking another developer.</span>
            <input id="title" className={`input ${errors.title ? 'invalid' : ''}`} value={title} maxLength={150}
              onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Why does my useEffect run twice in development?" />
            {errors.title && <span className="error-text">{errors.title}</span>}
            {similar.data?.questions.length > 0 && (
              <div className="notice" style={{ marginTop: 6 }}>
                <b>Similar questions that may already have your answer:</b>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {similar.data.questions.map((s) => (
                    <li key={s.id}><Link to={`/questions/${s.id}`} target="_blank">{s.title}</Link> <span className="muted">({s.answerCount} answers{s.hasAccepted ? ', accepted' : ''})</span></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="field">
            <label htmlFor="body">Details</label>
            <span className="hint">Describe the problem, what you expected, and what you tried. Paste code in ``` blocks.</span>
            <MarkdownEditor id="body" value={body} onChange={setBody} minLength={30} invalid={!!errors.body}
              placeholder={'What are you trying to do?\n\n```js\n// paste the relevant code\n```\n\nWhat happens instead? Include the full error message.'} />
            {errors.body && <span className="error-text">{errors.body}</span>}
          </div>
          <div className="field">
            <label htmlFor="tags">Tags</label>
            <span className="hint">Up to 5 tags. Press Enter or comma to add one.</span>
            <TagInput id="tags" value={tags} onChange={setTags} />
            {errors.tags && <span className="error-text">{errors.tags}</span>}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Post your question'}</button>
            <button type="button" className="btn ghost" onClick={() => navigate(-1)}>Cancel</button>
            {!editing && (title || body || tags.length > 0) && (
              <button type="button" className="linkbtn" onClick={() => { setTitle(''); setBody(''); setTags([]); }}>Discard draft</button>
            )}
          </div>
        </form>
        <aside className="tips">
          <h3>Writing a good question</h3>
          <ol>
            <li>Summarise the problem in the title.</li>
            <li>Describe what you expected and what actually happened.</li>
            <li>Include the smallest code that shows the problem.</li>
            <li>Paste the exact error message.</li>
            <li>Add tags for the language and the library.</li>
          </ol>
          <p>Your draft saves automatically while you type.</p>
        </aside>
      </div>
    </main>
  );
}
