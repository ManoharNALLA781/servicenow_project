import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { IconSearch } from '../components/Icons';
import RequestDetailWorkbench from '../components/RequestDetailWorkbench';
import { getDepartment } from '../data/departments';
import { requestRepository } from '../services/requests/repository';
import { PRIORITIES, REQUEST_STATUSES, type SupportRequest } from '../types';

export default function RequestsPage() {
  const [params] = useSearchParams();
  const initialReqId = params.get('req');
  const [rows, setRows] = useState<SupportRequest[] | null>(null);
  const [open, setOpen] = useState<string | null>(initialReqId);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  useEffect(() => {
    requestRepository.list().then((list) => {
      setRows(list);
      if (initialReqId && list.some((r) => r.id === initialReqId)) setOpen(initialReqId);
    });
  }, [initialReqId]);

  const filtered = useMemo(() => {
    if (!rows) return null;
    return rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && r.triage.priority !== priorityFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const dept = getDepartment(r.assignedDepartmentId || r.triage.departmentId)?.name.toLowerCase() ?? '';
        return r.id.toLowerCase().includes(q) || r.message.toLowerCase().includes(q) || r.triage.category.toLowerCase().includes(q) || dept.includes(q);
      }
      return true;
    });
  }, [rows, statusFilter, priorityFilter, query]);

  const handleUpdated = (updated: SupportRequest) => {
    setRows((prev) => (prev ? prev.map((r) => (r.id === updated.id ? updated : r)) : prev));
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>My requests</h1>
          <p className="lead">Track every request you have submitted, inspect status timelines, and submit feedback after resolution.</p>
        </div>
        <Link className="primary sm" to="/assistant">+ New AI Request</Link>
      </div>

      <div className="filter-bar">
        <div className="search-input">
          <IconSearch />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by ID, category, department, or text…" aria-label="Search requests" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter by priority">
          <option value="all">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>

      {filtered === null && <div className="skeleton" />}
      {filtered?.length === 0 && (
        <div className="empty">No matching requests found. <Link to="/assistant">Start with the assistant →</Link></div>
      )}
      <div className="req-list">
        {filtered?.map((r) => {
          const d = getDepartment(r.assignedDepartmentId || r.triage.departmentId);
          const isOpen = open === r.id;
          return (
            <article key={r.id} className="req">
              <button className="req-head" onClick={() => setOpen(isOpen ? null : r.id)} aria-expanded={isOpen}>
                <strong className="mono">{r.id}</strong>
                <span className="grow">{r.triage.category} · {d?.name}</span>
                {r.isOverdue && <span className="badge p-urgent">Overdue</span>}
                <PriorityBadge priority={r.triage.priority} />
                <StatusBadge status={r.status} />
              </button>
              {isOpen && (
                <div className="req-body">
                  <RequestDetailWorkbench request={r} onUpdated={handleUpdated} />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
