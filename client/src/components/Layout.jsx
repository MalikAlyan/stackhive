import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, Icon, LogoMark, TimeAgo, compact } from '../ui';

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme
    || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('sh_theme', theme); } catch { /* ignore */ }
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

function useClickAway(ref, onAway) {
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onAway(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onAway]);
}

function Notifications() {
  const { unread, setUnread } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const qc = useQueryClient();
  const navigate = useNavigate();
  useClickAway(ref, () => setOpen(false));
  const { data } = useQuery({ queryKey: ['notifications'], queryFn: () => api('/notifications'), enabled: open });

  async function readAll() {
    await api('/notifications/read-all', { method: 'POST' });
    setUnread(0);
    qc.invalidateQueries({ queryKey: ['notifications'] });
  }
  async function openItem(n) {
    setOpen(false);
    if (!n.isRead) {
      api(`/notifications/${n.id}/read`, { method: 'POST' }).then(() => qc.invalidateQueries({ queryKey: ['notifications'] }));
      setUnread((u) => Math.max(0, u - 1));
    }
    navigate(n.link || '/');
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="iconbtn" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="bell" />
        {unread > 0 && <span className="dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="dropdown">
          <div className="dropdown-head">
            <span>Notifications</span>
            {unread > 0 && <button className="linkbtn" onClick={readAll}>Mark all as read</button>}
          </div>
          <div className="dropdown-list">
            {!data && <p className="item muted">Loading…</p>}
            {data && !data.notifications.length && <p className="item muted">You're all caught up.</p>}
            {data?.notifications.slice(0, 12).map((n) => (
              <button key={n.id} className={`item ${n.isRead ? '' : 'unread'}`} onClick={() => openItem(n)}>
                {n.message}
                <small><TimeAgo date={n.createdAt} /></small>
              </button>
            ))}
          </div>
          <Link className="item" style={{ textAlign: 'center', fontWeight: 600 }} to="/notifications" onClick={() => setOpen(false)}>See all notifications</Link>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  useClickAway(ref, () => setOpen(false));
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="userbtn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Account menu">
        <Avatar user={user} size={30} />
        <span className="rep">{compact(user.reputation)}</span>
      </button>
      {open && (
        <div className="dropdown" style={{ width: 230 }}>
          <div className="dropdown-head" style={{ display: 'block' }}>
            {user.displayName}
            <div className="muted small">@{user.username} · {user.reputation} reputation</div>
          </div>
          <Link className="item" to={`/users/${user.username}`} onClick={() => setOpen(false)}>Your profile</Link>
          <Link className="item" to="/bookmarks" onClick={() => setOpen(false)}>Bookmarks</Link>
          <Link className="item" to="/help" onClick={() => setOpen(false)}>Reputation and badges</Link>
          <button className="item" onClick={() => { logout(); setOpen(false); navigate('/'); }}>Log out</button>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, isStaff, ready } = useAuth();
  const [theme, toggleTheme] = useTheme();
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') || '');
  const [navOpen, setNavOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const searchRef = useRef(null);

  useEffect(() => { setNavOpen(false); window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => { setSearch(params.get('q') || ''); }, [params]);

  // Press "/" anywhere to jump to search.
  useEffect(() => {
    const h = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  function onSearch(e) {
    e.preventDefault();
    navigate(search.trim() ? `/questions?q=${encodeURIComponent(search.trim())}` : '/questions');
    searchRef.current?.blur();
  }

  const nav = [
    ['/', 'home', 'Home', true],
    ['/questions', 'help', 'Questions'],
    ['/tags', 'tag', 'Tags'],
    ['/users', 'users', 'Users'],
  ];

  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <button className="iconbtn menu-toggle" aria-label="Open menu" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)}><Icon name="menu" /></button>
          <Link to="/" className="logo"><LogoMark /><span>Stack<b>Hive</b></span></Link>
          <form className="search" onSubmit={onSearch} role="search">
            <Icon name="search" />
            <input ref={searchRef} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search questions, [tags], is:unanswered…" aria-label="Search questions" />
            <kbd>/</kbd>
          </form>
          <div className="top-actions">
            <button className="iconbtn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            {ready && user && <Notifications />}
            {ready && user && <UserMenu />}
            {ready && !user && (
              <>
                <Link className="btn ghost sm" to="/login">Log in</Link>
                <Link className="btn primary sm" to="/register">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <div className="shell">
        <nav className={`leftnav ${navOpen ? 'open' : ''}`} aria-label="Main">
          {nav.map(([to, icon, label, end]) => (
            <NavLink key={to} to={to} end={end}><Icon name={icon} />{label}</NavLink>
          ))}
          {user && (
            <>
              <div className="sep" />
              <NavLink to="/bookmarks"><Icon name="bookmark" />Bookmarks</NavLink>
              <NavLink to={`/users/${user.username}`}><Icon name="user" />Profile</NavLink>
            </>
          )}
          {isStaff && <NavLink to="/admin"><Icon name="chart" />Moderation</NavLink>}
          <div className="sep" />
          <NavLink to="/help"><Icon name="help" />How it works</NavLink>
          <p className="foot">StackHive, a portfolio project by Alyan Riaz. React, Express and PostgreSQL.</p>
        </nav>
        <Outlet />
      </div>
    </>
  );
}
