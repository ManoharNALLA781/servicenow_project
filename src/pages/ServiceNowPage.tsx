import { useEffect, useState } from 'react';
import { IconAlert, IconCheck, IconCloud, IconRefresh, IconShield } from '../components/Icons';
import { useToast } from '../components/Toast';
import { useAuth } from '../contexts/AuthContext';
import { requestActions } from '../services/requests/repository';
import type { ServiceNowStatus, SupportRequest } from '../types';

export default function ServiceNowPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState<ServiceNowStatus | null>(null);
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [preview, setPreview] = useState<{ mode: string; table: string; payload: Record<string, unknown> } | null>(null);
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    const [s, r] = await Promise.all([requestActions.getServiceNowStatus(), requestActions.listFiltered({})]);
    setStatus(s);
    setRequests(r);
    if (!selectedId && r.length > 0) setSelectedId(r[0].id);
  };

  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedId) return;
    requestActions.getServiceNowPreview(selectedId).then(setPreview).catch(() => setPreview(null));
  }, [selectedId]);

  const handleSync = async () => {
    if (!selectedId) return;
    setSyncing(true);
    try {
      const res = await requestActions.syncServiceNow(selectedId);
      toast(res.message);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Sync attempt failed');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="page wide">
      <div className="page-head">
        <div>
          <span className="eyebrow">ServiceNow Compatibility &amp; Adapter</span>
          <h1>ServiceNow Integration Readiness</h1>
          <p className="lead">Table API mapping, Assignment Group routing, Flow Designer blueprints, and secure backend-only sync.</p>
        </div>
        <button className="secondary" onClick={() => void load()}><IconRefresh /> Refresh Status</button>
      </div>

      {!status ? (
        <div className="skeleton" />
      ) : (
        <>
          <div className={`snow-status-banner ${status.mode}`}>
            <div className="snow-status-left">
              {status.mode === 'connected' ? <IconCheck /> : <IconAlert />}
              <div>
                <strong>{status.mode === 'connected' ? 'Connected to ServiceNow' : 'Local Demo Mode (ServiceNow Not Connected)'}</strong>
                <p>{status.notice}</p>
              </div>
            </div>
            <span className={`badge ${status.mode === 'connected' ? 's-resolved' : 'p-medium'}`}>
              {status.mode === 'connected' ? 'LIVE INSTANCE' : 'LOCAL DEMO MODE'}
            </span>
          </div>

          <div className="kpi-grid four">
            <div className="kpi-card"><span>Integration Mode</span><strong>{status.mode === 'connected' ? 'Connected' : 'Local Demo'}</strong><small>Zero credentials in frontend</small></div>
            <div className="kpi-card"><span>Target Table</span><strong className="mono-sm">{status.tableName}</strong><small>Custom or Incident table</small></div>
            <div className="kpi-card"><span>Backend Auth</span><strong>{status.authMethod.toUpperCase()}</strong><small>Env var configured: {status.instanceUrlConfigured ? 'Yes' : 'No'}</small></div>
            <div className="kpi-card"><span>Synced Records</span><strong>{status.syncedCount}</strong><small>Across {requests.length} requests</small></div>
          </div>

          <div className="admin-charts-grid">
            <section className="panel">
              <div className="panel-head">
                <h2><IconCloud /> Table API Payload Inspector</h2>
                {user?.role === 'admin' && (
                  <button className="primary sm" onClick={() => void handleSync()} disabled={syncing || !selectedId}>
                    {syncing ? 'Checking…' : status.configured ? 'Sync to ServiceNow' : 'Test Sync (Local Demo)'}
                  </button>
                )}
              </div>
              <label className="field">
                <span>Select Request to Map</span>
                <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                  {requests.map((r) => (
                    <option key={r.id} value={r.id}>{r.id} — {r.triage.category} ({r.status})</option>
                  ))}
                </select>
              </label>
              {preview && (
                <pre className="code-preview">{JSON.stringify(preview, null, 2)}</pre>
              )}
            </section>

            <section className="panel">
              <h2><IconShield /> Flow Designer Blueprints</h2>
              <div className="flow-list">
                {status.flowBlueprints.map((f) => (
                  <div key={f.id} className="flow-card">
                    <div className="flow-head">
                      <b>{f.name}</b>
                      <span className="chip">{f.status}</span>
                    </div>
                    <small className="muted">Trigger: {f.trigger}</small>
                    <ul>{f.actions.map((a) => <li key={a}>{a}</li>)}</ul>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="admin-charts-grid">
            <section className="panel">
              <h2>Field Mapping Crosswalk</h2>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>CampusAssist Field</th><th>ServiceNow Field</th><th>Notes</th></tr></thead>
                  <tbody>
                    {status.fieldMappings.map((m) => (
                      <tr key={m.localField}>
                        <td className="mono">{m.localField}</td>
                        <td className="mono">{m.serviceNowField}</td>
                        <td>{m.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel">
              <h2>Priority &amp; State Mapping</h2>
              <div className="mapping-split">
                <table className="data-table">
                  <thead><tr><th>Local Priority</th><th>ServiceNow</th></tr></thead>
                  <tbody>
                    {status.priorityMappings.map((p) => (
                      <tr key={p.local}><td>{p.local}</td><td className="mono">{p.snowLabel}</td></tr>
                    ))}
                  </tbody>
                </table>
                <table className="data-table">
                  <thead><tr><th>Local Status</th><th>ServiceNow State</th></tr></thead>
                  <tbody>
                    {status.stateMappings.map((s) => (
                      <tr key={s.local}><td>{s.local}</td><td className="mono">{s.snowState} ({s.snowLabel})</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
