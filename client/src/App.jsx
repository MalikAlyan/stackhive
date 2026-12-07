import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Questions from './pages/Questions';
import Question from './pages/Question';
import { Login, Register } from './pages/Auth';

// Less-visited pages load on demand to keep the first load small.
const Ask = lazy(() => import('./pages/Ask'));
const Tags = lazy(() => import('./pages/Tags'));
const Users = lazy(() => import('./pages/Users'));
const Profile = lazy(() => import('./pages/Profile'));
const Bookmarks = lazy(() => import('./pages/Bookmarks'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Admin = lazy(() => import('./pages/Admin'));
const Help = lazy(() => import('./pages/Help'));
const NotFound = lazy(() => import('./pages/NotFound'));

export default function App() {
  return (
    <Suspense fallback={<main className="main wide"><div className="skeleton" style={{ height: 200 }} /></main>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Questions home />} />
          <Route path="questions" element={<Questions />} />
          <Route path="questions/tagged/:tag" element={<Questions />} />
          <Route path="questions/:id" element={<Question />} />
          <Route path="questions/:id/edit" element={<Ask />} />
          <Route path="ask" element={<Ask />} />
          <Route path="tags" element={<Tags />} />
          <Route path="users" element={<Users />} />
          <Route path="users/:username" element={<Profile />} />
          <Route path="bookmarks" element={<Bookmarks />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="admin" element={<Admin />} />
          <Route path="help" element={<Help />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
