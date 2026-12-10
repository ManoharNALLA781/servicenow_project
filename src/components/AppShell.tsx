import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { PROTOTYPE_DATA_NOTICE } from '../data/departments';
import { currentStudent } from '../data/session';
import {
  IconChart,
  IconChat,
  IconCloud,
  IconDashboard,
  IconHome,
  IconList,
  IconLogOut,
  IconMap,
  IconMoon,
  IconSun,
  IconUser,
  IconUsers,
} from './Icons';
import NotificationBell from './NotificationBell';

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReduced = useReducedMotion();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('theme') as 'light' | 'dark') || 'light');
  const [snowMode, setSnowMode] = useState<'local-demo' | 'connected'>('local-demo');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    const meta = import.meta as unknown as { env?: { MODE?: string } };
    if (typeof fetch !== 'function' || meta.env?.MODE === 'test') return;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { mode?: 'local-demo' | 'connected' } | null) => {
        if (d?.mode) setSnowMode(d.mode);
      })
      .catch(() => {});
  }, []);

  const navItems = user?.role === 'admin'
    ? [
        { to: '/admin', label: 'Analytics', icon: <IconChart /> },
        { to: '/staff', label: 'All Requests', icon: <IconUsers /> },
        { to: '/servicenow', label: 'ServiceNow', icon: <IconCloud /> },
        { to: '/map', label: 'Campus Map', icon: <IconMap /> },
        { to: '/profile', label: 'Profile', icon: <IconUser /> },
      ]
    : user?.role === 'staff'
      ? [
          { to: '/staff', label: 'Dept Queue', icon: <IconDashboard /> },
          { to: '/servicenow', label: 'ServiceNow', icon: <IconCloud /> },
          { to: '/map', label: 'Campus Map', icon: <IconMap /> },
          { to: '/profile', label: 'Profile', icon: <IconUser /> },
        ]
      : user?.role === 'student'
        ? [
            { to: '/student', label: 'Dashboard', icon: <IconDashboard /> },
            { to: '/assistant', label: 'AI Assistant', icon: <IconChat /> },
            { to: '/requests', label: 'My Requests', icon: <IconList /> },
            { to: '/map', label: 'Campus Map', icon: <IconMap /> },
            { to: '/profile', label: 'Profile', icon: <IconUser /> },
          ]
        : [
            { to: '/assistant', label: 'Assistant', icon: <IconChat /> },
            { to: '/requests', label: 'My Requests', icon: <IconList /> },
            { to: '/map', label: 'Campus Map', icon: <IconMap /> },
            { to: '/login', label: 'Sign In', icon: <IconUser /> },
          ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link to="/" className="brand brand-link">
          <span className="logo">C</span>
          <div>
            <span className="brand-name">CampusAssist</span>
            <span className="brand-sub">AI Smart Triage</span>
          </div>
        </Link>

        {user && (
          <div className="role-pill-box">
            <span className={`role-dot r-${user.role}`} />
            <div className="role-meta">
              <b>{user.name}</b>
              <small>{user.role.toUpperCase()} · {user.assignmentGroup || user.rollNo || 'ADMIN'}</small>
            </div>
          </div>
        )}

        <nav aria-label="Primary navigation">
          {navItems.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              {n.icon}<span>{n.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <Link to="/" className="ghost ghost-link"><IconHome /><span>Overview</span></Link>
          <button className="ghost" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">
            {theme === 'dark' ? <IconSun /> : <IconMoon />}<span>{theme === 'dark' ? 'Light' : 'Dark'} mode</span>
          </button>
          {user && (
            <button className="ghost danger-ghost" onClick={() => void handleLogout()}>
              <IconLogOut /><span>Sign out</span>
            </button>
          )}
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <span className="notice">{PROTOTYPE_DATA_NOTICE}</span>
          <div className="topbar-right">
            <span className="snow-pill" title="ServiceNow Integration Mode">
              <i className={`dot-demo${snowMode === 'connected' ? ' connected' : ''}`} />
              {snowMode === 'connected' ? 'Connected to ServiceNow' : 'Local Demo Mode'}
            </span>
            <NotificationBell />
            {user ? (
              <Link to="/profile" className="user-chip">
                <span className="avatar-sm">{user.avatarInitials}</span>
                <span className="user">{user.name}</span>
              </Link>
            ) : (
              <span className="user">{currentStudent.name} · {currentStudent.rollNo}</span>
            )}
          </div>
        </header>
        <main className="content">
          <motion.div
            key={location.pathname}
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
