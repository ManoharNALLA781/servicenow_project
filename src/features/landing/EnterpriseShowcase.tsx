import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from '../../components/Badges';
import { IconArrowRight, IconCheck, IconCloud, IconSearch, IconShield } from '../../components/Icons';
import { getDepartment } from '../../data/departments';
import type { Priority, RequestStatus, TriageResult } from '../../types';

interface DemoCase {
  id: string;
  student: string;
  category: string;
  departmentId: string;
  priority: Priority;
  status: RequestStatus;
  summary: string;
  updatedAt: string;
}

const BASE_CASES: DemoCase[] = [
  {
    id: 'STU-2026-1024',
    student: 'Aarav Sharma (SAMPLE-001)',
    category: 'Scholarship & Financial Aid',
    departmentId: 'scholarship',
    priority: 'High',
    status: 'Assigned',
    summary: 'Scholarship disbursement delayed past semester fee deadline.',
    updatedAt: '2 mins ago',
  },
  {
    id: 'STU-2026-1023',
    student: 'Priya Nair (SAMPLE-002)',
    category: 'Examinations & Results',
    departmentId: 'exam',
    priority: 'High',
    status: 'In Progress',
    summary: 'Hall ticket download blocked prior to morning examination.',
    updatedAt: '14 mins ago',
  },
  {
    id: 'STU-2026-1022',
    student: 'Rohan Mehta (SAMPLE-003)',
    category: 'IT & Connectivity',
    departmentId: 'it',
    priority: 'Medium',
    status: 'Resolved',
    summary: 'Hostel Block Wi-Fi access point authentication reset completed.',
    updatedAt: '1 hr ago',
  },
];

const LIFECYCLE_STAGES = [
  { key: 'New', title: 'SUBMITTED', desc: 'Student submits issue' },
  { key: 'AI', title: 'AI CLASSIFIED', desc: 'Category & urgency scored' },
  { key: 'Assigned', title: 'ASSIGNED', desc: 'Routed to assignment group' },
  { key: 'In Progress', title: 'IN PROGRESS', desc: 'Department staff investigating' },
  { key: 'Resolved', title: 'RESOLVED', desc: 'Solution confirmed & rated' },
];

const ARCH_MODULES = [
  { name: 'AI Agents / Now Assist', state: 'Adapter Ready', ready: false, desc: 'Optional ServiceNow AI Agent / external LLM hook; local fallback active.' },
  { name: 'Flow Designer', state: '3 Blueprints', ready: false, desc: 'Auto-assignment, SLA breach escalation, and urgent safety handoff flows.' },
  { name: 'Assignment Groups', state: '13 Mapped', ready: true, desc: 'Every university department maps cleanly to a sys_user_group.' },
  { name: 'Case Management', state: 'Operational', ready: true, desc: 'Backend RBAC workbench with status, notes, reassignment, and resolution.' },
  { name: 'Notification Workflows', state: 'Simulated In-App', ready: true, desc: 'Persisted event notifications for submit, ack, update, resolve, and SLA.' },
  { name: 'Reporting & Analytics', state: 'Live Metrics', ready: true, desc: 'Admin dashboard computes response/resolution averages and trends from real records.' },
];

export function CaseManagementPreview({ activeTriage, activeMessage }: { activeTriage: TriageResult; activeMessage: string }) {
  const [cases, setCases] = useState<DemoCase[]>(BASE_CASES);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [selectedId, setSelectedId] = useState<string>('STU-2026-1024');

  const liveCase: DemoCase = useMemo(() => ({
    id: 'STU-2026-LIVE',
    student: 'Current Session Preview',
    category: activeTriage.category,
    departmentId: activeTriage.departmentId,
    priority: activeTriage.priority,
    status: activeTriage.autoEscalate ? 'Escalated' : 'Assigned',
    summary: activeMessage,
    updatedAt: 'Just classified',
  }), [activeTriage, activeMessage]);

  const allCases = useMemo(() => [liveCase, ...cases], [liveCase, cases]);
  const filtered = useMemo(() => {
    return allCases.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (search.trim()) {
        const n = search.toLowerCase();
        return c.id.toLowerCase().includes(n) || c.summary.toLowerCase().includes(n) || c.category.toLowerCase().includes(n);
      }
      return true;
    });
  }, [allCases, statusFilter, search]);

  const selected = allCases.find((c) => c.id === selectedId) ?? filtered[0] ?? allCases[0];
  const dept = getDepartment(selected.departmentId);

  const advanceStatus = (id: string, next: RequestStatus) => {
    if (id === 'STU-2026-LIVE') return;
    setCases((prev) => prev.map((c) => (c.id === id ? { ...c, status: next, updatedAt: 'Updated in preview' } : c)));
  };

  return (
    <div className="apple-card" style={{ display: 'grid', gap: 16 }}>
      <div className="page-head">
        <span className="chip">Interactive Workbench Preview · Sign in as Staff for backend RBAC</span>
        <Link className="primary sm" to="/login?role=staff">Open Staff Workbench <IconArrowRight /></Link>
      </div>

      <div className="filter-bar" style={{ marginBottom: 0 }}>
        <div className="search-input">
          <IconSearch />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search case ID, category, or issue…" aria-label="Search preview cases" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | RequestStatus)} aria-label="Filter preview status">
          <option value="all">All statuses</option>
          <option value="Assigned">Assigned</option>
          <option value="In Progress">In Progress</option>
          <option value="Escalated">Escalated</option>
          <option value="Resolved">Resolved</option>
        </select>
      </div>

      <div className="staff-split">
        <div className="queue-col" style={{ maxHeight: 340 }}>
          {filtered.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`ticket-row${selected.id === c.id ? ' active' : ''}`}
              onClick={() => setSelectedId(c.id)}
            >
              <div className="ticket-row-top">
                <span className="mono">{c.id}</span>
                <div className="row-badges">
                  <PriorityBadge priority={c.priority} />
                  <StatusBadge status={c.status} />
                </div>
              </div>
              <b>{c.category}</b>
              <p>{c.summary}</p>
              <small>{getDepartment(c.departmentId)?.name} · {c.updatedAt}</small>
            </button>
          ))}
        </div>

        <div className="workbench-card">
          <div className="wb-head">
            <div>
              <div className="wb-id-row">
                <strong className="mono">{selected.id}</strong>
                <PriorityBadge priority={selected.priority} />
                <StatusBadge status={selected.status} />
              </div>
              <h3>{selected.category}</h3>
              <p className="muted">{selected.student}</p>
            </div>
            {selected.id !== 'STU-2026-LIVE' && (
              <div className="wb-head-actions">
                <button type="button" className="secondary sm" onClick={() => advanceStatus(selected.id, 'In Progress')}>In Progress</button>
                <button type="button" className="primary sm" onClick={() => advanceStatus(selected.id, 'Resolved')}><IconCheck /> Resolve</button>
              </div>
            )}
          </div>
          <p className="issue-quote">{selected.summary}</p>
          <div className="analysis-kv">
            <div className="kv-box"><small>Department</small><b>{dept?.name}</b></div>
            <div className="kv-box"><small>Assignment Group</small><b>{dept?.assignmentGroup}</b></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudentTrackingPreview({ activeTriage, activeMessage }: { activeTriage: TriageResult; activeMessage: string }) {
  const [stageIdx, setStageIdx] = useState(2);
  const dept = getDepartment(activeTriage.departmentId);

  return (
    <div className="apple-card" style={{ display: 'grid', gap: 18 }}>
      <div className="page-head">
        <div>
          <div className="wb-id-row">
            <strong className="mono">STU-2026-1024</strong>
            <PriorityBadge priority={activeTriage.priority} />
            <StatusBadge status={stageIdx === 4 ? 'Resolved' : stageIdx === 3 ? 'In Progress' : 'Assigned'} />
          </div>
          <p className="muted" style={{ marginTop: 4 }}>
            <b>{dept?.name}</b> · {activeMessage}
          </p>
        </div>
        <div className="actions" style={{ marginTop: 0 }}>
          {LIFECYCLE_STAGES.map((s, idx) => (
            <button
              key={s.key}
              type="button"
              className={`chip btn${stageIdx === idx ? ' on' : ''}`}
              onClick={() => setStageIdx(idx)}
            >
              {s.title}
            </button>
          ))}
        </div>
      </div>

      <div className="lifecycle-track">
        {LIFECYCLE_STAGES.map((s, idx) => (
          <div key={s.key} className={`lc-step${idx <= stageIdx ? ' reached' : ''}${idx === stageIdx ? ' current' : ''}`}>
            <small>STAGE 0{idx + 1}</small>
            <b>{s.title}</b>
            <span>{s.desc}</span>
          </div>
        ))}
      </div>

      <div className="actions" style={{ marginTop: 0 }}>
        <Link className="primary sm" to="/login?role=student">Track Your Requests in Student Portal <IconArrowRight /></Link>
        <span className="muted" style={{ fontSize: '0.8rem' }}>Persisted in Express API &amp; local JSON store when signed in.</span>
      </div>
    </div>
  );
}

export function ServiceNowArchitectureShowcase() {
  const [activeIdx, setActiveIdx] = useState(0);

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="arch-flow">
        {ARCH_MODULES.map((m, i) => (
          <button
            key={m.name}
            type="button"
            className={`arch-node${activeIdx === i ? ' active' : ''}`}
            onClick={() => setActiveIdx(i)}
            style={{ textAlign: 'left' }}
          >
            <span className={`arch-pill ${m.ready ? 'ready' : 'planned'}`}>{m.state}</span>
            <h4>{m.name}</h4>
            <p>{m.desc}</p>
          </button>
        ))}
      </div>

      <div className="snow-status-banner local-demo">
        <div className="snow-status-left">
          <IconCloud />
          <div>
            <strong>Integration Boundary: Local Demo Mode vs Connected ServiceNow Instance</strong>
            <p>
              Implemented in prototype: Express Table API adapter, field/priority/state crosswalks, Flow Designer blueprints, and full local persistence. Live instance sync activates when backend environment variables (<code>SERVICENOW_INSTANCE_URL</code> and credentials) are supplied.
            </p>
          </div>
        </div>
        <Link className="primary sm" to="/login?role=admin">
          <IconShield /> Inspect ServiceNow Adapter
        </Link>
      </div>
    </div>
  );
}
