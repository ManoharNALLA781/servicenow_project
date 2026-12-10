import { useNavigate } from 'react-router-dom';
import { IconCheck, IconLock, IconLogOut, IconShield } from '../components/Icons';
import { useAuth } from '../contexts/AuthContext';
import { getDepartment } from '../data/departments';

export default function ProfilePage() {
  const { user, logout, authMode } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;
  const dept = user.departmentId ? getDepartment(user.departmentId) : undefined;

  const permissions = user.role === 'admin'
    ? [
        'View and manage requests across all university departments',
        'Access live executive analytics, workload, and SLA compliance metrics',
        'Configure SLA response/resolution targets and trigger escalations',
        'Inspect ServiceNow payloads and execute remote sync (when connected)',
      ]
    : user.role === 'staff'
      ? [
          `View and manage requests assigned to ${dept?.name ?? user.assignmentGroup}`,
          'Acknowledge tickets, change status, add private internal notes, and resolve',
          'Reassign misrouted requests to another department desk',
          'Restricted from viewing other departments’ queues or admin analytics',
        ]
      : [
          'Submit natural-language issues via AI Assistant',
          'Track personal requests, timelines, and simulated in-app notifications',
          'Submit satisfaction feedback after request resolution',
          'Restricted from viewing other students’ requests or staff internal notes',
        ];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>User Profile &amp; Permissions</h1>
          <p className="lead">Signed-in demo identity and backend-enforced role authorization summary.</p>
        </div>
        <span className="badge s-assigned">{authMode}</span>
      </div>

      <section className="panel profile-card">
        <div className="profile-top">
          <div className="avatar-lg">{user.avatarInitials}</div>
          <div>
            <h2>{user.name}</h2>
            <p className="muted">{user.email} · {user.title}</p>
            <div className="chips">
              <span className="badge p-medium">Role: {user.role.toUpperCase()}</span>
              {user.rollNo && <span className="chip">Roll No: {user.rollNo}</span>}
              {user.assignmentGroup && <span className="chip">Group: {user.assignmentGroup}</span>}
              {dept && <span className="chip">Location: {dept.room}</span>}
            </div>
          </div>
        </div>

        <div className="profile-perms">
          <h3><IconShield /> Backend Authorization Scope</h3>
          <ul>
            {permissions.map((p) => (
              <li key={p}><IconCheck /> <span>{p}</span></li>
            ))}
          </ul>
        </div>

        <div className="actions">
          <button
            className="secondary"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          >
            <IconLogOut /> Switch Account / Sign Out
          </button>
          <span className="muted small-note"><IconLock /> Enforced on Express API via signed Bearer token</span>
        </div>
      </section>
    </div>
  );
}
