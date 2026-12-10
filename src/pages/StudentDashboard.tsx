import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { IconArrowRight, IconBell, IconChat, IconMap, IconSearch } from '../components/Icons';
import RequestDetailWorkbench from '../components/RequestDetailWorkbench';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { getDepartment } from '../data/departments';
import { requestRepository } from '../services/requests/repository';
import { PRIORITIES, REQUEST_STATUSES, type SupportRequest } from '../types';

export default function StudentDashboard() {
  const { user } = useAuth();
  const { notifications, unreadCount, markRead } = useNotifications();
  const [params] = useSearchParams();
  const [requests, setRequests] = useState<SupportRequest[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(params.get('req'));
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  useEffect(() => {
    requestRepository.list().then((list) => {
      setRequests(list);
      if (!selectedId && list.length > 0) setSelectedId(list[0].id);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const stats = useMemo(() => {
    const list = requests || [];
    return {
      total: list.length,
      pending: list.filter((r) => r.status === 'New' || r.status === 'Assigned').length,
      inProgress: list.filter((r) => r.status === 'In Progress' || r.status === 'Escalated').length,
      resolved: list.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length,
    };
  }, [requests]);

  const filtered = useMemo(() => {
    const list = requests || [];
    return list.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && r.triage.priority !== priorityFilter) return false;
      if (q.trim()) {
        const needle = q.trim().toLowerCase();
        const dept = getDepartment(r.assignedDepartmentId || r.triage.departmentId)?.name.toLowerCase() ?? '';
        return r.id.toLowerCase().includes(needle) || r.message.toLowerCase().includes(needle) || r.triage.category.toLowerCase().includes(needle) || dept.includes(needle);
      }
      return true;
    });
  }, [requests, statusFilter, priorityFilter, q]);

  const selected = useMemo(
    () => (requests || []).find((r) => r.id === selectedId) || filtered[0] || null,
    [requests, selectedId, filtered],
  );

  const recentActivity = useMemo(() => {
    const events: Array<{ reqId: string; at: string; note: string; status: string }> = [];
    for (const r of requests || []) {
      for (const ev of r.timeline) {
        events.push({ reqId: r.id, at: ev.at, note: ev.note, status: ev.status });
      }
    }
    return events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 6);
  }, [requests]);

  const handleUpdated = (updated: SupportRequest) => {
    setRequests((prev) => (prev ? prev.map((r) => (r.id === updated.id ? updated : r)) : prev));
  };

  return (
    <div className="page wide">
      <section className="welcome-banner">
        <div>
          <span className="eyebrow">Student Support Portal</span>
          <h1>Welcome back, {user?.name ?? 'Student'}</h1>
          <p className="lead">
            {user?.rollNo} · {user?.program} · {user?.semester}. Submit new issues via AI triage, track live progress, and navigate to campus offices.
          </p>
        </div>
        <div className="welcome-actions">
          <Link className="primary" to="/assistant"><IconChat /> Ask AI Assistant</Link>
          <Link className="secondary" to="/map"><IconMap /> Campus Map</Link>
        </div>
      </section>

      <div className="kpi-grid four">
        <div className="kpi-card"><span>Total Requests</span><strong>{stats.total}</strong><small>Your submitted issues</small></div>
        <div className="kpi-card"><span>Pending</span><strong>{stats.pending}</strong><small>Awaiting staff pickup</small></div>
        <div className="kpi-card"><span>In Progress</span><strong>{stats.inProgress}</strong><small>Active or escalated</small></div>
        <div className="kpi-card ok"><span>Resolved</span><strong>{stats.resolved}</strong><small>Completed requests</small></div>
      </div>

      <div className="dash-split">
        <div className="dash-main">
          <div className="panel">
            <div className="panel-head">
              <h2>Request History</h2>
              <Link className="text-btn" to="/requests">Full list <IconArrowRight /></Link>
            </div>

            <div className="filter-bar">
              <div className="search-input">
                <IconSearch />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search requests…" aria-label="Search my requests" />
              </div>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter status">
                <option value="all">All statuses</option>
                {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter priority">
                <option value="all">All priorities</option>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>

            {requests === null && <div className="skeleton" />}
            {requests !== null && filtered.length === 0 && (
              <div className="empty">No matching requests. <Link to="/assistant">Report a new issue →</Link></div>
            )}

            <div className="ticket-list">
              {filtered.map((r) => {
                const dept = getDepartment(r.assignedDepartmentId || r.triage.departmentId);
                return (
                  <button
                    key={r.id}
                    type="button"
                    className={`ticket-row${selected?.id === r.id ? ' active' : ''}`}
                    onClick={() => setSelectedId(r.id)}
                  >
                    <div className="ticket-row-top">
                      <span className="mono">{r.id}</span>
                      <div className="row-badges">
                        {r.isOverdue && <span className="badge p-urgent">Overdue</span>}
                        <PriorityBadge priority={r.triage.priority} />
                        <StatusBadge status={r.status} />
                      </div>
                    </div>
                    <b>{r.triage.category}</b>
                    <p>{r.message}</p>
                    <small>{dept?.name} · Updated {new Date(r.updatedAt).toLocaleString()}</small>
                  </button>
                );
              })}
            </div>
          </div>

          {selected && <RequestDetailWorkbench request={selected} onUpdated={handleUpdated} />}
        </div>

        <aside className="dash-side">
          <div className="panel">
            <div className="panel-head">
              <h3><IconBell /> Notifications</h3>
              {unreadCount > 0 && <span className="badge p-urgent">{unreadCount} unread</span>}
            </div>
            {notifications.length === 0 ? (
              <p className="muted">No notifications yet.</p>
            ) : (
              <div className="mini-notif-list">
                {notifications.slice(0, 5).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    className={`mini-notif${n.read ? '' : ' unread'}`}
                    onClick={() => {
                      void markRead(n.id);
                      if (n.requestId) setSelectedId(n.requestId);
                    }}
                  >
                    <b>{n.title}</b>
                    <p>{n.message}</p>
                    <time>{new Date(n.createdAt).toLocaleTimeString()}</time>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="panel">
            <h3>Recent Activity</h3>
            <ol className="activity-feed">
              {recentActivity.map((ev, i) => (
                <li key={i}>
                  <span className="mono">{ev.reqId}</span>
                  <b>{ev.status}</b>
                  <p>{ev.note}</p>
                  <time>{new Date(ev.at).toLocaleString()}</time>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
