import { Link } from 'react-router-dom';
import { Empty, useTitle } from '../ui';

export default function NotFound() {
  useTitle('Page not found');
  return (
    <main className="main wide">
      <Empty title="This page flew away" action={<Link className="btn primary" to="/">Go to the home page</Link>}>
        The link may be broken, or the page may have been removed.
      </Empty>
    </main>
  );
}
