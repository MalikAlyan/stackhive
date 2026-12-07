import { Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../auth';
import QuestionItem from '../components/QuestionItem';
import { Empty, ErrorBox, ListSkeleton, useTitle } from '../ui';

export default function Bookmarks() {
  const { user, ready } = useAuth();
  useTitle('Bookmarks');
  const { data, error, isLoading } = useQuery({ queryKey: ['bookmarks'], queryFn: () => api('/bookmarks'), enabled: !!user });
  if (ready && !user) return <Navigate to="/login" replace state={{ from: '/bookmarks' }} />;
  return (
    <main className="main wide" id="main">
      <div className="page-head"><div><h1>Bookmarks</h1><p>Questions you saved to come back to.</p></div></div>
      {isLoading && <ListSkeleton rows={3} />}
      {error && <ErrorBox error={error} />}
      {data && !data.questions.length && (
        <Empty title="No bookmarks yet" action={<Link className="btn primary" to="/questions">Browse questions</Link>}>
          Use the bookmark button under the vote count on any question to save it here.
        </Empty>
      )}
      <div className="qlist">{data?.questions.map((q) => <QuestionItem key={q.id} q={q} />)}</div>
    </main>
  );
}
