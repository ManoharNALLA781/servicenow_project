import { departments } from './departments';

export interface KnowledgeEntry {
  id: string;
  topic: string;
  departmentId: string;
  keywords: string[];
  summary: string;
  guidance: string;
}

/** Maintainable university knowledge base grounded strictly in configured prototype departments and policies.
 *  Never invents phone numbers, private staff names, or unconfigured room numbers. */
export const universityKnowledge: KnowledgeEntry[] = [
  {
    id: 'kb-attendance',
    topic: 'Academics & Attendance Procedures',
    departmentId: 'academics',
    keywords: ['attendance', 'shortage', 'condonation', 'timetable', 'course registration', 'elective', 'academic'],
    summary: 'Academic Affairs handles course registration, timetable conflicts, electives, and attendance condonation queries.',
    guidance: 'Submit supporting leave or medical documentation through a support request routed to Academic Affairs (Academic Desk). Specific percentage thresholds depend on university academic regulations; verify with the Academic Coordinator.',
  },
  {
    id: 'kb-exams',
    topic: 'Examinations, Hall Tickets & Results',
    departmentId: 'exam',
    keywords: ['exam', 'hall ticket', 'admit card', 'result', 'revaluation', 'marks', 'backlog', 'supplementary'],
    summary: 'The Examination Cell manages hall tickets, exam schedules, results, and revaluation requests.',
    guidance: 'If an exam is within 24–48 hours and your hall ticket is unavailable, submit a High-priority request so the Examination Desk can review it promptly.',
  },
  {
    id: 'kb-scholarship',
    topic: 'Scholarships & Financial Aid',
    departmentId: 'scholarship',
    keywords: ['scholarship', 'stipend', 'disbursement', 'fee reimbursement', 'sanction', 'income certificate'],
    summary: 'The Scholarship Office handles scholarship status, document verification, and disbursement tracking.',
    guidance: 'Include your application/sanction reference and semester details when submitting a ticket to the Scholarship Desk.',
  },
  {
    id: 'kb-fees',
    topic: 'Fees, Receipts & Refunds',
    departmentId: 'finance',
    keywords: ['fee', 'fees', 'payment', 'refund', 'receipt', 'challan', 'double payment', 'deducted'],
    summary: 'The Fee & Accounts Office manages tuition payments, duplicate transaction refunds, receipts, and challans.',
    guidance: 'Attach or mention your transaction reference and date in your support request for Accounts Desk reconciliation.',
  },
  {
    id: 'kb-placement',
    topic: 'Placements & Internships',
    departmentId: 'placement',
    keywords: ['placement', 'internship', 'noc', 'campus drive', 'recruiter', 'offer letter', 'resume'],
    summary: 'The Placement Cell coordinates campus recruitment drives, eligibility checks, internship NOC letters, and resume support.',
    guidance: 'Route internship letter or eligibility queries to the Placement Desk; visit during configured office hours if in-person sign-off is required.',
  },
  {
    id: 'kb-hostel',
    topic: 'Hostel & Residential Services',
    departmentId: 'hostel',
    keywords: ['hostel', 'room', 'warden', 'mess', 'laundry', 'roommate', 'accommodation'],
    summary: 'The Hostel Office oversees room allotment, residential maintenance, and mess feedback.',
    guidance: 'Mention your hostel floor or room block in your ticket so the Hostel Warden can assign maintenance.',
  },
  {
    id: 'kb-transport',
    topic: 'Campus Transport & Shuttle Passes',
    departmentId: 'transport',
    keywords: ['bus', 'shuttle', 'transport', 'bus pass', 'parking', 'commute'],
    summary: 'The Transport & Shuttle Office manages campus shuttle passes, bus timings, and parking permits.',
    guidance: 'Located at Main Gate (Transport Counter sample location); submit renewal requests ahead of month-end.',
  },
  {
    id: 'kb-it',
    topic: 'IT, Wi-Fi & Portal Access',
    departmentId: 'it',
    keywords: ['wifi', 'wi-fi', 'lms', 'portal', 'login', 'password', 'email', 'account locked'],
    summary: 'IT Helpdesk supports Wi-Fi connectivity, LMS/portal login issues, and university email accounts.',
    guidance: 'Provide your roll number and the exact portal error or building location when raising an IT Service Desk ticket.',
  },
  {
    id: 'kb-library',
    topic: 'Library & Digital Resources',
    departmentId: 'library',
    keywords: ['library', 'book', 'library card', 'fine', 'journal', 'reading room'],
    summary: 'The Library manages book circulation, overdue fines, memberships, and digital journal access.',
    guidance: 'Visit the Circulation Desk or raise a ticket with the Library Desk for membership or fine queries.',
  },
  {
    id: 'kb-wellness',
    topic: 'Counselling, Wellbeing & Safety',
    departmentId: 'wellness',
    keywords: ['counselling', 'counseling', 'stress', 'anxiety', 'wellness', 'safety', 'harassment', 'ragging'],
    summary: 'The Counselling & Wellness Centre provides confidential student counselling, while Campus Security handles safety and grievance reports 24×7.',
    guidance: 'Safety or wellbeing concerns are never decided autonomously by AI—requests are flagged for immediate human specialist review.',
  },
];

export function searchKnowledgeBase(query: string): KnowledgeEntry[] {
  const q = query.toLowerCase();
  const scored = universityKnowledge
    .map((entry) => {
      const hits = entry.keywords.filter((k) => q.includes(k)).length;
      const dept = departments.find((d) => d.id === entry.departmentId);
      const deptMatch = dept && q.includes(dept.name.toLowerCase()) ? 2 : 0;
      return { entry, score: hits + deptMatch };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.map((s) => s.entry);
}
