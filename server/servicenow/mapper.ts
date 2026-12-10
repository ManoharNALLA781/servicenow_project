import { getDepartment } from '../../src/data/departments';
import type { Priority, RequestStatus, SupportRequest } from '../../src/types';

export const PRIORITY_TO_SERVICENOW: Record<Priority, { value: string; label: string }> = {
  Urgent: { value: '1', label: '1 - Critical' },
  High: { value: '2', label: '2 - High' },
  Medium: { value: '3', label: '3 - Moderate' },
  Low: { value: '4', label: '4 - Low' },
};

export const STATUS_TO_SERVICENOW: Record<RequestStatus, { state: string; label: string }> = {
  New: { state: '1', label: 'New' },
  Assigned: { state: '2', label: 'In Progress / Assigned' },
  'In Progress': { state: '2', label: 'In Progress' },
  Escalated: { state: '2', label: 'In Progress (Escalated)' },
  Resolved: { state: '6', label: 'Resolved' },
  Closed: { state: '7', label: 'Closed' },
};

export const FIELD_MAPPINGS = [
  { localField: 'id', serviceNowField: 'correlation_id / u_local_id', notes: 'Preserves STU-YYYY-XXXX reference in ServiceNow' },
  { localField: 'studentEmail / studentRollNo', serviceNowField: 'caller_id / u_student_id', notes: 'Matched against sys_user record' },
  { localField: 'triage.category', serviceNowField: 'category', notes: 'Triage classification category' },
  { localField: 'assignedGroup', serviceNowField: 'assignment_group', notes: 'Mapped to ServiceNow sys_user_group' },
  { localField: 'triage.priority', serviceNowField: 'priority', notes: '1=Urgent, 2=High, 3=Medium, 4=Low' },
  { localField: 'status', serviceNowField: 'state', notes: '1=New, 2=In Progress, 6=Resolved, 7=Closed' },
  { localField: 'triage.summary', serviceNowField: 'short_description', notes: 'Concise AI summary' },
  { localField: 'message', serviceNowField: 'description', notes: 'Original natural-language student problem' },
  { localField: 'resolutionNotes', serviceNowField: 'close_notes', notes: 'Populated when staff resolves ticket' },
  { localField: 'escalationLevel', serviceNowField: 'escalation', notes: 'Synced on SLA breach or urgent safety override' },
];

export const FLOW_BLUEPRINTS = [
  {
    id: 'flow-auto-route',
    name: 'CampusAssist AI Auto-Assignment Flow',
    trigger: 'Record Created on u_student_request (or incident)',
    actions: [
      'Invoke Now Assist / External Triage Webhook if u_triage_confidence < threshold',
      'Look up sys_user_group by u_assignment_group',
      'Set assignment_group & priority, send In-App / Email Notification to Student',
    ],
    status: 'ready-for-import' as const,
  },
  {
    id: 'flow-sla-escalate',
    name: 'Priority SLA Breach & Supervisor Escalation',
    trigger: 'SLA Percentage Timer reaches 100% (Response / Resolution)',
    actions: [
      'Update escalation field and log Work Note',
      'Notify Assignment Group Manager & Dean of Student Services',
      'Sync escalation event back via Webhook / Scripted REST API',
    ],
    status: 'ready-for-import' as const,
  },
  {
    id: 'flow-safety-handoff',
    name: 'Urgent Safety & Wellbeing Human Handoff',
    trigger: 'u_safety_flag = true OR priority = 1 (Critical)',
    actions: [
      'Immediately assign to Security Desk or Wellness Desk on-call responder',
      'Bypass automated queues and alert Campus Security Control Room',
      'Require human acknowledgement within 15 minutes',
    ],
    status: 'ready-for-import' as const,
  },
];

export function mapRequestToServiceNow(req: SupportRequest, tableName: string) {
  const deptId = req.assignedDepartmentId || req.triage.departmentId;
  const dept = getDepartment(deptId);
  const prio = PRIORITY_TO_SERVICENOW[req.triage.priority];
  const st = STATUS_TO_SERVICENOW[req.status];

  return {
    table: tableName,
    payload: {
      correlation_id: req.id,
      short_description: req.triage.summary,
      description: req.message,
      category: req.triage.category,
      priority: prio.value,
      state: st.state,
      assignment_group: req.assignedGroup || dept?.assignmentGroup || 'Student Affairs Desk',
      caller_id: req.studentEmail || req.studentName,
      u_student_roll_no: req.studentRollNo || '',
      u_department_id: deptId,
      u_ai_confidence: req.triage.confidence,
      u_ai_provider: req.triage.provider,
      escalation: req.escalationLevel ?? 0,
      close_notes: req.resolutionNotes || '',
    },
  };
}
