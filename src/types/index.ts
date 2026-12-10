export type Priority = 'Low' | 'Medium' | 'High' | 'Urgent';
export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Urgent'];

export type RequestStatus = 'New' | 'Assigned' | 'In Progress' | 'Escalated' | 'Resolved' | 'Closed';
export const REQUEST_STATUSES: RequestStatus[] = ['New', 'Assigned', 'In Progress', 'Escalated', 'Resolved', 'Closed'];

export type UserRole = 'student' | 'staff' | 'admin';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  avatarInitials: string;
  /** Student fields */
  rollNo?: string;
  program?: string;
  semester?: string;
  /** Staff fields */
  departmentId?: string;
  assignmentGroup?: string;
}

export interface Department {
  id: string;
  name: string;
  /** Resolved against campus building data in Smart Campus Map. */
  buildingId: string;
  floor: number;
  room: string;
  hours: string;
  staffRole: string;
  services: string[];
  /** Optional; show only when configured (never invent contact details). */
  contact?: string;
  /** ServiceNow mapping: sys_user_group name / sys_id placeholder. */
  assignmentGroup: string;
}

export interface CategoryDef {
  id: string;
  label: string;
  departmentId: string;
  keywords: Record<string, number>;
  /** Multilingual/transliterated phrases and synonyms */
  synonyms?: Record<string, number>;
}

export interface TriageResult {
  categoryId: string;
  category: string;
  departmentId: string;
  assignmentGroup?: string;
  priority: Priority;
  confidence: number;
  summary: string;
  reason?: string;
  recommendedAction?: string;
  signals: string[];
  autoEscalate: boolean;
  needsClarification?: boolean;
  clarifyingQuestions?: string[];
  humanHandoffRecommended?: boolean;
  detectedLanguage?: string;
  safetyNotice?: string;
  provider: string;
}

export interface TimelineEvent {
  at: string;
  status: RequestStatus;
  note: string;
  actor: string;
  actorRole?: UserRole | 'system';
  kind?: 'created' | 'assigned' | 'acknowledged' | 'status' | 'note' | 'update' | 'escalated' | 'reassigned' | 'resolved' | 'feedback';
  visibility?: 'public' | 'internal';
}

export interface InternalNote {
  id: string;
  at: string;
  authorId: string;
  authorName: string;
  text: string;
}

export interface RequestFeedback {
  rating: number;
  comment: string;
  submittedAt: string;
}

export interface ServiceNowSyncInfo {
  synced: boolean;
  mode: 'local-demo' | 'connected';
  table: string;
  sysId?: string;
  number?: string;
  lastSyncedAt?: string;
  lastError?: string;
}

export interface SupportRequest {
  id: string;
  studentId?: string;
  studentName: string;
  studentEmail?: string;
  studentRollNo?: string;
  message: string;
  triage: TriageResult;
  assignedDepartmentId?: string;
  assignedGroup?: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  internalNotes?: InternalNote[];
  feedback?: RequestFeedback;
  slaResponseDueAt?: string;
  slaResolutionDueAt?: string;
  isOverdue?: boolean;
  escalationLevel?: number;
  escalatedAt?: string;
  timeline: TimelineEvent[];
  /** Populated once synced to ServiceNow (e.g. INC0010001 / u_student_request). */
  externalRef?: string;
  serviceNow?: ServiceNowSyncInfo;
}

export interface AgentActionPayload {
  kind: 'location' | 'route' | 'building' | 'requests' | 'knowledge';
  title: string;
  departmentId?: string;
  buildingId?: string;
  fromBuildingId?: string;
  distanceMeters?: number;
  durationSeconds?: number;
  steps?: string[];
  requests?: SupportRequest[];
  facts?: Array<{ label: string; value: string }>;
}

export interface ChatMessage {
  id: string;
  role: 'student' | 'assistant';
  text: string;
  triage?: TriageResult;
  submittedRequestId?: string;
  clarifyingContext?: string;
  toolsUsed?: string[];
  actionCard?: AgentActionPayload;
  createdAt?: string;
}

export type NotificationType =
  | 'request_submitted'
  | 'request_assigned'
  | 'request_acknowledged'
  | 'status_changed'
  | 'staff_update'
  | 'request_resolved'
  | 'request_overdue'
  | 'request_escalated';

export interface AppNotification {
  id: string;
  recipientUserId: string;
  requestId?: string;
  departmentId?: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  /** Explicitly identifies prototype simulated notifications vs external email/SMS */
  channel: 'in-app-simulated';
}

export interface SlaRule {
  priority: Priority;
  responseTargetMinutes: number;
  resolutionTargetMinutes: number;
  escalateTo: 'supervisor' | 'admin';
}

export interface AdminAnalytics {
  totalRequests: number;
  openRequests: number;
  resolvedRequests: number;
  urgentRequests: number;
  overdueRequests: number;
  escalatedRequests: number;
  avgResponseMinutes: number | null;
  avgResolutionMinutes: number | null;
  byDepartment: Array<{ departmentId: string; departmentName: string; total: number; open: number; overdue: number; resolved: number }>;
  byCategory: Array<{ category: string; count: number }>;
  dailyTrend: Array<{ label: string; created: number; resolved: number }>;
  byPriority: Array<{ priority: Priority; count: number }>;
  byStatus: Array<{ status: RequestStatus; count: number }>;
  staffWorkload: Array<{
    staffId: string;
    staffName: string;
    departmentId: string;
    departmentName: string;
    assignedOpen: number;
    urgentOpen: number;
    overdue: number;
    resolved: number;
  }>;
  recentActivity: Array<{ requestId: string; category: string; departmentId: string; event: TimelineEvent }>;
}

export interface ServiceNowStatus {
  mode: 'local-demo' | 'connected';
  configured: boolean;
  instanceUrlConfigured: boolean;
  tableName: string;
  authMethod: 'none' | 'basic' | 'oauth';
  syncedCount: number;
  lastCheckedAt: string;
  notice: string;
  fieldMappings: Array<{ localField: string; serviceNowField: string; notes: string }>;
  priorityMappings: Array<{ local: Priority; snowValue: string; snowLabel: string }>;
  stateMappings: Array<{ local: RequestStatus; snowState: string; snowLabel: string }>;
  flowBlueprints: Array<{ id: string; name: string; trigger: string; actions: string[]; status: 'ready-for-import' | 'active' }>;
}
