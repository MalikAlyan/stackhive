import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { api } from '../api';
import { Empty, ErrorBox, TagChip, useTitle } from '../ui';

export default function Tags() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('popular');
  useTitle('Tags');
  const { data, error, isLoading } = useQuery({
    queryKey: ['tags', sort, search],
    queryFn: () => api('/tags', { params: { search, sort } }),
    placeholderData: keepPreviousData,
  });
  return (
    <main className="main wide" id="main">
      <div className="page-head">
        <div>
          <h1>Tags</h1>
          <p>Tags group questions by topic. Following the right tag is the quickest way to find questions you can answer.</p>
        </div>
      </div>
      <div className="toolbar">
        <input className="input" type="search" placeholder="Filter by tag name" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Filter tags" />
        <div className="seg" role="group" aria-label="Sort tags">
          <button className={sort === 'popular' ? 'on' : ''} onClick={() => setSort('popular')}>Popular</button>
          <button className={sort === 'name' ? 'on' : ''} onClick={() => setSort('name')}>Name</button>
        </div>
      </div>
      {error && <ErrorBox error={error} />}
      {isLoading && <div className="skeleton" style={{ height: 200 }} />}
      {data && !data.tags.length && <Empty title="No tags match that filter" />}
      <div className="grid-cards">
        {data?.tags.map((t) => (
          <div className="tagcard" key={t.name}>
            <div><TagChip name={t.name} /></div>
            <p>{t.description || 'No description yet.'}</p>
            <small>{t.questionCount} {t.questionCount === 1 ? 'question' : 'questions'}</small>
          </div>
        ))}
      </div>
    </main>
  );
}
