import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { IconAlert, IconArrowRight, IconLock, IconShield, IconUser, IconUsers } from '../components/Icons';
import { useAuth } from '../contexts/AuthContext';
import type { UserAccount, UserRole } from '../types';

function defaultRouteForRole(role: UserRole) {
  if (role === 'admin') return '/admin';
  if (role === 'staff') return '/staff';
  return '/student';
}

export default function LoginPage() {
  const { user, demoAccounts, loginWithEmail, loginAsDemo } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextUrl = params.get('next');
  const preferredRole = params.get('role') as UserRole | null;

  const [email, setEmail] = useState('aarav.sharma@campus.edu');
  const [password, setPassword] = useState('demo123');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const allowedNext = (url: string | null, role: UserRole) => {
    if (!url) return null;
    if (role === 'student' && (url.startsWith('/student') || url.startsWith('/assistant') || url.startsWith('/requests') || url.startsWith('/map') || url.startsWith('/profile'))) return url;
    if (role === 'staff' && (url.startsWith('/staff') || url.startsWith('/servicenow') || url.startsWith('/map') || url.startsWith('/profile'))) return url;
    if (role === 'admin' && (url.startsWith('/admin') || url.startsWith('/staff') || url.startsWith('/servicenow') || url.startsWith('/map') || url.startsWith('/profile'))) return url;
    return null;
  };

  useEffect(() => {
    if (user) {
      navigate(allowedNext(nextUrl, user.role) || defaultRouteForRole(user.role), { replace: true });
    }
  }, [user, navigate, nextUrl]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy('form');
    try {
      const signedIn = await loginWithEmail(email, password);
      navigate(allowedNext(nextUrl, signedIn.role) || defaultRouteForRole(signedIn.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(null);
    }
  };

  const handleDemoClick = async (acc: UserAccount) => {
    setError(null);
    setBusy(acc.id);
    try {
      const signedIn = await loginAsDemo(acc.id);
      navigate(allowedNext(nextUrl, signedIn.role) || defaultRouteForRole(signedIn.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setBusy(null);
    }
  };

  const students = demoAccounts.filter((a) => a.role === 'student');
  const staff = demoAccounts.filter((a) => a.role === 'staff');
  const admins = demoAccounts.filter((a) => a.role === 'admin');

  return (
    <div className="login-page">
      <div className="login-wrap">
        <div className="login-head">
          <Link to="/" className="brand brand-link">
            <span className="logo">C</span>
            <div>
              <span className="brand-name">CampusAssist</span>
              <span className="brand-sub">Role-Based Support Portal</span>
            </div>
          </Link>
          <Link className="secondary sm" to="/">Back to Overview</Link>
        </div>

        <div className="demo-auth-banner" role="note">
          <IconAlert />
          <div>
            <strong>Demo Authentication Mode</strong>
            <p>
              Pre-configured demo accounts issue signed backend session tokens and enforce full server-side RBAC. Replace with University SSO / ServiceNow <code>sys_user</code> in production. Default password for manual login: <code>demo123</code>.
            </p>
          </div>
        </div>

        <div className="login-grid">
          <section className="panel login-form-card">
            <span className="eyebrow">Credential Sign In</span>
            <h1>Sign in to your portal</h1>
            <p className="lead">Enter a demo account email and password, or select a quick-login role card.</p>

            {error && <div className="alert-err" role="alert">{error}</div>}

            <form className="form-stack" onSubmit={(e) => void handleSubmit(e)}>
              <label className="field">
                <span>University Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@campus.edu"
                  required
                />
              </label>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="demo123"
                  required
                />
              </label>
              <button className="primary full" type="submit" disabled={busy !== null}>
                <IconLock /> {busy === 'form' ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </section>

          <section className="demo-accounts-panel">
            <div className={`demo-group${preferredRole === 'student' ? ' highlight' : ''}`}>
              <div className="demo-group-head"><IconUser /> <h3>Student Accounts</h3></div>
              <div className="demo-cards">
                {students.map((acc) => (
                  <button key={acc.id} type="button" className="demo-card" disabled={busy !== null} onClick={() => void handleDemoClick(acc)}>
                    <span className="avatar-sm">{acc.avatarInitials}</span>
                    <div className="demo-card-info">
                      <b>{acc.name}</b>
                      <small>{acc.rollNo} · {acc.program}</small>
                    </div>
                    <IconArrowRight />
                  </button>
                ))}
              </div>
            </div>

            <div className={`demo-group${preferredRole === 'admin' ? ' highlight' : ''}`}>
              <div className="demo-group-head"><IconShield /> <h3>College Administration</h3></div>
              <div className="demo-cards">
                {admins.map((acc) => (
                  <button key={acc.id} type="button" className="demo-card" disabled={busy !== null} onClick={() => void handleDemoClick(acc)}>
                    <span className="avatar-sm admin">{acc.avatarInitials}</span>
                    <div className="demo-card-info">
                      <b>{acc.name}</b>
                      <small>{acc.title}</small>
                    </div>
                    <IconArrowRight />
                  </button>
                ))}
              </div>
            </div>

            <div className={`demo-group${preferredRole === 'staff' ? ' highlight' : ''}`}>
              <div className="demo-group-head"><IconUsers /> <h3>Department Staff Desks</h3></div>
              <div className="demo-cards staff-grid">
                {staff.map((acc) => (
                  <button key={acc.id} type="button" className="demo-card" disabled={busy !== null} onClick={() => void handleDemoClick(acc)}>
                    <span className="avatar-sm staff">{acc.avatarInitials}</span>
                    <div className="demo-card-info">
                      <b>{acc.name}</b>
                      <small>{acc.assignmentGroup} · {acc.title}</small>
                    </div>
                    <IconArrowRight />
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
