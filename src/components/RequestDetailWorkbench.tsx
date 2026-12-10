import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { departments, getDepartment } from '../data/departments';
import { requestActions } from '../services/requests/repository';
import { REQUEST_STATUSES, type RequestStatus, type SupportRequest } from '../types';
import { PriorityBadge, StatusBadge } from './Badges';
import { IconAlert, IconCheck, IconClock, IconLock, IconPin, IconSend, IconShield, IconStar } from './Icons';
import { useToast } from './Toast';

interface Props {
  request: SupportRequest;
  onUpdated: (req: SupportRequest) => void;
  onClose?: () => void;
}

export function formatRelativeDue(dueIso?: string, resolved?: boolean) {
  if (!dueIso) return '—';
  if (resolved) return 'Completed';
  const diffMin = Math.round((new Date(dueIso).getTime() - Date.now()) / 60_000);
  if (diffMin < 0) return `Overdue by ${Math.abs(diffMin)}m`;
  if (diffMin < 60) return `Due in ${diffMin}m`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return `Due in ${h}h ${m}m`;
}

export default function RequestDetailWorkbench({ request, onUpdated, onClose }: Props) {
  const { user } = useAuth();
  const { refresh: refreshNotifications } = useNotifications();
  const toast = useToast();

  const [busy, setBusy] = useState(false);
  const [updateMsg, setUpdateMsg] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [nextStatus, setNextStatus] = useState<RequestStatus>(request.status);
  const [reassignDept, setReassignDept] = useState(request.assignedDepartmentId || request.triage.departmentId);
  const [reassignReason, setReassignReason] = useState('');
  const [escalateReason, setEscalateReason] = useState('');
  const [rating, setRating] = useState(5);
  const [fbComment, setFbComment] = useState('');

  useEffect(() => {
    setNextStatus(request.status);
    setReassignDept(request.assignedDepartmentId || request.triage.departmentId);
  }, [request.id, request.status, request.assignedDepartmentId, request.triage.departmentId]);

  const deptId = request.assignedDepartmentId || request.triage.departmentId;
  const dept = getDepartment(deptId);
  const isStaffOrAdmin = user?.role === 'staff' || user?.role === 'admin';
  const isResolved = request.status === 'Resolved' || request.status === 'Closed';

  const run = async (fn: () => Promise<SupportRequest>, msg: string) => {
    setBusy(true);
    try {
      const updated = await fn();
      onUpdated(updated);
      void refreshNotifications();
      toast(msg);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workbench-card">
      <div className="wb-head">
        <div>
          <div className="wb-id-row">
            <strong className="mono">{request.id}</strong>
            <PriorityBadge priority={request.triage.priority} />
            <StatusBadge status={request.status} />
            {request.isOverdue && <span className="badge p-urgent"><IconAlert /> Overdue SLA</span>}
            {(request.escalationLevel ?? 0) > 0 && <span className="badge s-escalated">Escalation L{request.escalationLevel}</span>}
          </div>
          <h2>{request.triage.category}</h2>
          <p className="muted">
            Submitted by <b>{request.studentName}</b>
            {request.studentRollNo ? ` (${request.studentRollNo})` : ''} · {new Date(request.createdAt).toLocaleString()}
          </p>
        </div>
        <div className="wb-head-actions">
          <Link className="secondary sm" to={`/map?dept=${deptId}`}><IconPin /> Campus Map</Link>
          {onClose && <button type="button" className="secondary sm" onClick={onClose}>Close</button>}
        </div>
      </div>

      {request.triage.safetyNotice && (
        <div className="safety"><IconShield /><span>{request.triage.safetyNotice}</span></div>
      )}

      <div className="wb-section">
        <h3>Student Issue Description</h3>
        <p className="issue-quote">{request.message}</p>
      </div>

      <div className="wb-meta-grid">
        <div className="meta-box">
          <small>Assigned Department</small>
          <b>{dept?.name ?? deptId}</b>
          <span>{request.assignedGroup || dept?.assignmentGroup} · {dept?.room}</span>
        </div>
        <div className="meta-box">
          <small>Assigned Staff</small>
          <b>{request.assignedStaffName || dept?.staffRole || 'Pending'}</b>
          <span>Hours: {dept?.hours}</span>
        </div>
        <div className="meta-box">
          <small>Response SLA</small>
          <b>{request.acknowledgedAt ? 'Acknowledged' : formatRelativeDue(request.slaResponseDueAt, isResolved)}</b>
          <span>{request.acknowledgedAt ? new Date(request.acknowledgedAt).toLocaleTimeString() : request.slaResponseDueAt ? `Target: ${new Date(request.slaResponseDueAt).toLocaleTimeString()}` : '—'}</span>
        </div>
        <div className="meta-box">
          <small>Resolution SLA</small>
          <b>{isResolved ? 'Resolved' : formatRelativeDue(request.slaResolutionDueAt, isResolved)}</b>
          <span>{request.resolvedAt ? new Date(request.resolvedAt).toLocaleString() : request.slaResolutionDueAt ? `Target: ${new Date(request.slaResolutionDueAt).toLocaleString()}` : '—'}</span>
        </div>
      </div>

      {request.resolutionNotes && (
        <div className="wb-resolution">
          <strong><IconCheck /> Resolution Summary</strong>
          <p>{request.resolutionNotes}</p>
        </div>
      )}

      {/* Staff & Admin Actions */}
      {isStaffOrAdmin && (
        <div className="wb-actions-panel">
          <div className="wb-actions-head">
            <h3>Staff &amp; Management Actions</h3>
            {!request.acknowledgedAt && !isResolved && (
              <button
                type="button"
                className="primary sm"
                disabled={busy}
                onClick={() => void run(() => requestActions.acknowledge(request.id), `${request.id} acknowledged`)}
              >
                <IconCheck /> Acknowledge Request
              </button>
            )}
          </div>

          <div className="action-grid">
            <div className="action-box">
              <label>Update Status</label>
              <div className="inline-row">
                <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as RequestStatus)}>
                  {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <button
                  type="button"
                  className="secondary sm"
                  disabled={busy}
                  onClick={() => void run(() => requestActions.updateStatus(request.id, nextStatus), `Status updated to ${nextStatus}`)}
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="action-box">
              <label>Reassign Department</label>
              <div className="inline-row">
                <select value={reassignDept} onChange={(e) => setReassignDept(e.target.value)}>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <button
                  type="button"
                  className="secondary sm"
                  disabled={busy || reassignDept === deptId}
                  onClick={() => {
                    void run(() => requestActions.reassign(request.id, reassignDept, reassignReason), `Reassigned to ${getDepartment(reassignDept)?.name}`);
                    setReassignReason('');
                  }}
                >
                  Reassign
                </button>
              </div>
              <input
                value={reassignReason}
                onChange={(e) => setReassignReason(e.target.value)}
                placeholder="Optional reassignment reason…"
              />
            </div>
          </div>

          <div className="action-grid">
            <form
              className="action-box"
              onSubmit={(e) => {
                e.preventDefault();
                if (!updateMsg.trim()) return;
                void run(() => requestActions.sendUpdate(request.id, updateMsg), 'Update sent to student');
                setUpdateMsg('');
              }}
            >
              <label>Send Update to Student (Public)</label>
              <div className="inline-row">
                <input value={updateMsg} onChange={(e) => setUpdateMsg(e.target.value)} placeholder="Visible to student & triggers notification…" />
                <button type="submit" className="secondary sm" disabled={busy || !updateMsg.trim()}><IconSend /> Send</button>
              </div>
            </form>

            <form
              className="action-box"
              onSubmit={(e) => {
                e.preventDefault();
                if (!internalNote.trim()) return;
                void run(() => requestActions.addInternalNote(request.id, internalNote), 'Internal note saved');
                setInternalNote('');
              }}
            >
              <label><IconLock /> Add Internal Staff Note (Hidden from Student)</label>
              <div className="inline-row">
                <input value={internalNote} onChange={(e) => setInternalNote(e.target.value)} placeholder="Private investigation / handoff note…" />
                <button type="submit" className="secondary sm" disabled={busy || !internalNote.trim()}>Save Note</button>
              </div>
            </form>
          </div>

          {!isResolved && (
            <div className="action-grid">
              <form
                className="action-box"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!resolutionNotes.trim()) return;
                  void run(() => requestActions.resolve(request.id, resolutionNotes), `${request.id} marked Resolved`);
                  setResolutionNotes('');
                }}
              >
                <label>Resolve Request</label>
                <div className="inline-row">
                  <input value={resolutionNotes} onChange={(e) => setResolutionNotes(e.target.value)} placeholder="Enter resolution summary for student…" />
                  <button type="submit" className="primary sm" disabled={busy || !resolutionNotes.trim()}>Resolve</button>
                </div>
              </form>

              <form
                className="action-box"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(() => requestActions.escalate(request.id, escalateReason), `${request.id} escalated`);
                  setEscalateReason('');
                }}
              >
                <label>Manual Escalation</label>
                <div className="inline-row">
                  <input value={escalateReason} onChange={(e) => setEscalateReason(e.target.value)} placeholder="Reason for supervisor escalation…" />
                  <button type="submit" className="secondary sm danger-btn" disabled={busy}>Escalate</button>
                </div>
              </form>
            </div>
          )}

          {request.internalNotes && request.internalNotes.length > 0 && (
            <div className="internal-notes-list">
              <h4><IconLock /> Internal Staff Notes ({request.internalNotes.length})</h4>
              {request.internalNotes.map((n) => (
                <div key={n.id} className="internal-note-item">
                  <b>{n.authorName}</b> · <time>{new Date(n.at).toLocaleString()}</time>
                  <p>{n.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Student Feedback after Resolution */}
      {user?.role === 'student' && isResolved && (
        <div className="wb-feedback">
          {request.feedback ? (
            <div className="feedback-done">
              <strong>Your Feedback ({request.feedback.rating}/5)</strong>
              <div className="stars">{[1, 2, 3, 4, 5].map((n) => <IconStar key={n} filled={n <= request.feedback!.rating} />)}</div>
              {request.feedback.comment && <p>“{request.feedback.comment}”</p>}
            </div>
          ) : (
            <form
              className="feedback-form"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => requestActions.submitFeedback(request.id, rating, fbComment), 'Thank you for your feedback!');
              }}
            >
              <strong>Rate this resolution</strong>
              <div className="star-picker">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className={`star-btn${n <= rating ? ' on' : ''}`} onClick={() => setRating(n)} aria-label={`Rate ${n} stars`}>
                    <IconStar filled={n <= rating} />
                  </button>
                ))}
              </div>
              <div className="inline-row">
                <input value={fbComment} onChange={(e) => setFbComment(e.target.value)} placeholder="Share optional feedback on the support experience…" />
                <button type="submit" className="primary sm" disabled={busy}>Submit Feedback</button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Timeline */}
      <div className="wb-section">
        <h3><IconClock /> Activity Timeline</h3>
        <ol className="timeline">
          {request.timeline.map((t, i) => (
            <li key={i} className={t.visibility === 'internal' ? 'tl-internal' : ''}>
              <div className="tl-top">
                <b>{t.status}</b>
                {t.visibility === 'internal' && <span className="chip">Internal</span>}
                <span className="muted">by {t.actor}</span>
                <time>{new Date(t.at).toLocaleString()}</time>
              </div>
              <p>{t.note}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
