// @vitest-environment node
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import type { AppNotification, SupportRequest } from '../src/types';

let server: Server;
let baseUrl = '';

async function api<T = Record<string, unknown>>(path: string, opts: RequestInit = {}, token?: string) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers || {}),
    },
  });
  const data = (await res.json()) as T & { error?: string };
  return { status: res.status, data };
}

async function loginAs(demoUserId: string): Promise<string> {
  const { status, data } = await api<{ token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ demoUserId }),
  });
  expect(status).toBe(200);
  return data.token;
}

describe('Backend API, RBAC, SLA, Notifications & ServiceNow', () => {
  beforeAll(async () => {
    const { app } = createApp({ dbPath: ':memory:' });
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr !== 'string') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('requires authentication for protected endpoints', async () => {
    const res = await api('/api/requests');
    expect(res.status).toBe(401);
    const analytics = await api('/api/analytics');
    expect(analytics.status).toBe(401);
  });

  it('enforces student isolation and hides internal staff notes from students', async () => {
    const stu1Token = await loginAs('stu-1');
    const stu2Token = await loginAs('stu-2');

    const r1 = await api<{ requests: SupportRequest[] }>('/api/requests', {}, stu1Token);
    expect(r1.status).toBe(200);
    // stu-1 must not see stu-2's requests
    expect(r1.data.requests.every((r) => r.studentId === 'stu-1')).toBe(true);
    // internalNotes must be stripped for students
    expect(r1.data.requests.every((r) => r.internalNotes === undefined)).toBe(true);

    // stu-1 trying to read stu-2's ticket directly gets 403
    const r2 = await api<{ requests: SupportRequest[] }>('/api/requests', {}, stu2Token);
    const stu2Id = r2.data.requests[0].id;
    const forbidden = await api(`/api/requests/${stu2Id}`, {}, stu1Token);
    expect(forbidden.status).toBe(403);

    // student cannot access admin analytics
    const noAdmin = await api('/api/analytics', {}, stu1Token);
    expect(noAdmin.status).toBe(403);
  });

  it('enforces department-level RBAC for staff and supports full lifecycle + notifications', async () => {
    const stu1Token = await loginAs('stu-1');
    const itToken = await loginAs('staff-it');
    const scholToken = await loginAs('staff-scholarship');

    // Student creates an IT request via API
    const triage = await api('/api/triage', {
      method: 'POST',
      body: JSON.stringify({ message: 'My student portal login is locked and cannot access LMS' }),
    });
    expect(triage.status).toBe(200);

    const created = await api<{ request: SupportRequest }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify({ message: 'My student portal login is locked and cannot access LMS', triage: triage.data }),
    }, stu1Token);
    expect(created.status).toBe(201);
    const reqId = created.data.request.id;

    // Scholarship staff cannot access or modify IT request
    const crossDept = await api(`/api/requests/${reqId}`, {}, scholToken);
    expect(crossDept.status).toBe(403);
    const crossAck = await api(`/api/requests/${reqId}/acknowledge`, { method: 'POST' }, scholToken);
    expect(crossAck.status).toBe(403);

    // IT staff acknowledges, adds internal note, sends update, and resolves
    const ack = await api<{ request: SupportRequest }>(`/api/requests/${reqId}/acknowledge`, { method: 'POST' }, itToken);
    expect(ack.status).toBe(200);
    expect(ack.data.request.status).toBe('In Progress');

    await api(`/api/requests/${reqId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ text: 'Reset LDAP lock flag in directory' }),
    }, itToken);

    await api(`/api/requests/${reqId}/update`, {
      method: 'POST',
      body: JSON.stringify({ message: 'Your account lock has been cleared; please try logging in.' }),
    }, itToken);

    const resolved = await api<{ request: SupportRequest }>(`/api/requests/${reqId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolutionNotes: 'Unlocked student portal account and verified login.' }),
    }, itToken);
    expect(resolved.status).toBe(200);
    expect(resolved.data.request.status).toBe('Resolved');

    // Student views request: sees public updates & resolution, but NOT internal note
    const stuView = await api<{ request: SupportRequest }>(`/api/requests/${reqId}`, {}, stu1Token);
    expect(stuView.status).toBe(200);
    expect(stuView.data.request.internalNotes).toBeUndefined();
    expect(stuView.data.request.timeline.some((t) => t.note.includes('LDAP'))).toBe(false);
    expect(stuView.data.request.timeline.some((t) => t.note.includes('account lock has been cleared'))).toBe(true);

    // Student submits feedback
    const fb = await api<{ request: SupportRequest }>(`/api/requests/${reqId}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ rating: 5, comment: 'Very fast!' }),
    }, stu1Token);
    expect(fb.status).toBe(200);
    expect(fb.data.request.feedback?.rating).toBe(5);

    // Student has notifications for submit, ack, update, resolve
    const notifs = await api<{ notifications: AppNotification[]; unreadCount: number }>('/api/notifications', {}, stu1Token);
    expect(notifs.status).toBe(200);
    expect(notifs.data.notifications.some((n) => n.requestId === reqId && n.type === 'request_resolved')).toBe(true);
    expect(notifs.data.unreadCount).toBeGreaterThan(0);
  });

  it('detects overdue SLA from persisted timestamps and computes live admin analytics + ServiceNow preview', async () => {
    const adminToken = await loginAs('admin-1');
    const analytics = await api<{
      totalRequests: number;
      overdueRequests: number;
      escalatedRequests: number;
      dailyTrend: Array<{ label: string; created: number; resolved: number }>;
      byCategory: Array<{ category: string; count: number }>;
    }>('/api/analytics', {}, adminToken);
    expect(analytics.status).toBe(200);
    expect(analytics.data.totalRequests).toBeGreaterThanOrEqual(6);
    expect(analytics.data.dailyTrend).toHaveLength(7);
    expect(analytics.data.byCategory.length).toBeGreaterThan(0);
    // Seeded STU-YYYY-0003 is 135m old with 60m SLA -> automatically detected overdue & escalated
    expect(analytics.data.overdueRequests).toBeGreaterThanOrEqual(1);
    expect(analytics.data.escalatedRequests).toBeGreaterThanOrEqual(2);

    const snowStatus = await api<{ mode: string; configured: boolean }>('/api/servicenow/status', {}, adminToken);
    expect(snowStatus.status).toBe(200);
    expect(snowStatus.data.mode).toBe('local-demo');
    expect(snowStatus.data.configured).toBe(false);

    const allReqs = await api<{ requests: SupportRequest[] }>('/api/requests', {}, adminToken);
    const preview = await api<{ mode: string; table: string; payload: Record<string, unknown> }>(
      `/api/servicenow/preview/${allReqs.data.requests[0].id}`,
      {},
      adminToken,
    );
    expect(preview.status).toBe(200);
    expect(preview.data.mode).toBe('local-demo');
    expect(preview.data.payload.correlation_id).toBe(allReqs.data.requests[0].id);

    const syncTry = await api<{ ok: boolean; mode: string }>(
      `/api/servicenow/sync/${allReqs.data.requests[0].id}`,
      { method: 'POST' },
      adminToken,
    );
    expect(syncTry.status).toBe(200);
    expect(syncTry.data.mode).toBe('local-demo');
    expect(syncTry.data.ok).toBe(false);
  });

  it('supports request reassignment, SLA rule updates, and notification read-all', async () => {
    const adminToken = await loginAs('admin-1');
    const itToken = await loginAs('staff-it');
    const stuToken = await loginAs('stu-1');

    // Reassign an IT request to Academics and check new visibility
    const itReqs = await api<{ requests: SupportRequest[] }>('/api/requests', {}, itToken);
    const targetId = itReqs.data.requests[0].id;
    const reassigned = await api<{ request: SupportRequest }>(`/api/requests/${targetId}/reassign`, {
      method: 'POST',
      body: JSON.stringify({ departmentId: 'academics', reason: 'LMS course syllabus issue' }),
    }, itToken);
    expect(reassigned.status).toBe(200);
    expect(reassigned.data.request.assignedDepartmentId).toBe('academics');

    // IT staff can no longer access the reassigned request
    const afterReassign = await api(`/api/requests/${targetId}`, {}, itToken);
    expect(afterReassign.status).toBe(403);

    // Admin updates SLA rules
    const rulesRes = await api<{ rules: Array<{ priority: string; responseTargetMinutes: number; resolutionTargetMinutes: number; escalateTo: string }> }>('/api/sla/rules', {}, adminToken);
    expect(rulesRes.status).toBe(200);
    const updatedRules = rulesRes.data.rules.map((r) => (r.priority === 'Low' ? { ...r, responseTargetMinutes: 360 } : r));
    const putRules = await api<{ rules: typeof updatedRules }>('/api/sla/rules', {
      method: 'PUT',
      body: JSON.stringify({ rules: updatedRules }),
    }, adminToken);
    expect(putRules.status).toBe(200);
    expect(putRules.data.rules.find((r) => r.priority === 'Low')?.responseTargetMinutes).toBe(360);

    // Student marks all notifications read
    await api('/api/notifications/read-all', { method: 'POST' }, stuToken);
    const afterRead = await api<{ unreadCount: number }>('/api/notifications', {}, stuToken);
    expect(afterRead.data.unreadCount).toBe(0);
  });

  it('serves campus geo config honestly without invented coords and restricts building updates to admin', async () => {
    const stuToken = await loginAs('stu-1');
    const adminToken = await loginAs('admin-1');

    const cfg = await api<{ coordinatesConfigured: boolean; satelliteConfigured: boolean }>('/api/campus/config');
    expect(cfg.status).toBe(200);
    expect(cfg.data.coordinatesConfigured).toBe(false);
    expect(cfg.data.satelliteConfigured).toBe(false);

    const stuEdit = await api('/api/campus/buildings/admin-block', {
      method: 'PUT',
      body: JSON.stringify({ openHours: 'Mon–Fri, 08:00–18:00' }),
    }, stuToken);
    expect(stuEdit.status).toBe(403);

    const adminEdit = await api<{ buildingId: string; override: { openHours: string } }>('/api/campus/buildings/admin-block', {
      method: 'PUT',
      body: JSON.stringify({ openHours: 'Mon–Fri, 08:30–17:30' }),
    }, adminToken);
    expect(adminEdit.status).toBe(200);
    expect(adminEdit.data.override.openHours).toBe('Mon–Fri, 08:30–17:30');
  });
});
