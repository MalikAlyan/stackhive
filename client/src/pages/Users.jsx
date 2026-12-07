import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { api } from '../api';
import { Avatar, Empty, ErrorBox, Pager, compact, useTitle } from '../ui';

export default function Users() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('reputation');
  const [page, setPage] = useState(1);
  useTitle('Users');
  const { data, error, isLoading } = useQuery({
    queryKey: ['users', sort, search, page],
    queryFn: () => api('/users', { params: { search, sort, page } }),
    placeholderData: keepPreviousData,
  });
  return (
    <main className="main wide" id="main">
      <div className="page-head">
        <div><h1>Users</h1><p>The people who keep the hive buzzing. Ranked by reputation earned from helpful posts.</p></div>
      </div>
      <div className="toolbar">
        <input className="input" type="search" placeholder="Search by name or username" value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search users" />
        <div className="seg" role="group" aria-label="Sort users">
          {[['reputation', 'Reputation'], ['newest', 'New users'], ['name', 'Name']].map(([k, l]) => (
            <button key={k} className={sort === k ? 'on' : ''} onClick={() => { setSort(k); setPage(1); }}>{l}</button>
          ))}
        </div>
      </div>
      {error && <ErrorBox error={error} />}
      {isLoading && <div className="skeleton" style={{ height: 200 }} />}
      {data && !data.users.length && <Empty title="No users match that search" />}
      <div className="grid-cards">
        {data?.users.map((u, i) => (
          <div className="usercard" key={u.id}>
            <Avatar user={u} size={48} />
            <Link to={`/users/${u.username}`}>{u.displayName}</Link>
            <span><span className="rep">{compact(u.reputation)}</span> <span className="muted small">reputation</span>
              {sort === 'reputation' && !search && <span className="rank"> · #{(page - 1) * 24 + i + 1}</span>}</span>
            <small>{u.questions} questions · {u.answers} answers{u.location ? ` · ${u.location}` : ''}</small>
          </div>
        ))}
      </div>
      {data && <Pager page={data.page} pages={data.pages} onPage={setPage} />}
    </main>
  );
}
