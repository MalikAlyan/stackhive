import { Link, Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../auth';
import { Empty, ErrorBox, TimeAgo, useTitle } from '../ui';

const LABELS = { answer: 'New answer', comment: 'Comment', accepted: 'Accepted', badge: 'Badge', closed: 'Moderation', welcome: 'Welcome' };

export default function Notifications() {
  const { user, ready, setUnread } = useAuth();
  const qc = useQueryClient();
  useTitle('Notifications');
  const { data, error } = useQuery({ queryKey: ['notifications'], queryFn: () => api('/notifications'), enabled: !!user });
  if (ready && !user) return <Navigate to="/login" replace />;

  async function readAll() {
    await api('/notifications/read-all', { method: 'POST' });
    setUnread(0);
    qc.invalidateQueries({ queryKey: ['notifications'] });
  }

  return (
    <main className="main wide" id="main">
      <div className="page-head">
        <div><h1>Notifications</h1><p>Answers to your questions, comments on your posts, and badges you earn.</p></div>
        {data?.unread > 0 && <button className="btn ghost" onClick={readAll}>Mark all as read</button>}
      </div>
      {error && <ErrorBox error={error} />}
      {data && !data.notifications.length && <Empty title="You're all caught up" />}
      <div className="mini-list">
        {data?.notifications.map((n) => (
          <Link key={n.id} to={n.link || '/'} style={n.isRead ? undefined : { background: 'var(--teal-soft)' }}>
            <span className="score-chip" style={{ minWidth: 96 }}>{LABELS[n.type] || n.type}</span>
            <span style={{ flex: 1 }}>{n.message}</span>
            <span className="muted small"><TimeAgo date={n.createdAt} /></span>
          </Link>
        ))}
      </div>
    </main>
  );
}
