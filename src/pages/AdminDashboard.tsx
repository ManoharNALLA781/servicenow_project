import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { IconAlert, IconCloud, IconRefresh, IconSearch, IconSliders } from '../components/Icons';
import RequestDetailWorkbench from '../components/RequestDetailWorkbench';
import { useToast } from '../components/Toast';
import { departments, getDepartment } from '../data/departments';
import { requestActions } from '../services/requests/repository';
import { PRIORITIES, REQUEST_STATUSES, type AdminAnalytics, type SlaRule, type SupportRequest } from '../types';

export default function AdminDashboard() {
  const [params] = useSearchParams();
  const toast = useToast();
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [slaRules, setSlaRules] = useState<SlaRule[]>([]);
  const [selectedReq, setSelectedReq] = useState<SupportRequest | null>(null);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [savingSla, setSavingSla] = useState(false);

  const loadAll = async () => {
    const [a, r, rules] = await Promise.all([
      requestActions.getAnalytics(),
      requestActions.listFiltered({}),
      requestActions.getSlaRules(),
    ]);
    setAnalytics(a);
    setRequests(r);
    setSlaRules(rules);
    const reqParam = params.get('req');
    if (reqParam) {
      const hit = r.find((x) => x.id === reqParam);
      if (hit) setSelectedReq(hit);
    }
  };

  useEffect(() => { void loadAll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredTable = useMemo(() => {
    return requests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (deptFilter !== 'all' && (r.assignedDepartmentId || r.triage.departmentId) !== deptFilter) return false;
      if (q.trim()) {
        const n = q.trim().toLowerCase();
        return r.id.toLowerCase().includes(n) || r.studentName.toLowerCase().includes(n) || r.triage.category.toLowerCase().includes(n) || r.message.toLowerCase().includes(n);
      }
      return true;
    });
  }, [requests, statusFilter, deptFilter, q]);

  const handleSaveSla = async () => {
    setSavingSla(true);
    try {
      const updated = await requestActions.updateSlaRules(slaRules);
      setSlaRules(updated);
      await loadAll();
      toast('SLA rules updated and active deadlines recalculated');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save SLA rules');
    } finally {
      setSavingSla(false);
    }
  };

  const handleRunSla = async () => {
    const res = await requestActions.evaluateSla();
    await loadAll();
    toast(`SLA check complete: ${res.overdueCount} overdue, ${res.escalatedNow.length} newly escalated`);
  };

  const maxDeptTotal = Math.max(1, ...(analytics?.byDepartment.map((d) => d.total) ?? [1]));
  const maxTrend = Math.max(1, ...(analytics?.dailyTrend.flatMap((d) => [d.created, d.resolved]) ?? [1]));
  const trendPoints = (key: 'created' | 'resolved') => {
    const list = analytics?.dailyTrend ?? [];
    if (list.length === 0) return '';
    return list
      .map((d, i) => {
        const x = 36 + (i * 440) / Math.max(1, list.length - 1);
        const y = 132 - (d[key] / maxTrend) * 102;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <div className="page wide">
      <div className="page-head">
        <div>
          <span className="eyebrow">College Administration</span>
          <h1>University Support Analytics &amp; Operations</h1>
          <p className="lead">Live metrics computed from actual persisted request records, SLA timestamps, and staff workload.</p>
        </div>
        <div className="welcome-actions">
          <button className="secondary" onClick={() => void handleRunSla()}><IconAlert /> Evaluate SLA Now</button>
          <Link className="secondary" to="/servicenow"><IconCloud /> ServiceNow Status</Link>
          <button className="primary" onClick={() => void loadAll()}><IconRefresh /> Refresh</button>
        </div>
      </div>

      {!analytics ? (
        <div className="skeleton" />
      ) : (
        <>
          <div className="kpi-grid four">
            <div className="kpi-card"><span>Total Requests</span><strong>{analytics.totalRequests}</strong><small>Persisted records</small></div>
            <div className="kpi-card"><span>Open Requests</span><strong>{analytics.openRequests}</strong><small>Active queue</small></div>
            <div className="kpi-card ok"><span>Resolved Requests</span><strong>{analytics.resolvedRequests}</strong><small>Completed</small></div>
            <div className="kpi-card bad"><span>Urgent &amp; Overdue</span><strong>{analytics.urgentRequests} / {analytics.overdueRequests}</strong><small>{analytics.escalatedRequests} escalated</small></div>
          </div>

          <div className="kpi-grid four secondary-kpis">
            <div className="kpi-card">
              <span>Avg Response Time</span>
              <strong>{analytics.avgResponseMinutes !== null ? `${analytics.avgResponseMinutes}m` : '—'}</strong>
              <small>Created → First ack</small>
            </div>
            <div className="kpi-card">
              <span>Avg Resolution Time</span>
              <strong>{analytics.avgResolutionMinutes !== null ? `${analytics.avgResolutionMinutes}m` : '—'}</strong>
              <small>Created → Resolved</small>
            </div>
            <div className="kpi-card">
              <span>Priority Mix</span>
              <div className="mini-bars">
                {PRIORITIES.map((p) => {
                  const c = analytics.byPriority.find((x) => x.priority === p)?.count ?? 0;
                  return <span key={p} className="mini-stat"><PriorityBadge priority={p} /> <b>{c}</b></span>;
                })}
              </div>
            </div>
            <div className="kpi-card">
              <span>Status Breakdown</span>
              <div className="mini-bars">
                {REQUEST_STATUSES.filter((s) => (analytics.byStatus.find((x) => x.status === s)?.count ?? 0) > 0).map((s) => {
                  const c = analytics.byStatus.find((x) => x.status === s)?.count ?? 0;
                  return <span key={s} className="mini-stat"><StatusBadge status={s} /> <b>{c}</b></span>;
                })}
              </div>
            </div>
          </div>

          <div className="admin-charts-grid">
            <section className="panel">
              <div className="panel-head">
                <h2>7-Day Case Trend</h2>
                <div className="row-badges">
                  <span className="chip" style={{ color: 'var(--accent)' }}>Submitted</span>
                  <span className="chip" style={{ color: 'var(--ok)' }}>Resolved</span>
                </div>
              </div>
              <svg viewBox="0 0 512 166" className="trend-svg" role="img" aria-label="7-day submitted vs resolved cases trend chart">
                {[0, 0.5, 1].map((t) => {
                  const y = 132 - t * 102;
                  return <line key={t} x1="32" y1={y} x2="484" y2={y} className="trend-grid-line" />;
                })}
                <polyline points={trendPoints('created')} className="trend-line-open" />
                <polyline points={trendPoints('resolved')} className="trend-line-resolved" />
                {analytics.dailyTrend.map((d, i) => {
                  const x = 36 + (i * 440) / Math.max(1, analytics.dailyTrend.length - 1);
                  const yc = 132 - (d.created / maxTrend) * 102;
                  const yr = 132 - (d.resolved / maxTrend) * 102;
                  return (
                    <g key={d.label}>
                      <circle cx={x} cy={yc} r="3.5" fill="var(--accent)" />
                      <circle cx={x} cy={yr} r="3.5" fill="var(--ok)" />
                      <text x={x} y="154" textAnchor="middle" className="trend-label">{d.label}</text>
                    </g>
                  );
                })}
              </svg>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Issue Categories</h2>
                <span className="muted">Persisted cases</span>
              </div>
              <div className="dept-bars">
                {analytics.byCategory.slice(0, 6).map((c) => (
                  <div key={c.category} className="dept-bar-row">
                    <div className="dept-bar-labels">
                      <b>{c.category}</b>
                      <span>{c.count} case{c.count === 1 ? '' : 's'}</span>
                    </div>
                    <div className="dept-bar-track">
                      <div className="dept-bar-fill" style={{ width: `${(c.count / Math.max(1, analytics.totalRequests)) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="admin-charts-grid">
            <section className="panel">
              <div className="panel-head">
                <h2>Department-Wise Distribution</h2>
                <span className="muted">Total vs Overdue</span>
              </div>
              <div className="dept-bars">
                {analytics.byDepartment.filter((d) => d.total > 0).map((d) => (
                  <div key={d.departmentId} className="dept-bar-row">
                    <div className="dept-bar-labels">
                      <b>{d.departmentName}</b>
                      <span>{d.total} total · {d.open} open{d.overdue > 0 ? ` · ${d.overdue} overdue` : ''}</span>
                    </div>
                    <div className="dept-bar-track">
                      <div className="dept-bar-fill" style={{ width: `${(d.total / maxDeptTotal) * 100}%` }} />
                      {d.overdue > 0 && (
                        <div className="dept-bar-overdue" style={{ width: `${(d.overdue / maxDeptTotal) * 100}%` }} />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2><IconSliders /> Priority SLA Targets</h2>
                <button className="primary sm" onClick={() => void handleSaveSla()} disabled={savingSla}>
                  {savingSla ? 'Saving…' : 'Save SLA Rules'}
                </button>
              </div>
              <div className="sla-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Priority</th><th>Response (min)</th><th>Resolution (min)</th><th>Escalate To</th></tr>
                  </thead>
                  <tbody>
                    {slaRules.map((rule, idx) => (
                      <tr key={rule.priority}>
                        <td><PriorityBadge priority={rule.priority} /></td>
                        <td>
                          <input
                            type="number"
                            min={1}
                            className="num-input"
                            aria-label={`${rule.priority} response minutes`}
                            value={rule.responseTargetMinutes}
                            onChange={(e) => {
                              const val = Math.max(1, Number(e.target.value) || 1);
                              setSlaRules((prev) => prev.map((x, i) => (i === idx ? { ...x, responseTargetMinutes: val } : x)));
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={1}
                            className="num-input"
                            aria-label={`${rule.priority} resolution minutes`}
                            value={rule.resolutionTargetMinutes}
                            onChange={(e) => {
                              const val = Math.max(1, Number(e.target.value) || 1);
                              setSlaRules((prev) => prev.map((x, i) => (i === idx ? { ...x, resolutionTargetMinutes: val } : x)));
                            }}
                          />
                        </td>
                        <td><span className="chip">{rule.escalateTo}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="admin-charts-grid">
            <section className="panel">
              <h2>Staff Workload Overview</h2>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr><th>Staff</th><th>Department</th><th>Open</th><th>High/Urgent</th><th>Overdue</th><th>Resolved</th></tr>
                  </thead>
                  <tbody>
                    {analytics.staffWorkload.filter((s) => s.assignedOpen > 0 || s.resolved > 0).map((s) => (
                      <tr key={s.staffId}>
                        <td><b>{s.staffName}</b></td>
                        <td>{s.departmentName}</td>
                        <td className="mono">{s.assignedOpen}</td>
                        <td className="mono">{s.urgentOpen}</td>
                        <td className="mono">{s.overdue > 0 ? <span className="badge p-urgent">{s.overdue}</span> : 0}</td>
                        <td className="mono">{s.resolved}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel">
              <h2>Recent System Activity</h2>
              <ol className="activity-feed">
                {analytics.recentActivity.slice(0, 7).map((item, i) => (
                  <li key={i}>
                    <span className="mono">{item.requestId}</span>
                    <b>{item.event.status}</b>
                    <span className="muted">({item.event.actor})</span>
                    <p>{item.event.note}</p>
                    <time>{new Date(item.event.at).toLocaleString()}</time>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <section className="panel">
            <div className="panel-head">
              <h2>All University Requests ({filteredTable.length})</h2>
            </div>
            <div className="filter-bar">
              <div className="search-input">
                <IconSearch />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ID, student, category, or issue…" aria-label="Search all requests" />
              </div>
              <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} aria-label="Filter by department">
                <option value="all">All departments</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
                <option value="all">All statuses</option>
                {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div className="table-scroll">
              <table className="data-table clickable">
                <thead>
                  <tr><th>ID</th><th>Student</th><th>Category</th><th>Department</th><th>Priority</th><th>Status</th><th>SLA</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {filteredTable.map((r) => {
                    const dept = getDepartment(r.assignedDepartmentId || r.triage.departmentId);
                    return (
                      <tr key={r.id} className={selectedReq?.id === r.id ? 'selected-row' : ''}>
                        <td className="mono">{r.id}</td>
                        <td>{r.studentName}</td>
                        <td>{r.triage.category}</td>
                        <td>{dept?.name}</td>
                        <td><PriorityBadge priority={r.triage.priority} /></td>
                        <td><StatusBadge status={r.status} /></td>
                        <td>{r.isOverdue ? <span className="badge p-urgent">Overdue</span> : <span className="chip">Within SLA</span>}</td>
                        <td>
                          <button type="button" className="secondary sm" onClick={() => setSelectedReq(r)}>Inspect</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {selectedReq && (
            <RequestDetailWorkbench
              request={selectedReq}
              onUpdated={(u) => {
                setSelectedReq(u);
                void loadAll();
              }}
              onClose={() => setSelectedReq(null)}
            />
          )}
        </>
      )}
    </div>
  );
}
