import { useEffect } from 'react';
import { Link } from 'react-router-dom';

// ---------- icons (inline so there are no extra requests) ----------
const paths = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  home: <><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /></>,
  tag: <><path d="M3 12V4h8l9 9-8 8z" /><circle cx="7.5" cy="8.5" r="1.5" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.4 3.6 5.2" /></>,
  bookmark: <path d="M6 3h12v18l-6-4.5L6 21z" />,
  bell: <><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" /><path d="M10 20a2.2 2.2 0 0 0 4 0" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5" />,
  up: <path d="m6 15 6-6 6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17.5v.01" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  plus: <path d="M12 5v14M5 12h14" />,
  logout: <><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4M6 12h10" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4.5 4.2-6.5 8-6.5s7 2 8 6.5" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12" /><circle cx="12" cy="12" r="3" /></>,
};

export function Icon({ name, ...props }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {paths[name]}
    </svg>
  );
}

export function LogoMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 3 57 17.5v29L32 61 7 46.5v-29z" fill="var(--teal)" />
      <path d="M32 17 45 24.5v15L32 47 19 39.5v-15z" fill="var(--honey)" />
    </svg>
  );
}

export function Honeycomb({ className }) {
  const hexes = [];
  const r = 26;
  const w = Math.sqrt(3) * r;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const x = col * w + (row % 2 ? w / 2 : 0) + 20;
      const y = row * r * 1.5 + 20;
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 180) * (60 * i - 30);
        return `${(x + (r - 3) * Math.cos(a)).toFixed(1)},${(y + (r - 3) * Math.sin(a)).toFixed(1)}`;
      }).join(' ');
      const fill = (row * 5 + col) % 7 === 0 ? 'var(--honey)' : (row + col) % 3 === 0 ? 'var(--teal)' : 'none';
      hexes.push(<polygon key={`${row}-${col}`} points={pts} fill={fill} stroke="var(--teal)" strokeOpacity="0.55" strokeWidth="2" opacity={fill === 'none' ? 0.7 : 0.9} />);
    }
  }
  return <svg className={className} viewBox="0 0 260 210" aria-hidden="true">{hexes}</svg>;
}

// ---------- small components ----------
export function Avatar({ user, size = 32 }) {
  const name = user?.displayName || user?.username || '?';
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('');
  return (
    <span className="avatar" style={{ width: size, height: size, background: user?.avatarColor || 'var(--teal)', fontSize: size * 0.4 }} aria-hidden="true">
      {initials}
    </span>
  );
}

export function TagChip({ name }) {
  return <Link className="tag" to={`/questions/tagged/${encodeURIComponent(name)}`}>{name}</Link>;
}

const UNITS = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
export function timeAgo(date) {
  const secs = (new Date(date).getTime() - Date.now()) / 1000;
  for (const [unit, s] of UNITS) {
    if (Math.abs(secs) >= s) return rtf.format(Math.round(secs / s), unit);
  }
  return 'just now';
}
export function TimeAgo({ date, prefix = '' }) {
  const d = new Date(date);
  return <time dateTime={d.toISOString()} title={d.toLocaleString()}>{prefix}{timeAgo(date)}</time>;
}

export function compact(n) {
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export function UserLink({ user }) {
  return <Link to={`/users/${user.username}`}>{user.displayName}</Link>;
}

export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  const nums = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return (
    <nav className="pager" aria-label="Pages">
      <button onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">‹</button>
      {nums.map((n, i) => n === '…'
        ? <span key={`gap${i}`}>…</span>
        : <button key={n} className={n === page ? 'on' : ''} onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>)}
      <button onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page">›</button>
    </nav>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <Honeycomb />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ListSkeleton({ rows = 5 }) {
  return (
    <div className="qlist" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div className="qitem" key={i}>
          <div className="skeleton" style={{ height: 48 }} />
          <div style={{ display: 'grid', gap: 8 }}>
            <div className="skeleton" style={{ height: 18, width: '70%' }} />
            <div className="skeleton" style={{ height: 14 }} />
            <div className="skeleton" style={{ height: 14, width: '40%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorBox({ error, retry }) {
  return (
    <div className="notice error" role="alert">
      {error?.message || 'Something went wrong.'}{' '}
      {retry && <button className="linkbtn" onClick={retry}>Try again</button>}
    </div>
  );
}

export function Modal({ title, children, onClose }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · StackHive` : 'StackHive · Developer Q&A';
  }, [title]);
}
