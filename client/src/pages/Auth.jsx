import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import { LogoMark, useTitle } from '../ui';

function Field({ id, label, error, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className={`input ${error ? 'invalid' : ''}`} aria-invalid={!!error} {...props} />
      {error && <span className="error-text">{error}</span>}
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ login: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useTitle('Log in');

  async function submit(e, override) {
    e?.preventDefault();
    const creds = override || form;
    setBusy(true);
    setError('');
    try {
      const u = await login(creds.login, creds.password);
      toast(`Welcome back, ${u.displayName.split(' ')[0]}!`);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <LogoMark size={40} />
        <div><h1>Log in to StackHive</h1><p className="muted">Ask, answer and vote with your account.</p></div>
        {error && <div className="notice error" role="alert">{error}</div>}
        <Field id="login" label="Email or username" autoComplete="username" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} />
        <Field id="password" label="Password" type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <button className="btn primary" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <div className="demo-box">
          <b>Just looking around? Use a demo account:</b>
          <div className="row">
            <button type="button" className="btn subtle sm" onClick={() => submit(null, { login: 'demo@stackhive.dev', password: 'Demo123!' })}>Log in as Demo User</button>
            <button type="button" className="btn subtle sm" onClick={() => submit(null, { login: 'admin', password: 'Admin123!' })}>Log in as Moderator</button>
          </div>
        </div>
        <p className="muted small">New here? <Link to="/register">Create an account</Link></p>
      </form>
    </main>
  );
}

export function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ displayName: '', username: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useTitle('Sign up');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  function check() {
    const e = {};
    if (form.displayName.trim().length < 2) e.displayName = 'Enter your name (at least 2 characters).';
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(form.username)) e.username = 'Use 3 to 24 letters, numbers or underscores.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email address.';
    if (form.password.length < 8 || !/[0-9]/.test(form.password) || !/[A-Za-z]/.test(form.password)) e.password = 'Use at least 8 characters with a letter and a number.';
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function submit(e) {
    e.preventDefault();
    if (!check()) return;
    setBusy(true);
    try {
      await register(form);
      toast('Account created. Welcome to the hive!');
      navigate('/');
    } catch (err) {
      setErrors({ [err.field || 'form']: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <form className="auth-card" onSubmit={submit} noValidate>
        <LogoMark size={40} />
        <div><h1>Join StackHive</h1><p className="muted">Free forever. Start with 1 reputation and grow from there.</p></div>
        {errors.form && <div className="notice error" role="alert">{errors.form}</div>}
        <Field id="displayName" label="Your name" autoComplete="name" value={form.displayName} onChange={set('displayName')} error={errors.displayName} />
        <Field id="username" label="Username" autoComplete="username" value={form.username} onChange={set('username')} error={errors.username} />
        <Field id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Field id="password" label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} />
        <button className="btn primary" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="muted small">Already have an account? <Link to="/login">Log in</Link></p>
      </form>
    </main>
  );
}
