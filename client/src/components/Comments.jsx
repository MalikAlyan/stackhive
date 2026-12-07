import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import { TimeAgo } from '../ui';

// Comments support `inline code` only, like on most Q&A sites.
function CommentText({ text }) {
  return text.split(/(`[^`]+`)/g).map((part, i) => (
    part.startsWith('`') && part.endsWith('`') && part.length > 2
      ? <code key={i} className="mono" style={{ background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 5, fontSize: '0.9em' }}>{part.slice(1, -1)}</code>
      : <span key={i}>{part}</span>
  ));
}

export default function Comments({ postType, postId, initial }) {
  const [comments, setComments] = useState(initial);
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const { user, isStaff } = useAuth();
  const toast = useToast();

  async function submit(e) {
    e.preventDefault();
    if (body.trim().length < 5) { toast('Comments need at least 5 characters.', 'error'); return; }
    setBusy(true);
    try {
      const res = await api('/comments', { method: 'POST', body: { postType, postId, body } });
      setComments((c) => [...c, res.comment]);
      setBody('');
      setOpen(false);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    try {
      await api(`/comments/${id}`, { method: 'DELETE' });
      setComments((c) => c.filter((x) => x.id !== id));
      toast('Comment deleted.');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <div className={comments.length ? 'comments' : ''}>
      {comments.map((c) => (
        <div className="comment" key={c.id}>
          <span><CommentText text={c.body} /></span>
          <span>– <Link className="who" to={`/users/${c.author.username}`}>{c.author.displayName}</Link></span>
          <TimeAgo date={c.createdAt} />
          {user && (user.id === c.author.id || isStaff) && (
            <button className="linkbtn danger" onClick={() => remove(c.id)}>delete</button>
          )}
        </div>
      ))}
      {user && !open && (
        <button className="linkbtn" style={{ marginTop: 10 }} onClick={() => setOpen(true)}>Add a comment</button>
      )}
      {open && (
        <form className="comment-form" onSubmit={submit}>
          <textarea className="input" autoFocus value={body} maxLength={600} onChange={(e) => setBody(e.target.value)}
            placeholder="Ask for clarification or suggest an improvement" aria-label="Comment" />
          <button className="btn primary sm" disabled={busy}>{busy ? 'Posting…' : 'Post comment'}</button>
          <button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>Cancel</button>
        </form>
      )}
    </div>
  );
}
