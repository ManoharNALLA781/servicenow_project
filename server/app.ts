import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { getBuilding } from '../src/data/campus';
import { getDepartment } from '../src/data/departments';
import { nextRequestId } from '../src/services/requests/repository';
import { classifyText } from '../src/services/triage/engine';
import { PRIORITIES, REQUEST_STATUSES, type RequestStatus, type SlaRule, type SupportRequest, type TriageResult } from '../src/types';
import { computeAdminAnalytics } from './analytics';
import {
  canAccessRequest,
  createAuthMiddleware,
  getEffectiveDepartmentId,
  requireRole,
  sanitizeRequestForUser,
  signToken,
  toPublicUser,
  type AuthenticatedRequest,
} from './auth';
import { loadConfig, type ServerConfig } from './config';
import { notifyAdmins, notifyDepartmentStaff, pushNotification } from './notifications';
import { ServiceNowAdapter } from './servicenow/adapter';
import { computeSlaDeadlines, evaluateSlaAndEscalations, refreshAllSlaDeadlines } from './sla';
import { DatabaseStore } from './store';

export function createApp(overrides: Partial<ServerConfig> = {}) {
  const config = loadConfig(overrides);
  const store = new DatabaseStore(config.dbPath);
  const snow = new ServiceNowAdapter(config.serviceNow);
  const requireAuth = createAuthMiddleware(store, config.sessionSecret);

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Run initial SLA evaluation on startup
  const initEval = evaluateSlaAndEscalations(store.state);
  if (initEval.escalatedNow.length > 0) store.save();

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: snow.isConfigured() ? 'connected' : 'local-demo',
      authMode: 'demo-authentication',
      timestamp: new Date().toISOString(),
    });
  });

  // --- Campus Geo, Satellite & Admin-Editable Building Overrides ---
  app.get('/api/campus/config', (_req, res) => {
    const geo = config.campusGeo;
    res.json({
      campusLabel: geo.campusLabel,
      coordinatesConfigured: geo.lat !== null && geo.lng !== null,
      lat: geo.lat,
      lng: geo.lng,
      satelliteConfigured: Boolean(geo.satelliteTileUrl && geo.lat !== null && geo.lng !== null),
      satelliteTileUrl: geo.satelliteTileUrl,
      satelliteAttribution: geo.satelliteAttribution,
      buildingOverrides: store.state.buildingOverrides ?? {},
    });
  });

  app.put('/api/campus/buildings/:id', requireAuth, requireRole('admin'), (req, res) => {
    const id = String(req.params.id);
    if (!getBuilding(id)) {
      res.status(404).json({ error: 'Configured campus building not found.' });
      return;
    }
    const { name, shortName, description, openHours, services, accessibility } = req.body as {
      name?: string;
      shortName?: string;
      description?: string;
      openHours?: string;
      services?: string[];
      accessibility?: string[];
    };
    store.state.buildingOverrides = store.state.buildingOverrides ?? {};
    const prev = store.state.buildingOverrides[id] ?? {};
    store.state.buildingOverrides[id] = {
      ...prev,
      ...(name?.trim() ? { name: name.trim() } : {}),
      ...(shortName?.trim() ? { shortName: shortName.trim() } : {}),
      ...(description?.trim() ? { description: description.trim() } : {}),
      ...(openHours?.trim() ? { openHours: openHours.trim() } : {}),
      ...(Array.isArray(services) ? { services: services.map((s) => s.trim()).filter(Boolean) } : {}),
      ...(Array.isArray(accessibility) ? { accessibility: accessibility.map((s) => s.trim()).filter(Boolean) } : {}),
    };
    store.save();
    res.json({ buildingId: id, override: store.state.buildingOverrides[id] });
  });

  // --- Auth (Demo Authentication with real backend token & RBAC enforcement) ---
  app.get('/api/auth/demo-accounts', (_req, res) => {
    res.json({
      authMode: 'demo-authentication',
      accounts: store.state.users.map(toPublicUser),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password, demoUserId } = req.body as { email?: string; password?: string; demoUserId?: string };
    const found = demoUserId
      ? store.state.users.find((u) => u.id === demoUserId)
      : store.state.users.find((u) => u.email.toLowerCase() === (email || '').trim().toLowerCase() && u.password === password);

    if (!found) {
      res.status(401).json({ error: 'Invalid credentials. Try one of the demo accounts or password "demo123".' });
      return;
    }

    const user = toPublicUser(found);
    const token = signToken(user, config.sessionSecret);
    res.json({ token, user, authMode: 'demo-authentication' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user, authMode: 'demo-authentication' });
  });

  app.post('/api/auth/logout', requireAuth, (_req, res) => {
    res.json({ ok: true });
  });

  // --- AI Triage ---
  app.post('/api/triage', async (req, res) => {
    const { message } = req.body as { message?: string };
    if (!message || !message.trim()) {
      res.status(400).json({ error: 'Message is required for triage classification.' });
      return;
    }
    if (config.externalAi.endpoint && config.externalAi.apiKey) {
      try {
        const ext = await fetch(config.externalAi.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.externalAi.apiKey}` },
          body: JSON.stringify({ message }),
        });
        if (ext.ok) {
          res.json(await ext.json());
          return;
        }
      } catch {
        // Fall through cleanly to local fallback
      }
    }
    res.json(classifyText(message));
  });

  // --- Support Requests (RBAC-enforced) ---
  app.get('/api/requests', requireAuth, (req: AuthenticatedRequest, res) => {
    const evalRes = evaluateSlaAndEscalations(store.state);
    if (evalRes.escalatedNow.length > 0) store.save();

    const user = req.user!;
    const { status, priority, departmentId, overdue, q } = req.query as Record<string, string | undefined>;

    let rows = store.state.requests.filter((r) => canAccessRequest(user, r));
    if (status && status !== 'all') rows = rows.filter((r) => r.status === status);
    if (priority && priority !== 'all') rows = rows.filter((r) => r.triage.priority === priority);
    if (departmentId && departmentId !== 'all') rows = rows.filter((r) => getEffectiveDepartmentId(r) === departmentId);
    if (overdue === 'true') rows = rows.filter((r) => Boolean(r.isOverdue));
    if (q && q.trim()) {
      const needle = q.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.id.toLowerCase().includes(needle) ||
          r.message.toLowerCase().includes(needle) ||
          r.triage.category.toLowerCase().includes(needle) ||
          r.studentName.toLowerCase().includes(needle) ||
          (r.studentRollNo || '').toLowerCase().includes(needle),
      );
    }

    res.json({ requests: rows.map((r) => sanitizeRequestForUser(user, r)) });
  });

  app.post('/api/requests', requireAuth, requireRole('student', 'admin'), async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { message, triage: clientTriage, studentName } = req.body as {
      message?: string;
      triage?: TriageResult;
      studentName?: string;
    };
    if (!message || !message.trim()) {
      res.status(400).json({ error: 'Request message is required.' });
      return;
    }

    // Re-run or validate triage on backend
    const triage: TriageResult = clientTriage?.departmentId && getDepartment(clientTriage.departmentId)
      ? clientTriage
      : classifyText(message);
    const dept = getDepartment(triage.departmentId) || getDepartment('helpdesk')!;
    const now = new Date().toISOString();
    const status: RequestStatus = triage.autoEscalate ? 'Escalated' : 'Assigned';
    const deadlines = computeSlaDeadlines(triage.priority, now, store.state.slaRules);
    const staffOwner = store.state.users.find((u) => u.role === 'staff' && u.departmentId === dept.id);
    const id = nextRequestId(store.state.requests);

    const created: SupportRequest = {
      id,
      studentId: user.role === 'student' ? user.id : 'stu-1',
      studentName: user.role === 'student' ? user.name : (studentName || user.name),
      studentEmail: user.email,
      studentRollNo: user.rollNo,
      message: message.trim(),
      triage: { ...triage, assignmentGroup: dept.assignmentGroup },
      assignedDepartmentId: dept.id,
      assignedGroup: dept.assignmentGroup,
      assignedStaffId: staffOwner?.id,
      assignedStaffName: staffOwner?.name,
      status,
      createdAt: now,
      updatedAt: now,
      slaResponseDueAt: deadlines.slaResponseDueAt,
      slaResolutionDueAt: deadlines.slaResolutionDueAt,
      isOverdue: false,
      escalationLevel: triage.autoEscalate ? 1 : 0,
      escalatedAt: triage.autoEscalate ? now : undefined,
      internalNotes: [],
      timeline: [
        { at: now, status: 'New', note: 'Request submitted via AI assistant', actor: user.name, actorRole: user.role, kind: 'created', visibility: 'public' },
        { at: now, status: 'Assigned', note: `Auto-assigned to ${dept.assignmentGroup} (${triage.priority} priority)`, actor: 'Triage Engine', actorRole: 'system', kind: 'assigned', visibility: 'public' },
        ...(triage.autoEscalate
          ? [{ at: now, status: 'Escalated' as const, note: 'Urgent priority — escalated automatically for immediate human attention', actor: 'Triage Engine', actorRole: 'system' as const, kind: 'escalated' as const, visibility: 'public' as const }]
          : []),
      ],
    };

    // Emit notifications
    pushNotification(store.state, {
      recipientUserId: created.studentId!,
      requestId: created.id,
      departmentId: dept.id,
      type: 'request_submitted',
      title: `Request ${created.id} submitted`,
      message: `Routed to ${dept.name} (${triage.priority} priority).`,
      createdAt: now,
    });
    notifyDepartmentStaff(store.state, dept.id, {
      requestId: created.id,
      type: 'request_assigned',
      title: `New ${triage.priority} request: ${created.id}`,
      message: `${created.studentName}: "${created.message.slice(0, 90)}"`,
      createdAt: now,
    });
    if (triage.autoEscalate) {
      notifyAdmins(store.state, {
        requestId: created.id,
        departmentId: dept.id,
        type: 'request_escalated',
        title: `Urgent escalation: ${created.id}`,
        message: `${triage.category} escalated automatically to ${dept.name}.`,
        createdAt: now,
      });
    }

    if (snow.isConfigured()) {
      await snow.syncRequest(created);
    } else {
      created.serviceNow = { synced: false, mode: 'local-demo', table: config.serviceNow.tableName };
    }

    store.state.requests.unshift(created);
    store.save();
    res.status(201).json({ request: sanitizeRequestForUser(user, created) });
  });

  app.get('/api/requests/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const evalRes = evaluateSlaAndEscalations(store.state);
    if (evalRes.escalatedNow.length > 0) store.save();

    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Support request not found.' });
      return;
    }
    if (!canAccessRequest(req.user!, item)) {
      res.status(403).json({ error: 'Forbidden: you do not have permission to view this request.' });
      return;
    }
    res.json({ request: sanitizeRequestForUser(req.user!, item) });
  });

  app.post('/api/requests/:id/acknowledge', requireAuth, requireRole('staff', 'admin'), async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    if (!canAccessRequest(user, item)) { res.status(403).json({ error: 'Forbidden: request belongs to another department.' }); return; }

    const now = new Date().toISOString();
    if (!item.acknowledgedAt) item.acknowledgedAt = now;
    if (item.status === 'New' || item.status === 'Assigned') item.status = 'In Progress';
    item.assignedStaffId = user.id;
    item.assignedStaffName = user.name;
    item.updatedAt = now;
    item.timeline.push({
      at: now,
      status: item.status,
      note: `Acknowledged by ${user.name} (${user.title})`,
      actor: user.name,
      actorRole: user.role,
      kind: 'acknowledged',
      visibility: 'public',
    });

    if (item.studentId) {
      pushNotification(store.state, {
        recipientUserId: item.studentId,
        requestId: item.id,
        departmentId: getEffectiveDepartmentId(item),
        type: 'request_acknowledged',
        title: `Request ${item.id} acknowledged`,
        message: `${user.name} has picked up your request and started reviewing it.`,
        createdAt: now,
      });
    }
    if (snow.isConfigured()) await snow.syncRequest(item);
    store.save();
    res.json({ request: item });
  });

  app.patch('/api/requests/:id/status', requireAuth, requireRole('staff', 'admin'), async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { status, note } = req.body as { status?: RequestStatus; note?: string };
    if (!status || !REQUEST_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    if (!canAccessRequest(user, item)) { res.status(403).json({ error: 'Forbidden: request belongs to another department.' }); return; }

    const now = new Date().toISOString();
    if (!item.acknowledgedAt && status !== 'New') item.acknowledgedAt = now;
    if (status === 'Resolved' || status === 'Closed') {
      item.resolvedAt = item.resolvedAt || now;
      item.isOverdue = false;
    }
    item.status = status;
    item.updatedAt = now;
    item.timeline.push({
      at: now,
      status,
      note: note?.trim() || `Status updated to ${status}`,
      actor: user.name,
      actorRole: user.role,
      kind: 'status',
      visibility: 'public',
    });

    if (item.studentId) {
      pushNotification(store.state, {
        recipientUserId: item.studentId,
        requestId: item.id,
        departmentId: getEffectiveDepartmentId(item),
        type: status === 'Resolved' ? 'request_resolved' : 'status_changed',
        title: `Status changed: ${item.id} → ${status}`,
        message: note?.trim() || `Your request status is now ${status}.`,
        createdAt: now,
      });
    }
    if (snow.isConfigured()) await snow.syncRequest(item);
    store.save();
    res.json({ request: item });
  });

  app.post('/api/requests/:id/notes', requireAuth, requireRole('staff', 'admin'), (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { text } = req.body as { text?: string };
    if (!text?.trim()) { res.status(400).json({ error: 'Internal note text is required.' }); return; }
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    if (!canAccessRequest(user, item)) { res.status(403).json({ error: 'Forbidden: request belongs to another department.' }); return; }

    const now = new Date().toISOString();
    item.internalNotes = item.internalNotes || [];
    item.internalNotes.push({
      id: `note-${Date.now().toString(36)}`,
      at: now,
      authorId: user.id,
      authorName: user.name,
      text: text.trim(),
    });
    item.updatedAt = now;
    item.timeline.push({
      at: now,
      status: item.status,
      note: `Internal staff note: ${text.trim()}`,
      actor: user.name,
      actorRole: user.role,
      kind: 'note',
      visibility: 'internal',
    });
    store.save();
    res.json({ request: item });
  });

  app.post('/api/requests/:id/update', requireAuth, requireRole('staff', 'admin'), (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { message } = req.body as { message?: string };
    if (!message?.trim()) { res.status(400).json({ error: 'Update message is required.' }); return; }
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    if (!canAccessRequest(user, item)) { res.status(403).json({ error: 'Forbidden: request belongs to another department.' }); return; }

    const now = new Date().toISOString();
    if (!item.acknowledgedAt) item.acknowledgedAt = now;
    if (item.status === 'Assigned' || item.status === 'New') item.status = 'In Progress';
    item.updatedAt = now;
    item.timeline.push({
      at: now,
      status: item.status,
      note: message.trim(),
      actor: user.name,
      actorRole: user.role,
      kind: 'update',
      visibility: 'public',
    });

    if (item.studentId) {
      pushNotification(store.state, {
        recipientUserId: item.studentId,
        requestId: item.id,
        departmentId: getEffectiveDepartmentId(item),
        type: 'staff_update',
        title: `Staff update on ${item.id}`,
        message: message.trim(),
        createdAt: now,
      });
    }
    store.save();
    res.json({ request: item });
  });

  app.post('/api/requests/:id/reassign', requireAuth, requireRole('staff', 'admin'), async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { departmentId, reason } = req.body as { departmentId?: string; reason?: string };
    const targetDept = departmentId ? getDepartment(departmentId) : undefined;
    if (!targetDept) { res.status(400).json({ error: 'Valid target departmentId is required.' }); return; }
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    if (!canAccessRequest(user, item)) { res.status(403).json({ error: 'Forbidden: request belongs to another department.' }); return; }

    const now = new Date().toISOString();
    const newStaff = store.state.users.find((u) => u.role === 'staff' && u.departmentId === targetDept.id);
    item.assignedDepartmentId = targetDept.id;
    item.assignedGroup = targetDept.assignmentGroup;
    item.assignedStaffId = newStaff?.id;
    item.assignedStaffName = newStaff?.name;
    if (item.status === 'New') item.status = 'Assigned';
    item.updatedAt = now;
    item.timeline.push({
      at: now,
      status: item.status,
      note: `Reassigned to ${targetDept.name} (${targetDept.assignmentGroup})${reason?.trim() ? `: ${reason.trim()}` : ''}`,
      actor: user.name,
      actorRole: user.role,
      kind: 'reassigned',
      visibility: 'public',
    });

    notifyDepartmentStaff(store.state, targetDept.id, {
      requestId: item.id,
      type: 'request_assigned',
      title: `Reassigned request: ${item.id}`,
      message: `${item.id} was reassigned to ${targetDept.name} by ${user.name}.`,
      createdAt: now,
    });
    if (item.studentId) {
      pushNotification(store.state, {
        recipientUserId: item.studentId,
        requestId: item.id,
        departmentId: targetDept.id,
        type: 'status_changed',
        title: `Request ${item.id} reassigned`,
        message: `Your request has been transferred to ${targetDept.name}.`,
        createdAt: now,
      });
    }
    if (snow.isConfigured()) await snow.syncRequest(item);
    store.save();
    res.json({ request: item });
  });

  app.post('/api/requests/:id/resolve', requireAuth, requireRole('staff', 'admin'), async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { resolutionNotes } = req.body as { resolutionNotes?: string };
    if (!resolutionNotes?.trim()) { res.status(400).json({ error: 'Resolution notes are required.' }); return; }
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    if (!canAccessRequest(user, item)) { res.status(403).json({ error: 'Forbidden: request belongs to another department.' }); return; }

    const now = new Date().toISOString();
    if (!item.acknowledgedAt) item.acknowledgedAt = now;
    item.status = 'Resolved';
    item.resolvedAt = now;
    item.resolutionNotes = resolutionNotes.trim();
    item.isOverdue = false;
    item.updatedAt = now;
    item.timeline.push({
      at: now,
      status: 'Resolved',
      note: resolutionNotes.trim(),
      actor: user.name,
      actorRole: user.role,
      kind: 'resolved',
      visibility: 'public',
    });

    if (item.studentId) {
      pushNotification(store.state, {
        recipientUserId: item.studentId,
        requestId: item.id,
        departmentId: getEffectiveDepartmentId(item),
        type: 'request_resolved',
        title: `Request ${item.id} resolved`,
        message: `${resolutionNotes.trim()} You can share feedback from your dashboard.`,
        createdAt: now,
      });
    }
    if (snow.isConfigured()) await snow.syncRequest(item);
    store.save();
    res.json({ request: item });
  });

  app.post('/api/requests/:id/escalate', requireAuth, requireRole('staff', 'admin'), async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { reason } = req.body as { reason?: string };
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    if (!canAccessRequest(user, item)) { res.status(403).json({ error: 'Forbidden.' }); return; }

    const now = new Date().toISOString();
    const deptId = getEffectiveDepartmentId(item);
    item.status = 'Escalated';
    item.escalationLevel = (item.escalationLevel ?? 0) + 1;
    item.escalatedAt = now;
    item.updatedAt = now;
    item.timeline.push({
      at: now,
      status: 'Escalated',
      note: reason?.trim() || `Manually escalated by ${user.name}`,
      actor: user.name,
      actorRole: user.role,
      kind: 'escalated',
      visibility: 'public',
    });

    notifyAdmins(store.state, {
      requestId: item.id,
      departmentId: deptId,
      type: 'request_escalated',
      title: `Escalated: ${item.id}`,
      message: reason?.trim() || `${item.id} escalated by ${user.name}.`,
      createdAt: now,
    });
    if (item.studentId) {
      pushNotification(store.state, {
        recipientUserId: item.studentId,
        requestId: item.id,
        departmentId: deptId,
        type: 'request_escalated',
        title: `Request ${item.id} escalated`,
        message: 'Your request has been escalated for supervisor review.',
        createdAt: now,
      });
    }
    if (snow.isConfigured()) await snow.syncRequest(item);
    store.save();
    res.json({ request: item });
  });

  app.post('/api/requests/:id/feedback', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { rating, comment } = req.body as { rating?: number; comment?: string };
    if (!rating || rating < 1 || rating > 5) { res.status(400).json({ error: 'Rating from 1 to 5 is required.' }); return; }
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    if (item.studentId !== user.id) { res.status(403).json({ error: 'Forbidden: you can only rate your own requests.' }); return; }
    if (item.status !== 'Resolved' && item.status !== 'Closed') {
      res.status(400).json({ error: 'Feedback can only be submitted after resolution.' });
      return;
    }

    const now = new Date().toISOString();
    item.feedback = { rating, comment: (comment || '').trim(), submittedAt: now };
    item.updatedAt = now;
    item.timeline.push({
      at: now,
      status: item.status,
      note: `Student submitted feedback (${rating}/5)${comment?.trim() ? `: "${comment.trim()}"` : ''}`,
      actor: user.name,
      actorRole: 'student',
      kind: 'feedback',
      visibility: 'public',
    });
    store.save();
    res.json({ request: sanitizeRequestForUser(user, item) });
  });

  // --- Notifications ---
  app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const evalRes = evaluateSlaAndEscalations(store.state);
    if (evalRes.escalatedNow.length > 0) store.save();

    const list = store.state.notifications
      .filter((n) => n.recipientUserId === req.user!.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({
      notifications: list,
      unreadCount: list.filter((n) => !n.read).length,
      channelNotice: 'Simulated in-app notifications (external email/SMS delivery is not configured in local demo mode).',
    });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    const n = store.state.notifications.find((x) => x.id === req.params.id);
    if (!n) { res.status(404).json({ error: 'Notification not found.' }); return; }
    if (n.recipientUserId !== req.user!.id) { res.status(403).json({ error: 'Forbidden.' }); return; }
    n.read = true;
    store.save();
    res.json({ notification: n });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
    for (const n of store.state.notifications) {
      if (n.recipientUserId === req.user!.id) n.read = true;
    }
    store.save();
    res.json({ ok: true });
  });

  // --- SLA Management ---
  app.get('/api/sla/rules', requireAuth, (_req, res) => {
    res.json({ rules: store.state.slaRules });
  });

  app.put('/api/sla/rules', requireAuth, requireRole('admin'), (req, res) => {
    const { rules } = req.body as { rules?: SlaRule[] };
    if (!Array.isArray(rules) || rules.length === 0) {
      res.status(400).json({ error: 'SLA rules array is required.' });
      return;
    }
    for (const r of rules) {
      if (!PRIORITIES.includes(r.priority) || r.responseTargetMinutes <= 0 || r.resolutionTargetMinutes <= 0) {
        res.status(400).json({ error: `Invalid SLA rule for ${r.priority}.` });
        return;
      }
    }
    store.state.slaRules = rules;
    refreshAllSlaDeadlines(store.state.requests, rules);
    evaluateSlaAndEscalations(store.state);
    store.save();
    res.json({ rules: store.state.slaRules });
  });

  app.post('/api/sla/evaluate', requireAuth, requireRole('staff', 'admin'), (_req, res) => {
    const result = evaluateSlaAndEscalations(store.state);
    store.save();
    res.json(result);
  });

  // --- Admin Analytics ---
  app.get('/api/analytics', requireAuth, requireRole('admin'), (_req, res) => {
    const evalRes = evaluateSlaAndEscalations(store.state);
    if (evalRes.escalatedNow.length > 0) store.save();
    res.json(computeAdminAnalytics(store.state));
  });

  // --- ServiceNow Integration Readiness ---
  app.get('/api/servicenow/status', requireAuth, requireRole('staff', 'admin'), (_req, res) => {
    res.json(snow.getStatus(store.state.requests));
  });

  app.get('/api/servicenow/preview/:id', requireAuth, requireRole('staff', 'admin'), (req: AuthenticatedRequest, res) => {
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    if (!canAccessRequest(req.user!, item)) { res.status(403).json({ error: 'Forbidden.' }); return; }
    res.json({
      mode: snow.isConfigured() ? 'connected' : 'local-demo',
      ...snow.previewPayload(item),
    });
  });

  app.post('/api/servicenow/sync/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const item = store.state.requests.find((r) => r.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Request not found.' }); return; }
    const result = await snow.syncRequest(item);
    store.save();
    res.json({ ...result, request: item });
  });

  // Serve built frontend if present (production mode)
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) { next(); return; }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, store, snow, config };
}
