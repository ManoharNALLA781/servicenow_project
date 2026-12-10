import type { Priority, SlaRule, SupportRequest } from '../src/types';
import { getEffectiveDepartmentId } from './auth';
import { notifyAdmins, notifyDepartmentStaff, pushNotification } from './notifications';
import type { DatabaseSchema } from './seed';

export function computeSlaDeadlines(priority: Priority, createdAtIso: string, rules: SlaRule[]) {
  const rule = rules.find((r) => r.priority === priority) ?? rules[rules.length - 1];
  const base = new Date(createdAtIso).getTime();
  return {
    slaResponseDueAt: new Date(base + rule.responseTargetMinutes * 60_000).toISOString(),
    slaResolutionDueAt: new Date(base + rule.resolutionTargetMinutes * 60_000).toISOString(),
  };
}

/** Evaluates overdue & escalation state strictly from persisted timestamps (no volatile timers). */
export function evaluateSlaAndEscalations(db: DatabaseSchema, now = new Date()): { overdueCount: number; escalatedNow: string[] } {
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const escalatedNow: string[] = [];
  let overdueCount = 0;

  for (const req of db.requests) {
    if (req.status === 'Resolved' || req.status === 'Closed') {
      if (req.isOverdue) req.isOverdue = false;
      continue;
    }

    const respDueMs = req.slaResponseDueAt ? new Date(req.slaResponseDueAt).getTime() : Infinity;
    const resDueMs = req.slaResolutionDueAt ? new Date(req.slaResolutionDueAt).getTime() : Infinity;

    const responseBreached = !req.acknowledgedAt && nowMs > respDueMs;
    const resolutionBreached = nowMs > resDueMs;
    const isOverdue = responseBreached || resolutionBreached;

    if (isOverdue) {
      overdueCount += 1;
      const wasOverdue = Boolean(req.isOverdue);
      req.isOverdue = true;

      // Escalate automatically on first overdue breach if not already escalated at level >= 1
      const currentLevel = req.escalationLevel ?? 0;
      if (!wasOverdue || (req.status !== 'Escalated' && currentLevel === 0)) {
        const deptId = getEffectiveDepartmentId(req);
        const breachReason = responseBreached
          ? 'Response SLA target exceeded without staff acknowledgement'
          : 'Resolution SLA target exceeded';

        req.status = 'Escalated';
        req.escalationLevel = Math.max(1, currentLevel + 1);
        req.escalatedAt = nowIso;
        req.updatedAt = nowIso;
        req.timeline.push({
          at: nowIso,
          status: 'Escalated',
          note: `${breachReason} — automatically escalated to supervisor & College Admin.`,
          actor: 'SLA Escalation Engine',
          actorRole: 'system',
          kind: 'escalated',
          visibility: 'public',
        });

        notifyDepartmentStaff(db, deptId, {
          requestId: req.id,
          type: 'request_overdue',
          title: `Overdue SLA alert: ${req.id}`,
          message: `${req.id} (${req.triage.priority}) breached SLA and has been escalated.`,
          createdAt: nowIso,
        });
        notifyAdmins(db, {
          requestId: req.id,
          departmentId: deptId,
          type: 'request_escalated',
          title: `SLA escalation: ${req.id}`,
          message: `${req.id} (${req.triage.category}) breached SLA: ${breachReason}.`,
          createdAt: nowIso,
        });
        if (req.studentId) {
          pushNotification(db, {
            recipientUserId: req.studentId,
            requestId: req.id,
            departmentId: deptId,
            type: 'request_escalated',
            title: `Request ${req.id} escalated for priority attention`,
            message: 'Your request exceeded its response target and has been escalated to a supervisor.',
            createdAt: nowIso,
          });
        }
        escalatedNow.push(req.id);
      }
    }
  }

  return { overdueCount, escalatedNow };
}

export function refreshAllSlaDeadlines(requests: SupportRequest[], rules: SlaRule[]) {
  for (const r of requests) {
    if (r.status === 'Resolved' || r.status === 'Closed') continue;
    const d = computeSlaDeadlines(r.triage.priority, r.createdAt, rules);
    r.slaResponseDueAt = d.slaResponseDueAt;
    r.slaResolutionDueAt = d.slaResolutionDueAt;
  }
}
