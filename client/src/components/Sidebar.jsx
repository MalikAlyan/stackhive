import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../auth';
import { TagChip, compact } from '../ui';

export default function Sidebar() {
  const { user } = useAuth();
  const stats = useQuery({ queryKey: ['stats'], queryFn: () => api('/stats') });
  const tags = useQuery({ queryKey: ['tags', 'popular'], queryFn: () => api('/tags') });
  const hot = useQuery({ queryKey: ['questions', { sort: 'trending', limit: 5 }], queryFn: () => api('/questions', { params: { sort: 'trending', limit: 5 } }) });

  return (
    <aside className="aside">
      {!user && (
        <div className="widget">
          <h3>Try the demo</h3>
          <div className="body demo-acc">
            <p>Log in with a demo account to ask, answer and vote:</p>
            <p><code>demo@stackhive.dev</code> / <code>Demo123!</code></p>
            <p>Moderator view: <code>admin</code> / <code>Admin123!</code></p>
            <Link className="btn primary sm" to="/login">Log in</Link>
          </div>
        </div>
      )}
      {stats.data && (
        <div className="widget">
          <h3>Community</h3>
          <div className="statgrid">
            <div><b>{compact(stats.data.questions)}</b><span>questions</span></div>
            <div><b>{compact(stats.data.answers)}</b><span>answers</span></div>
            <div><b>{compact(stats.data.users)}</b><span>members</span></div>
            <div><b>{stats.data.answeredPercent}%</b><span>answered</span></div>
          </div>
        </div>
      )}
      {hot.data && (
        <div className="widget">
          <h3>Trending this week</h3>
          <div className="body">
            {hot.data.questions.map((q) => (
              <Link key={q.id} to={`/questions/${q.id}`} style={{ display: 'flex', gap: 10 }}>
                <span className="score-chip">{q.score}</span><span style={{ color: 'var(--ink)' }}>{q.title}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
      {tags.data && (
        <div className="widget">
          <h3>Popular tags</h3>
          <div className="body">
            <div className="tags">{tags.data.tags.slice(0, 12).map((t) => <TagChip key={t.name} name={t.name} />)}</div>
            <Link to="/tags" className="small">See all tags</Link>
          </div>
        </div>
      )}
    </aside>
  );
}
