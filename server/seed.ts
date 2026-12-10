import type { AppNotification, SlaRule, SupportRequest, UserAccount } from '../src/types';
import type { Building } from '../src/types/campus';
import { classifyText } from '../src/services/triage/engine';

export interface StoredUser extends UserAccount {
  password: string; // Demo-only plaintext/hash stand-in for local demo auth
}

export type BuildingOverride = Partial<Pick<Building, 'name' | 'shortName' | 'description' | 'openHours' | 'services' | 'accessibility'>>;

export interface DatabaseSchema {
  users: StoredUser[];
  slaRules: SlaRule[];
  requests: SupportRequest[];
  notifications: AppNotification[];
  buildingOverrides?: Record<string, BuildingOverride>;
}

export const DEMO_USERS: StoredUser[] = [
  {
    id: 'stu-1',
    name: 'Aarav Sharma',
    email: 'aarav.sharma@campus.edu',
    password: 'demo123',
    role: 'student',
    title: 'B.Tech Computer Science · Sem 6',
    avatarInitials: 'AS',
    rollNo: 'SAMPLE-001',
    program: 'B.Tech Computer Science',
    semester: 'Semester 6',
  },
  {
    id: 'stu-2',
    name: 'Priya Nair',
    email: 'priya.nair@campus.edu',
    password: 'demo123',
    role: 'student',
    title: 'MBA Finance · Sem 2',
    avatarInitials: 'PN',
    rollNo: 'SAMPLE-002',
    program: 'MBA Finance',
    semester: 'Semester 2',
  },
  {
    id: 'staff-scholarship',
    name: 'Meera Iyer',
    email: 'scholarship.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'Scholarship Officer',
    avatarInitials: 'MI',
    departmentId: 'scholarship',
    assignmentGroup: 'Scholarship Desk',
  },
  {
    id: 'staff-it',
    name: 'Rohan Verma',
    email: 'it.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'IT Support Engineer',
    avatarInitials: 'RV',
    departmentId: 'it',
    assignmentGroup: 'IT Service Desk',
  },
  {
    id: 'staff-exam',
    name: 'Dr. Kavita Rao',
    email: 'exam.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'Exam Coordinator',
    avatarInitials: 'KR',
    departmentId: 'exam',
    assignmentGroup: 'Examination Desk',
  },
  {
    id: 'staff-finance',
    name: 'Suresh Kulkarni',
    email: 'finance.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'Accounts Executive',
    avatarInitials: 'SK',
    departmentId: 'finance',
    assignmentGroup: 'Accounts Desk',
  },
  {
    id: 'staff-hostel',
    name: 'Vikram Singh',
    email: 'hostel.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'Hostel Warden',
    avatarInitials: 'VS',
    departmentId: 'hostel',
    assignmentGroup: 'Hostel Desk',
  },
  {
    id: 'staff-security',
    name: 'Capt. Arjun Menon',
    email: 'security.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'Security Officer',
    avatarInitials: 'AM',
    departmentId: 'security',
    assignmentGroup: 'Security Desk',
  },
  {
    id: 'staff-wellness',
    name: 'Dr. Ananya Sen',
    email: 'wellness.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'Student Counsellor',
    avatarInitials: 'AS',
    departmentId: 'wellness',
    assignmentGroup: 'Wellness Desk',
  },
  {
    id: 'staff-transport',
    name: 'Rajesh Patel',
    email: 'transport.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'Transport Coordinator',
    avatarInitials: 'RP',
    departmentId: 'transport',
    assignmentGroup: 'Transport Desk',
  },
  {
    id: 'staff-academics',
    name: 'Prof. Neha Gupta',
    email: 'academics.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'Academic Coordinator',
    avatarInitials: 'NG',
    departmentId: 'academics',
    assignmentGroup: 'Academic Desk',
  },
  {
    id: 'staff-helpdesk',
    name: 'Sunita Joshi',
    email: 'helpdesk.staff@campus.edu',
    password: 'demo123',
    role: 'staff',
    title: 'Student Affairs Executive',
    avatarInitials: 'SJ',
    departmentId: 'helpdesk',
    assignmentGroup: 'Student Affairs Desk',
  },
  {
    id: 'admin-1',
    name: 'Dr. R. Krishnan',
    email: 'admin@campus.edu',
    password: 'demo123',
    role: 'admin',
    title: 'Dean of Student Services · Admin',
    avatarInitials: 'RK',
  },
];

export const DEFAULT_SLA_RULES: SlaRule[] = [
  { priority: 'Urgent', responseTargetMinutes: 15, resolutionTargetMinutes: 120, escalateTo: 'admin' },
  { priority: 'High', responseTargetMinutes: 60, resolutionTargetMinutes: 480, escalateTo: 'supervisor' },
  { priority: 'Medium', responseTargetMinutes: 240, resolutionTargetMinutes: 1440, escalateTo: 'supervisor' },
  { priority: 'Low', responseTargetMinutes: 480, resolutionTargetMinutes: 4320, escalateTo: 'supervisor' },
];

export function createSeedData(now = new Date()): DatabaseSchema {
  const minsAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();
  const minsFrom = (baseIso: string, m: number) => new Date(new Date(baseIso).getTime() + m * 60_000).toISOString();
  const year = now.getFullYear();

  const t1 = classifyText('My post-matric scholarship disbursement has been pending for weeks and is not credited yet');
  const c1 = minsAgo(320);
  const ack1 = minsFrom(c1, 22);

  const t2 = classifyText('The wifi in my hostel room is disconnecting repeatedly since yesterday');
  const c2 = minsAgo(1600);
  const ack2 = minsFrom(c2, 35);
  const res2 = minsFrom(c2, 210);

  const t3 = classifyText("I can't download my hall ticket and the semester exam is tomorrow morning");
  const c3 = minsAgo(135); // High priority has 60m response SLA -> will trigger persisted SLA overdue & escalation!

  const t4 = classifyText('I was charged twice for my semester tuition fee payment and need a refund');
  const c4 = minsAgo(40);

  const t5 = classifyText('A group near the hostel corridor has been harassing first-year students');
  const c5 = minsAgo(55);

  const t6 = classifyText('Could you help me renew my campus shuttle bus pass for next month? No rush');
  const c6 = minsAgo(2800);
  const ack6 = minsFrom(c6, 120);
  const res6 = minsFrom(c6, 420);

  const requests: SupportRequest[] = [
    {
      id: `STU-${year}-0001`,
      studentId: 'stu-1',
      studentName: 'Aarav Sharma',
      studentEmail: 'aarav.sharma@campus.edu',
      studentRollNo: 'SAMPLE-001',
      message: 'My post-matric scholarship disbursement has been pending for weeks and is not credited yet.',
      triage: { ...t1, priority: 'High' },
      assignedDepartmentId: 'scholarship',
      assignedGroup: 'Scholarship Desk',
      assignedStaffId: 'staff-scholarship',
      assignedStaffName: 'Meera Iyer',
      status: 'In Progress',
      createdAt: c1,
      updatedAt: minsAgo(90),
      acknowledgedAt: ack1,
      slaResponseDueAt: minsFrom(c1, 60),
      slaResolutionDueAt: minsFrom(c1, 480),
      isOverdue: false,
      escalationLevel: 0,
      internalNotes: [
        { id: 'note-1', at: minsAgo(120), authorId: 'staff-scholarship', authorName: 'Meera Iyer', text: 'Verified bank mandate on portal; waiting on treasury batch confirmation.' },
      ],
      timeline: [
        { at: c1, status: 'New', note: 'Request submitted via AI assistant', actor: 'Aarav Sharma', actorRole: 'student', kind: 'created', visibility: 'public' },
        { at: c1, status: 'Assigned', note: 'Auto-assigned to Scholarship Desk (High priority)', actor: 'Triage Engine', actorRole: 'system', kind: 'assigned', visibility: 'public' },
        { at: ack1, status: 'In Progress', note: 'Request acknowledged by Meera Iyer', actor: 'Meera Iyer', actorRole: 'staff', kind: 'acknowledged', visibility: 'public' },
        { at: minsAgo(90), status: 'In Progress', note: 'Treasury batch verification is underway; expected clearance within 24 hours.', actor: 'Meera Iyer', actorRole: 'staff', kind: 'update', visibility: 'public' },
      ],
    },
    {
      id: `STU-${year}-0002`,
      studentId: 'stu-1',
      studentName: 'Aarav Sharma',
      studentEmail: 'aarav.sharma@campus.edu',
      studentRollNo: 'SAMPLE-001',
      message: 'The wifi in my hostel room is disconnecting repeatedly since yesterday.',
      triage: t2,
      assignedDepartmentId: 'it',
      assignedGroup: 'IT Service Desk',
      assignedStaffId: 'staff-it',
      assignedStaffName: 'Rohan Verma',
      status: 'Resolved',
      createdAt: c2,
      updatedAt: res2,
      acknowledgedAt: ack2,
      resolvedAt: res2,
      resolutionNotes: 'Reset floor AP-3B controller and renewed DHCP lease pool for Hostel Block Floor 2.',
      feedback: { rating: 5, comment: 'Fixed quickly and connection is stable now!', submittedAt: minsFrom(res2, 45) },
      slaResponseDueAt: minsFrom(c2, 240),
      slaResolutionDueAt: minsFrom(c2, 1440),
      isOverdue: false,
      escalationLevel: 0,
      timeline: [
        { at: c2, status: 'New', note: 'Request submitted via AI assistant', actor: 'Aarav Sharma', actorRole: 'student', kind: 'created', visibility: 'public' },
        { at: c2, status: 'Assigned', note: 'Auto-assigned to IT Service Desk (Medium priority)', actor: 'Triage Engine', actorRole: 'system', kind: 'assigned', visibility: 'public' },
        { at: ack2, status: 'In Progress', note: 'Acknowledged by IT Support Engineer', actor: 'Rohan Verma', actorRole: 'staff', kind: 'acknowledged', visibility: 'public' },
        { at: res2, status: 'Resolved', note: 'Reset floor AP-3B controller and renewed DHCP lease pool for Hostel Block Floor 2.', actor: 'Rohan Verma', actorRole: 'staff', kind: 'resolved', visibility: 'public' },
        { at: minsFrom(res2, 45), status: 'Resolved', note: 'Student submitted feedback (5/5)', actor: 'Aarav Sharma', actorRole: 'student', kind: 'feedback', visibility: 'public' },
      ],
    },
    {
      id: `STU-${year}-0003`,
      studentId: 'stu-1',
      studentName: 'Aarav Sharma',
      studentEmail: 'aarav.sharma@campus.edu',
      studentRollNo: 'SAMPLE-001',
      message: "I can't download my hall ticket and the semester exam is tomorrow morning.",
      triage: t3,
      assignedDepartmentId: 'exam',
      assignedGroup: 'Examination Desk',
      assignedStaffId: 'staff-exam',
      assignedStaffName: 'Dr. Kavita Rao',
      status: 'Assigned',
      createdAt: c3,
      updatedAt: c3,
      slaResponseDueAt: minsFrom(c3, 60),
      slaResolutionDueAt: minsFrom(c3, 480),
      isOverdue: false,
      escalationLevel: 0,
      timeline: [
        { at: c3, status: 'New', note: 'Request submitted via AI assistant', actor: 'Aarav Sharma', actorRole: 'student', kind: 'created', visibility: 'public' },
        { at: c3, status: 'Assigned', note: 'Auto-assigned to Examination Desk (High priority)', actor: 'Triage Engine', actorRole: 'system', kind: 'assigned', visibility: 'public' },
      ],
    },
    {
      id: `STU-${year}-0004`,
      studentId: 'stu-2',
      studentName: 'Priya Nair',
      studentEmail: 'priya.nair@campus.edu',
      studentRollNo: 'SAMPLE-002',
      message: 'I was charged twice for my semester tuition fee payment and need a refund.',
      triage: t4,
      assignedDepartmentId: 'finance',
      assignedGroup: 'Accounts Desk',
      assignedStaffId: 'staff-finance',
      assignedStaffName: 'Suresh Kulkarni',
      status: 'Assigned',
      createdAt: c4,
      updatedAt: c4,
      slaResponseDueAt: minsFrom(c4, 60),
      slaResolutionDueAt: minsFrom(c4, 480),
      isOverdue: false,
      escalationLevel: 0,
      timeline: [
        { at: c4, status: 'New', note: 'Request submitted via AI assistant', actor: 'Priya Nair', actorRole: 'student', kind: 'created', visibility: 'public' },
        { at: c4, status: 'Assigned', note: 'Auto-assigned to Accounts Desk (High priority)', actor: 'Triage Engine', actorRole: 'system', kind: 'assigned', visibility: 'public' },
      ],
    },
    {
      id: `STU-${year}-0005`,
      studentId: 'stu-2',
      studentName: 'Priya Nair',
      studentEmail: 'priya.nair@campus.edu',
      studentRollNo: 'SAMPLE-002',
      message: 'A group near the hostel corridor has been harassing first-year students.',
      triage: t5,
      assignedDepartmentId: 'security',
      assignedGroup: 'Security Desk',
      assignedStaffId: 'staff-security',
      assignedStaffName: 'Capt. Arjun Menon',
      status: 'Escalated',
      createdAt: c5,
      updatedAt: minsAgo(48),
      acknowledgedAt: minsAgo(48),
      slaResponseDueAt: minsFrom(c5, 15),
      slaResolutionDueAt: minsFrom(c5, 120),
      isOverdue: false,
      escalationLevel: 1,
      escalatedAt: c5,
      internalNotes: [
        { id: 'note-2', at: minsAgo(48), authorId: 'staff-security', authorName: 'Capt. Arjun Menon', text: 'Patrol team dispatched to Hostel Block entrance; Dean notified.' },
      ],
      timeline: [
        { at: c5, status: 'New', note: 'Request submitted via AI assistant', actor: 'Priya Nair', actorRole: 'student', kind: 'created', visibility: 'public' },
        { at: c5, status: 'Assigned', note: 'Auto-assigned to Security Desk (Urgent priority)', actor: 'Triage Engine', actorRole: 'system', kind: 'assigned', visibility: 'public' },
        { at: c5, status: 'Escalated', note: 'Urgent safety priority — escalated immediately for human intervention', actor: 'Triage Engine', actorRole: 'system', kind: 'escalated', visibility: 'public' },
        { at: minsAgo(48), status: 'Escalated', note: 'Security Control Room acknowledged and dispatched campus patrol.', actor: 'Capt. Arjun Menon', actorRole: 'staff', kind: 'acknowledged', visibility: 'public' },
      ],
    },
    {
      id: `STU-${year}-0006`,
      studentId: 'stu-1',
      studentName: 'Aarav Sharma',
      studentEmail: 'aarav.sharma@campus.edu',
      studentRollNo: 'SAMPLE-001',
      message: 'Could you help me renew my campus shuttle bus pass for next month? No rush.',
      triage: t6,
      assignedDepartmentId: 'transport',
      assignedGroup: 'Transport Desk',
      assignedStaffId: 'staff-transport',
      assignedStaffName: 'Rajesh Patel',
      status: 'Resolved',
      createdAt: c6,
      updatedAt: res6,
      acknowledgedAt: ack6,
      resolvedAt: res6,
      resolutionNotes: 'Shuttle pass renewed for Route B; smart card sticker ready at Main Gate Transport Counter.',
      slaResponseDueAt: minsFrom(c6, 480),
      slaResolutionDueAt: minsFrom(c6, 4320),
      isOverdue: false,
      escalationLevel: 0,
      timeline: [
        { at: c6, status: 'New', note: 'Request submitted via AI assistant', actor: 'Aarav Sharma', actorRole: 'student', kind: 'created', visibility: 'public' },
        { at: c6, status: 'Assigned', note: 'Auto-assigned to Transport Desk (Low priority)', actor: 'Triage Engine', actorRole: 'system', kind: 'assigned', visibility: 'public' },
        { at: ack6, status: 'In Progress', note: 'Acknowledged by Transport Coordinator', actor: 'Rajesh Patel', actorRole: 'staff', kind: 'acknowledged', visibility: 'public' },
        { at: res6, status: 'Resolved', note: 'Shuttle pass renewed for Route B; smart card sticker ready at Main Gate Transport Counter.', actor: 'Rajesh Patel', actorRole: 'staff', kind: 'resolved', visibility: 'public' },
      ],
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'notif-seed-1',
      recipientUserId: 'stu-1',
      requestId: `STU-${year}-0001`,
      departmentId: 'scholarship',
      type: 'staff_update',
      title: 'Update from Scholarship Office',
      message: 'Treasury batch verification is underway; expected clearance within 24 hours.',
      createdAt: minsAgo(90),
      read: false,
      channel: 'in-app-simulated',
    },
    {
      id: 'notif-seed-2',
      recipientUserId: 'stu-1',
      requestId: `STU-${year}-0002`,
      departmentId: 'it',
      type: 'request_resolved',
      title: 'IT Helpdesk resolved your request',
      message: `Your request STU-${year}-0002 has been marked Resolved.`,
      createdAt: res2,
      read: true,
      channel: 'in-app-simulated',
    },
    {
      id: 'notif-seed-3',
      recipientUserId: 'staff-exam',
      requestId: `STU-${year}-0003`,
      departmentId: 'exam',
      type: 'request_assigned',
      title: 'High priority request assigned',
      message: `STU-${year}-0003: Hall ticket download issue (Exam tomorrow).`,
      createdAt: c3,
      read: false,
      channel: 'in-app-simulated',
    },
    {
      id: 'notif-seed-4',
      recipientUserId: 'admin-1',
      requestId: `STU-${year}-0005`,
      departmentId: 'security',
      type: 'request_escalated',
      title: 'Urgent safety escalation',
      message: `STU-${year}-0005 routed to Security Desk with Urgent safety priority.`,
      createdAt: c5,
      read: false,
      channel: 'in-app-simulated',
    },
  ];

  return {
    users: DEMO_USERS,
    slaRules: DEFAULT_SLA_RULES,
    requests,
    notifications,
  };
}
