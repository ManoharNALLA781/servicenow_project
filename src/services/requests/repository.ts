import type { AdminAnalytics, RequestStatus, ServiceNowStatus, SlaRule, SupportRequest, TriageResult } from '../../types';
import { apiFetch, getAuthToken, hasBackendRuntime } from '../api';

/** Storage contract. LocalRequestRepository is for offline/unit-test fallback;
 *  API calls talk to the Express backend (which enforces RBAC and ServiceNow sync). */
export interface RequestRepository {
  create(input: { studentName: string; message: string; triage: TriageResult }): Promise<SupportRequest>;
  list(): Promise<SupportRequest[]>;
  get(id: string): Promise<SupportRequest | undefined>;
  updateStatus(id: string, status: RequestStatus, note: string, actor: string): Promise<SupportRequest | undefined>;
}

const KEY = 'campus-triage.requests.v1';
const memory: { data: SupportRequest[] } = { data: [] };
const read = (): SupportRequest[] => {
  try { const raw = localStorage.getItem(KEY); return raw ? (JSON.parse(raw) as SupportRequest[]) : []; }
  catch { return memory.data; }
};
const write = (rows: SupportRequest[]) => {
  memory.data = rows;
  try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch { /* storage unavailable */ }
};

export const nextRequestId = (existing: SupportRequest[], year = new Date().getFullYear()) => {
  const n = existing.reduce((m, r) => Math.max(m, Number(r.id.split('-')[2]) || 0), 0) + 1;
  return `STU-${year}-${String(n).padStart(4, '0')}`;
};

export const localRequestRepository: RequestRepository = {
  async create({ studentName, message, triage }) {
    const rows = read();
    const now = new Date().toISOString();
    const status: RequestStatus = triage.autoEscalate ? 'Escalated' : 'Assigned';
    const req: SupportRequest = {
      id: nextRequestId(rows), studentName, message, triage,
      assignedDepartmentId: triage.departmentId,
      assignedGroup: triage.assignmentGroup,
      status, createdAt: now, updatedAt: now,
      timeline: [
        { at: now, status: 'New', note: 'Request submitted via AI assistant', actor: studentName },
        { at: now, status: 'Assigned', note: `Auto-assigned to ${triage.departmentId} desk (${triage.priority} priority)`, actor: 'Triage Engine' },
        ...(triage.autoEscalate ? [{ at: now, status: 'Escalated' as const, note: 'Urgent priority — escalated automatically', actor: 'Triage Engine' }] : []),
      ],
    };
    write([req, ...rows]);
    return req;
  },
  async list() { return read(); },
  async get(id) { return read().find((r) => r.id === id); },
  async updateStatus(id, status, note, actor) {
    const rows = read();
    const r = rows.find((x) => x.id === id);
    if (!r) return undefined;
    const at = new Date().toISOString();
    r.status = status; r.updatedAt = at; r.timeline.push({ at, status, note, actor });
    write(rows);
    return r;
  },
};

const useBackend = () => hasBackendRuntime() && Boolean(getAuthToken());

export const requestRepository: RequestRepository = {
  async create(input) {
    if (useBackend()) {
      const res = await apiFetch<{ request: SupportRequest }>('/api/requests', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.request;
    }
    return localRequestRepository.create(input);
  },
  async list() {
    if (useBackend()) {
      const res = await apiFetch<{ requests: SupportRequest[] }>('/api/requests');
      return res.requests;
    }
    return localRequestRepository.list();
  },
  async get(id) {
    if (useBackend()) {
      const res = await apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}`);
      return res.request;
    }
    return localRequestRepository.get(id);
  },
  async updateStatus(id, status, note, actor) {
    if (useBackend()) {
      const res = await apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, note }),
      });
      return res.request;
    }
    return localRequestRepository.updateStatus(id, status, note, actor);
  },
};

export const requestActions = {
  listFiltered: (params: { status?: string; priority?: string; departmentId?: string; overdue?: boolean; q?: string }) => {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.priority && params.priority !== 'all') qs.set('priority', params.priority);
    if (params.departmentId && params.departmentId !== 'all') qs.set('departmentId', params.departmentId);
    if (params.overdue) qs.set('overdue', 'true');
    if (params.q?.trim()) qs.set('q', params.q.trim());
    const q = qs.toString();
    return apiFetch<{ requests: SupportRequest[] }>(`/api/requests${q ? `?${q}` : ''}`).then((r) => r.requests);
  },
  acknowledge: (id: string) =>
    apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}/acknowledge`, { method: 'POST' }).then((r) => r.request),
  updateStatus: (id: string, status: RequestStatus, note?: string) =>
    apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status, note }) }).then((r) => r.request),
  addInternalNote: (id: string, text: string) =>
    apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}/notes`, { method: 'POST', body: JSON.stringify({ text }) }).then((r) => r.request),
  sendUpdate: (id: string, message: string) =>
    apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}/update`, { method: 'POST', body: JSON.stringify({ message }) }).then((r) => r.request),
  reassign: (id: string, departmentId: string, reason?: string) =>
    apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}/reassign`, { method: 'POST', body: JSON.stringify({ departmentId, reason }) }).then((r) => r.request),
  resolve: (id: string, resolutionNotes: string) =>
    apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: JSON.stringify({ resolutionNotes }) }).then((r) => r.request),
  escalate: (id: string, reason?: string) =>
    apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}/escalate`, { method: 'POST', body: JSON.stringify({ reason }) }).then((r) => r.request),
  submitFeedback: (id: string, rating: number, comment: string) =>
    apiFetch<{ request: SupportRequest }>(`/api/requests/${encodeURIComponent(id)}/feedback`, { method: 'POST', body: JSON.stringify({ rating, comment }) }).then((r) => r.request),
  getAnalytics: () => apiFetch<AdminAnalytics>('/api/analytics'),
  getSlaRules: () => apiFetch<{ rules: SlaRule[] }>('/api/sla/rules').then((r) => r.rules),
  updateSlaRules: (rules: SlaRule[]) => apiFetch<{ rules: SlaRule[] }>('/api/sla/rules', { method: 'PUT', body: JSON.stringify({ rules }) }).then((r) => r.rules),
  evaluateSla: () => apiFetch<{ overdueCount: number; escalatedNow: string[] }>('/api/sla/evaluate', { method: 'POST' }),
  getServiceNowStatus: () => apiFetch<ServiceNowStatus>('/api/servicenow/status'),
  getServiceNowPreview: (id: string) => apiFetch<{ mode: string; table: string; payload: Record<string, unknown> }>(`/api/servicenow/preview/${encodeURIComponent(id)}`),
  syncServiceNow: (id: string) => apiFetch<{ ok: boolean; mode: string; message: string; request: SupportRequest }>(`/api/servicenow/sync/${encodeURIComponent(id)}`, { method: 'POST' }),
};
