import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import QuestionItem from '../components/QuestionItem';
import { Avatar, Empty, ErrorBox, Modal, TagChip, TimeAgo, useTitle } from '../ui';

// Cumulative reputation over the recent events, drawn as an area line.
function RepChart({ events, current }) {
  if (events.length < 2) return <p className="muted small">Not enough activity to chart yet.</p>;
  const chron = [...events].reverse();
  let total = current - chron.reduce((s, e) => s + e.delta, 0);
  const points = [total, ...chron.map((e) => (total += e.delta))];
  const max = Math.max(...points);
  const min = Math.min(...points);
  const W = 600; const H = 90;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * W, H - 6 - ((p - min) / (max - min || 1)) * (H - 12)]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Reputation grew from ${points[0]} to ${current}`}>
      <path d={`${line} L${W},${H} L0,${H} Z`} fill="var(--teal-soft)" />
      <path d={line} fill="none" stroke="var(--teal)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function EditProfile({ profile, onClose, onSaved }) {
  const [form, setForm] = useState({ displayName: profile.displayName, bio: profile.bio, location: profile.location, website: profile.website });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function save(e) {
    e.preventDefault();
    try {
      await api('/users/me', { method: 'PUT', body: form });
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <Modal title="Edit profile" onClose={onClose}>
      <form onSubmit={save} style={{ display: 'grid', gap: 14 }}>
        {error && <div className="notice error">{error}</div>}
        <div className="field"><label htmlFor="dn">Display name</label><input id="dn" className="input" value={form.displayName} onChange={set('displayName')} /></div>
        <div className="field"><label htmlFor="bio">About me</label><textarea id="bio" className="input" rows={4} maxLength={400} value={form.bio} onChange={set('bio')} /></div>
        <div className="field"><label htmlFor="loc">Location</label><input id="loc" className="input" value={form.location} onChange={set('location')} /></div>
        <div className="field"><label htmlFor="web">Website</label><input id="web" className="input" placeholder="https://" value={form.website} onChange={set('website')} /></div>
        <div className="modal-actions"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary">Save profile</button></div>
      </form>
    </Modal>
  );
}

export default function Profile() {
  const { username } = useParams();
  const { user: me, refresh } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState('overview');
  const [editing, setEditing] = useState(false);
  const handle = username === 'me' ? me?.username : username;
  const { data, error, isLoading } = useQuery({ queryKey: ['user', handle], queryFn: () => api(`/users/${handle}`), enabled: !!handle });
  useTitle(data?.user.displayName);

  if (isLoading || !handle) return <main className="main wide"><div className="skeleton" style={{ height: 240 }} /></main>;
  if (error) return <main className="main wide">{error.status === 404 ? <Empty title="User not found" /> : <ErrorBox error={error} />}</main>;

  const { user: u, stats, badges, topTags, questions, answers, reputationHistory } = data;
  const isMe = me?.id === u.id;
  const tiers = { gold: 0, silver: 0, bronze: 0 };
  for (const b of badges) tiers[b.tier] += 1;

  return (
    <main className="main wide" id="main">
      <div className="profile-head">
        <Avatar user={u} size={88} />
        <div>
          <h1>{u.displayName}{u.role !== 'user' && <span className="role-pill">{u.role}</span>}</h1>
          <div className="facts">
            <span>@{u.username}</span>
            <span>Member <TimeAgo date={u.createdAt} /></span>
            {u.location && <span>{u.location}</span>}
            {u.website && <a href={u.website} target="_blank" rel="noopener noreferrer nofollow">{u.website.replace(/^https?:\/\//, '')}</a>}
          </div>
        </div>
        {isMe && <button className="btn ghost" onClick={() => setEditing(true)}>Edit profile</button>}
      </div>

      <div className="statrow">
        <div><b>{u.reputation.toLocaleString()}</b><span>reputation · rank #{stats.rank}</span></div>
        <div><b>{stats.answers}</b><span>answers ({stats.accepted} accepted)</span></div>
        <div><b>{stats.questions}</b><span>questions</span></div>
        <div><b>{badges.length}</b><span>{tiers.gold} gold · {tiers.silver} silver · {tiers.bronze} bronze</span></div>
      </div>

      <div className="tabs" role="tablist">
        {[['overview', 'Overview'], ['questions', `Questions (${stats.questions})`], ['answers', `Answers (${stats.answers})`], ['reputation', 'Reputation']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      <div style={{ marginTop: 20 }}>
        {tab === 'overview' && (
          <div style={{ display: 'grid', gap: 22 }}>
            <section><h3 style={{ marginBottom: 8 }}>About</h3><p className={u.bio ? '' : 'muted'}>{u.bio || (isMe ? 'Add a short bio so others know what you work on.' : 'No bio yet.')}</p></section>
            <div className="two-col">
              <section>
                <h3 style={{ marginBottom: 10 }}>Badges</h3>
                {badges.length ? <div className="badgelist">{badges.map((b) => <span key={b.name} className={`badge ${b.tier}`} title={`Earned ${new Date(b.awardedAt).toLocaleDateString()}`}><i />{b.name}</span>)}</div>
                  : <p className="muted">No badges yet. <Link to="/help">See how to earn them.</Link></p>}
              </section>
              <section>
                <h3 style={{ marginBottom: 10 }}>Top tags</h3>
                {topTags.length ? <div className="tags">{topTags.map((t) => <span key={t.name} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><TagChip name={t.name} /><span className="muted small">×{t.count}</span></span>)}</div>
                  : <p className="muted">No activity yet.</p>}
              </section>
            </div>
            <section className="chart-card" style={{ marginBottom: 0 }}>
              <h3>Reputation over time</h3>
              <div style={{ marginTop: 12 }}><RepChart events={reputationHistory} current={u.reputation} /></div>
            </section>
            <div className="two-col">
              <section>
                <h3 style={{ marginBottom: 10 }}>Top answers</h3>
                {answers.length ? (
                  <div className="mini-list">
                    {answers.slice(0, 5).map((a) => (
                      <Link key={a.id} to={`/questions/${a.questionId}#answer-${a.id}`}><span className={`score-chip ${a.isAccepted ? 'acc' : ''}`}>{a.score}</span>{a.title}</Link>
                    ))}
                  </div>
                ) : <p className="muted">No answers yet.</p>}
              </section>
              <section>
                <h3 style={{ marginBottom: 10 }}>Top questions</h3>
                {questions.length ? (
                  <div className="mini-list">
                    {questions.slice(0, 5).map((q) => (
                      <Link key={q.id} to={`/questions/${q.id}`}><span className={`score-chip ${q.hasAccepted ? 'acc' : ''}`}>{q.score}</span>{q.title}</Link>
                    ))}
                  </div>
                ) : <p className="muted">No questions yet.</p>}
              </section>
            </div>
          </div>
        )}
        {tab === 'questions' && (questions.length ? <div className="qlist">{questions.map((q) => <QuestionItem key={q.id} q={q} />)}</div> : <Empty title="No questions yet" />)}
        {tab === 'answers' && (answers.length ? (
          <div className="mini-list">
            {answers.map((a) => (
              <Link key={a.id} to={`/questions/${a.questionId}#answer-${a.id}`}>
                <span className={`score-chip ${a.isAccepted ? 'acc' : ''}`}>{a.score}</span>
                <span style={{ flex: 1 }}>{a.title}</span>
                <span className="muted small"><TimeAgo date={a.createdAt} /></span>
              </Link>
            ))}
          </div>
        ) : <Empty title="No answers yet" />)}
        {tab === 'reputation' && (reputationHistory.length ? (
          <div className="mini-list">
            {reputationHistory.map((e, i) => (
              <Link key={i} to={e.link || '#'}>
                <span className={`delta ${e.delta > 0 ? 'pos' : 'neg'}`}>{e.delta > 0 ? '+' : ''}{e.delta}</span>
                <span style={{ flex: 1 }}>{e.reason}</span>
                <span className="muted small"><TimeAgo date={e.createdAt} /></span>
              </Link>
            ))}
          </div>
        ) : <Empty title="No reputation changes yet" />)}
      </div>

      {editing && (
        <EditProfile profile={u} onClose={() => setEditing(false)} onSaved={() => {
          setEditing(false);
          toast('Profile saved.');
          qc.invalidateQueries({ queryKey: ['user', handle] });
          refresh();
        }} />
      )}
    </main>
  );
}
