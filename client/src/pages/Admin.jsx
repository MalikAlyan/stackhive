import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import { Avatar, ErrorBox, TimeAgo, useTitle } from '../ui';

const SERIES = [['questions', 'var(--teal)', 'Questions'], ['answers', 'var(--honey)', 'Answers'], ['users', 'var(--faint)', 'New members']];

function ActivityChart({ activity }) {
  const max = Math.max(1, ...activity.flatMap((d) => SERIES.map(([k]) => d[k])));
  return (
    <div className="chart-card">
      <h2>Activity, last 14 days</h2>
      <div className="legend">{SERIES.map(([k, c, l]) => <span key={k}><i style={{ background: c }} />{l}</span>)}</div>
      <div className="bars" role="img" aria-label="Daily questions, answers and new members over the last 14 days">
        {activity.map((d) => (
          <div className="col" key={d.date} title={`${d.date}: ${d.questions} questions, ${d.answers} answers, ${d.users} new members`}>
            {SERIES.map(([k, c]) => <span key={k} style={{ height: `${(d[k] / max) * 100}%`, background: c }} />)}
          </div>
        ))}
      </div>
      <div className="bars-x">{activity.map((d) => <span key={d.date}>{d.date.slice(8)}</span>)}</div>
    </div>
  );
}

function UserRoles() {
  const [search, setSearch] = useState('');
  const toast = useToast();
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const { data, error } = useQuery({ queryKey: ['admin-users', search], queryFn: () => api('/admin/users', { params: { search } }) });
  async function setRole(u, role) {
    try {
      await api(`/admin/users/${u.id}/role`, { method: 'PATCH', body: { role } });
      toast(`${u.displayName} is now ${role === 'user' ? 'a regular user' : `a ${role}`}.`);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    } catch (err) {
      toast(err.message, 'error');
    }
  }
  return (
    <section className="chart-card">
      <div className="toolbar"><h2>Members and roles</h2>
        <input className="input" type="search" placeholder="Search name, username or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search members" /></div>
      {error && <ErrorBox error={error} />}
      <div className="scroll">
        <table className="table">
          <thead><tr><th>Member</th><th>Email</th><th style={{ textAlign: 'right' }}>Reputation</th><th>Joined</th><th>Role</th></tr></thead>
          <tbody>
            {data?.users.map((u) => (
              <tr key={u.id}>
                <td><Link to={`/users/${u.username}`} style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Avatar user={u} size={24} />{u.displayName}</Link></td>
                <td className="muted">{u.email}</td>
                <td style={{ textAlign: 'right' }} className="mono">{u.reputation}</td>
                <td className="muted" style={{ whiteSpace: 'nowrap' }}><TimeAgo date={u.createdAt} /></td>
                <td>
                  <select value={u.role} disabled={u.id === me.id} onChange={(e) => setRole(u, e.target.value)} aria-label={`Role for ${u.displayName}`}>
                    <option value="user">User</option><option value="moderator">Moderator</option><option value="admin">Admin</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function Admin() {
  const { user, ready, isStaff } = useAuth();
  useTitle('Moderation');
  const { data, error } = useQuery({ queryKey: ['admin-stats'], queryFn: () => api('/admin/stats'), enabled: !!isStaff });
  if (ready && !isStaff) return <Navigate to="/" replace />;
  const t = data?.totals;
  const maxTag = Math.max(1, ...(data?.topTags.map((x) => x.count) || [1]));
  return (
    <main className="main wide" id="main">
      <div className="page-head"><div><h1>Moderation dashboard</h1><p>Community health at a glance. Moderators can close questions and remove posts; admins can also manage roles.</p></div></div>
      {error && <ErrorBox error={error} />}
      {t && (
        <div className="kpis">
          {[['users', 'Members'], ['questions', 'Questions'], ['answers', 'Answers'], ['comments', 'Comments'], ['votes', 'Votes cast'], ['unanswered', 'Unanswered']].map(([k, l]) => (
            <div className="kpi" key={k}><b>{t[k].toLocaleString()}</b><span>{l}</span></div>
          ))}
        </div>
      )}
      {data && <ActivityChart activity={data.activity} />}
      {data && (
        <div className="two-col" style={{ marginBottom: 22 }}>
          <section className="chart-card" style={{ marginBottom: 0 }}>
            <h2 style={{ marginBottom: 14 }}>Top tags</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              {data.topTags.map((tag) => (
                <div className="hbar" key={tag.name}><span className="mono small">{tag.name}</span><div className="track"><span style={{ width: `${(tag.count / maxTag) * 100}%` }} /></div><span className="mono small">{tag.count}</span></div>
              ))}
            </div>
          </section>
          <section className="chart-card" style={{ marginBottom: 0 }}>
            <h2 style={{ marginBottom: 14 }}>Closed questions</h2>
            {data.closedQuestions.length ? (
              <div className="mini-list">{data.closedQuestions.map((q) => <Link key={q.id} to={`/questions/${q.id}`}><span className="score-chip">{q.reason}</span>{q.title}</Link>)}</div>
            ) : <p className="muted">Nothing closed. Open a question and use Close to moderate it.</p>}
            <h2 style={{ margin: '18px 0 10px' }}>Newest members</h2>
            <div className="mini-list">{data.newestUsers.map((u) => <Link key={u.id} to={`/users/${u.username}`}><Avatar user={u} size={24} />{u.displayName}<span className="muted small" style={{ marginLeft: 'auto' }}><TimeAgo date={u.createdAt} /></span></Link>)}</div>
          </section>
        </div>
      )}
      {user?.role === 'admin' && <UserRoles />}
    </main>
  );
}
