import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import { Icon } from '../ui';

// Up/down voting with an optimistic update that rolls back on error.
export default function VoteBox({ postType, postId, score, myVote, isOwn, children }) {
  const [state, setState] = useState({ score, myVote });
  const [busy, setBusy] = useState(false);
  const { user, refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  async function vote(dir) {
    if (!user) { toast('Log in to vote.'); navigate('/login'); return; }
    if (isOwn) { toast("You can't vote on your own post.", 'error'); return; }
    if (busy) return;
    const value = state.myVote === dir ? 0 : dir;
    const prev = state;
    setState({ score: state.score - state.myVote + value, myVote: value });
    setBusy(true);
    try {
      const res = await api('/votes', { method: 'POST', body: { postType, postId, value } });
      setState({ score: res.score, myVote: res.myVote });
      refresh();
    } catch (err) {
      setState(prev);
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="votebox">
      <button className={`up ${state.myVote === 1 ? 'on' : ''}`} onClick={() => vote(1)} aria-pressed={state.myVote === 1} aria-label="Upvote" title="This is useful">
        <Icon name="up" />
      </button>
      <div className="hex big" aria-label={`Score ${state.score}`}>{state.score}</div>
      <button className={`down ${state.myVote === -1 ? 'on' : ''}`} onClick={() => vote(-1)} aria-pressed={state.myVote === -1} aria-label="Downvote" title="This is not useful (needs 15 reputation)">
        <Icon name="down" />
      </button>
      {children}
    </div>
  );
}
