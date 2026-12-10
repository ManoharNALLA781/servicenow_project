import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AppShell from './components/AppShell';
import IntroSplash from './components/IntroSplash';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { CampusProvider } from './contexts/CampusContext';
import { NotificationProvider } from './contexts/NotificationContext';
import AdminDashboard from './pages/AdminDashboard';
import AssistantPage from './pages/AssistantPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import MapPage from './pages/MapPage';
import ProfilePage from './pages/ProfilePage';
import RequestsPage from './pages/RequestsPage';
import ServiceNowPage from './pages/ServiceNowPage';
import StaffDashboard from './pages/StaffDashboard';
import StudentDashboard from './pages/StudentDashboard';
import { hasBackendRuntime } from './services/api';
import type { UserRole } from './types';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (!hasBackendRuntime()) return <>{children}</>;
  if (loading) return <div className="page"><div className="skeleton" /></div>;
  if (!user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  return <>{children}</>;
}

function RequireRole({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (!hasBackendRuntime()) return <>{children}</>;
  if (loading) return <div className="page"><div className="skeleton" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) {
    const home = user.role === 'admin' ? '/admin' : user.role === 'staff' ? '/staff' : '/student';
    return <Navigate to={home} replace />;
  }
  return <>{children}</>;
}

function RoleRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (user.role === 'staff') return <Navigate to="/staff" replace />;
  return <Navigate to="/student" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <CampusProvider>
        <NotificationProvider>
          <IntroSplash />
          <Routes>
          <Route index element={<LandingPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route element={<AppShell />}>
            <Route path="dashboard" element={<RequireAuth><RoleRedirect /></RequireAuth>} />
            <Route path="student" element={<RequireAuth><RequireRole roles={['student']}><StudentDashboard /></RequireRole></RequireAuth>} />
            <Route path="staff" element={<RequireAuth><RequireRole roles={['staff', 'admin']}><StaffDashboard /></RequireRole></RequireAuth>} />
            <Route path="admin" element={<RequireAuth><RequireRole roles={['admin']}><AdminDashboard /></RequireRole></RequireAuth>} />
            <Route path="servicenow" element={<RequireAuth><RequireRole roles={['staff', 'admin']}><ServiceNowPage /></RequireRole></RequireAuth>} />
            <Route path="profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
            <Route path="assistant" element={<AssistantPage />} />
            <Route path="requests" element={<RequireAuth><RequestsPage /></RequireAuth>} />
            <Route path="map" element={<MapPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </NotificationProvider>
      </CampusProvider>
    </AuthProvider>
  );
}
