import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { IconAlert, IconRefresh, IconSearch } from '../components/Icons';
import RequestDetailWorkbench, { formatRelativeDue } from '../components/RequestDetailWorkbench';
import { useAuth } from '../contexts/AuthContext';
import { departments, getDepartment } from '../data/departments';
import { requestActions } from '../services/requests/repository';
import { PRIORITIES, REQUEST_STATUSES, type SupportRequest } from '../types';

type SortKey = 'newest' | 'priority' | 'sla';
const PRIO_RANK = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

export default function StaffDashboard() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [requests, setRequests] = useState<SupportRequest[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(params.get('req'));
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('priority');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const list = await requestActions.listFiltered({});
      setRequests(list);
      if (!selectedId && list.length > 0) setSelectedId(list[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dept = user?.departmentId ? getDepartment(user.departmentId) : undefined;

  const stats = useMemo(() => {
    const list = requests || [];
    return {
      total: list.length,
      newCount: list.filter((r) => !r.acknowledgedAt && r.status !== 'Resolved' && r.status !== 'Closed').length,
      pending: list.filter((r) => r.status === 'Assigned' || r.status === 'In Progress').length,
      urgentHigh: list.filter((r) => (r.triage.priority === 'Urgent' || r.triage.priority === 'High') && r.status !== 'Resolved' && r.status !== 'Closed').length,
      overdue: list.filter((r) => Boolean(r.isOverdue)).length,
      resolved: list.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length,
    };
  }, [requests]);

  const filtered = useMemo(() => {
    const list = [...(requests || [])].filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && r.triage.priority !== priorityFilter) return false;
      if (deptFilter !== 'all' && (r.assignedDepartmentId || r.triage.departmentId) !== deptFilter) return false;
      if (overdueOnly && !r.isOverdue) return false;
      if (q.trim()) {
        const needle = q.trim().toLowerCase();
        return (
          r.id.toLowerCase().includes(needle) ||
          r.studentName.toLowerCase().includes(needle) ||
          (r.studentRollNo || '').toLowerCase().includes(needle) ||
          r.message.toLowerCase().includes(needle) ||
          r.triage.category.toLowerCase().includes(needle)
        );
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'priority') {
        const d = PRIO_RANK[a.triage.priority] - PRIO_RANK[b.triage.priority];
        if (d !== 0) return d;
      }
      if (sortBy === 'sla') {
        const da = a.slaResolutionDueAt ? new Date(a.slaResolutionDueAt).getTime() : Infinity;
        const db = b.slaResolutionDueAt ? new Date(b.slaResolutionDueAt).getTime() : Infinity;
        return da - db;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return list;
  }, [requests, statusFilter, priorityFilter, deptFilter, overdueOnly, q, sortBy]);

  const selected = useMemo(
    () => (requests || []).find((r) => r.id === selectedId) || filtered[0] || null,
    [requests, selectedId, filtered],
  );

  const handleUpdated = (updated: SupportRequest) => {
    // If staff reassigned ticket away from their own department, refresh queue
    if (user?.role === 'staff' && updated.assignedDepartmentId !== user.departmentId) {
      setRequests((prev) => (prev ? prev.filter((r) => r.id !== updated.id) : prev));
      setSelectedId(null);
      return;
    }
    setRequests((prev) => (prev ? prev.map((r) => (r.id === updated.id ? updated : r)) : prev));
  };

  return (
    <div className="page wide">
      <div className="page-head">
        <div>
          <span className="eyebrow">{user?.role === 'admin' ? 'College-Wide Queue' : `${dept?.assignmentGroup ?? 'Department Desk'}`}</span>
          <h1>{user?.role === 'admin' ? 'All Support Requests' : `${dept?.name ?? 'Staff'} Workbench`}</h1>
          <p className="lead">
            {user?.role === 'admin'
              ? 'View, filter, reassign, and resolve requests across all campus departments.'
              : `Authorized queue for ${dept?.name} (${dept?.room} · ${dept?.hours}). Staff access is restricted to this department on the backend.`}
          </p>
        </div>
        <button className="secondary" onClick={() => void load()} disabled={loading}>
          <IconRefresh /> {loading ? 'Refreshing…' : 'Refresh & Check SLA'}
        </button>
      </div>

      <div className="kpi-grid six">
        <div className="kpi-card"><span>Assigned</span><strong>{stats.total}</strong></div>
        <div className="kpi-card"><span>Unacknowledged</span><strong>{stats.newCount}</strong></div>
        <div className="kpi-card"><span>Active</span><strong>{stats.pending}</strong></div>
        <div className="kpi-card warn"><span>High / Urgent</span><strong>{stats.urgentHigh}</strong></div>
        <div className="kpi-card bad"><span>Overdue SLA</span><strong>{stats.overdue}</strong></div>
        <div className="kpi-card ok"><span>Resolved</span><strong>{stats.resolved}</strong></div>
      </div>

      <div className="filter-bar">
        <div className="search-input">
          <IconSearch />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ID, student, roll no, or issue…" aria-label="Search department queue" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter status">
          <option value="all">All statuses</option>
          {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter priority">
          <option value="all">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        {user?.role === 'admin' && (
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} aria-label="Filter department">
            <option value="all">All departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortKey)} aria-label="Sort requests">
          <option value="priority">Sort: Priority</option>
          <option value="sla">Sort: SLA Due Soonest</option>
          <option value="newest">Sort: Newest</option>
        </select>
        <label className="check-pill">
          <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
          <span>Overdue only</span>
        </label>
      </div>

      <div className="staff-split">
        <div className="queue-col">
          {requests === null && <div className="skeleton" />}
          {requests !== null && filtered.length === 0 && (
            <div className="empty">No requests match your current filters.</div>
          )}
          {filtered.map((r) => {
            const isResolved = r.status === 'Resolved' || r.status === 'Closed';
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
                    {r.isOverdue && <span className="badge p-urgent"><IconAlert /> Overdue</span>}
                    <PriorityBadge priority={r.triage.priority} />
                    <StatusBadge status={r.status} />
                  </div>
                </div>
                <b>{r.triage.category}</b>
                <p>{r.message}</p>
                <small>
                  {r.studentName} ({r.studentRollNo || 'Student'}) · {formatRelativeDue(r.slaResolutionDueAt, isResolved)}
                </small>
              </button>
            );
          })}
        </div>

        <div className="detail-col">
          {selected ? (
            <RequestDetailWorkbench request={selected} onUpdated={handleUpdated} />
          ) : (
            <div className="empty">Select a request from the queue to inspect details and take action.</div>
          )}
        </div>
      </div>
    </div>
  );
}
