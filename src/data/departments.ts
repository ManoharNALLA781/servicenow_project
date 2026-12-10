import type { Department } from '../types';

/** PROTOTYPE DATA — buildings, rooms, hours and roles are placeholders.
 *  Replace with your campus data (or a ServiceNow cmn_location / sys_user_group feed). */
export const PROTOTYPE_DATA_NOTICE =
  'Prototype campus data — departments, rooms and hours are sample values, not real locations.';

export const departments: Department[] = [
  { id: 'scholarship', name: 'Scholarship Office', buildingId: 'admin-block', floor: 1, room: 'Room 104 (sample)', hours: 'Mon–Fri, 10:00–16:00', staffRole: 'Scholarship Officer', services: ['Scholarship status', 'Document verification', 'Disbursement queries'], assignmentGroup: 'Scholarship Desk' },
  { id: 'finance', name: 'Fee & Accounts Office', buildingId: 'admin-block', floor: 0, room: 'Room 002 (sample)', hours: 'Mon–Fri, 09:30–16:00', staffRole: 'Accounts Executive', services: ['Fee payment issues', 'Receipts', 'Refunds'], assignmentGroup: 'Accounts Desk' },
  { id: 'exam', name: 'Examination Cell', buildingId: 'academic-block', floor: 2, room: 'Room 210 (sample)', hours: 'Mon–Fri, 10:00–17:00', staffRole: 'Exam Coordinator', services: ['Hall tickets', 'Results & revaluation', 'Exam schedule'], assignmentGroup: 'Examination Desk' },
  { id: 'academics', name: 'Academic Affairs', buildingId: 'academic-block', floor: 1, room: 'Room 112 (sample)', hours: 'Mon–Fri, 09:30–16:30', staffRole: 'Academic Coordinator', services: ['Course registration', 'Attendance', 'Timetable & faculty issues'], assignmentGroup: 'Academic Desk' },
  { id: 'hostel', name: 'Hostel Office', buildingId: 'hostel-block', floor: 0, room: 'Warden Office (sample)', hours: 'Daily, 09:00–18:00', staffRole: 'Hostel Warden', services: ['Room allotment', 'Maintenance', 'Mess complaints'], assignmentGroup: 'Hostel Desk' },
  { id: 'transport', name: 'Transport & Shuttle Office', buildingId: 'main-gate', floor: 0, room: 'Transport Counter (sample)', hours: 'Mon–Sat, 07:30–18:30', staffRole: 'Transport Coordinator', services: ['Campus shuttle passes', 'Bus routes & timings', 'Parking permits'], assignmentGroup: 'Transport Desk' },
  { id: 'it', name: 'IT Helpdesk', buildingId: 'library-it', floor: 1, room: 'Room 105 (sample)', hours: 'Mon–Sat, 09:00–17:00', staffRole: 'IT Support Engineer', services: ['Wi-Fi & network', 'Portal / LMS login', 'Email accounts'], assignmentGroup: 'IT Service Desk' },
  { id: 'library', name: 'Library', buildingId: 'library-it', floor: 0, room: 'Circulation Desk (sample)', hours: 'Mon–Sat, 08:30–19:00', staffRole: 'Librarian', services: ['Book issue / fines', 'Digital resources', 'Membership'], assignmentGroup: 'Library Desk' },
  { id: 'wellness', name: 'Counselling & Wellness Centre', buildingId: 'student-centre', floor: 1, room: 'Room 120 (sample)', hours: 'Mon–Fri, 09:00–17:00', staffRole: 'Student Counsellor', services: ['Counselling', 'Stress & wellbeing support', 'Referrals'], assignmentGroup: 'Wellness Desk' },
  { id: 'health', name: 'Health Centre', buildingId: 'student-centre', floor: 0, room: 'Clinic (sample)', hours: 'Daily, 08:00–20:00', staffRole: 'Campus Medical Officer', services: ['First aid', 'Medical certificates', 'Health insurance'], assignmentGroup: 'Health Desk' },
  { id: 'placement', name: 'Placement Cell', buildingId: 'admin-block', floor: 2, room: 'Room 201 (sample)', hours: 'Mon–Fri, 10:00–17:00', staffRole: 'Placement Officer', services: ['Drives & eligibility', 'Internship letters', 'Resume support'], assignmentGroup: 'Placement Desk' },
  { id: 'security', name: 'Campus Security & Grievance Cell', buildingId: 'main-gate', floor: 0, room: 'Control Room (sample)', hours: '24 × 7', staffRole: 'Security Officer', services: ['Safety incidents', 'Harassment / ragging reports', 'Lost & found'], assignmentGroup: 'Security Desk' },
  { id: 'helpdesk', name: 'Student Affairs Help Desk', buildingId: 'student-centre', floor: 0, room: 'Front Desk (sample)', hours: 'Mon–Fri, 09:00–17:00', staffRole: 'Student Affairs Executive', services: ['General enquiries', 'Redirection to the right office'], assignmentGroup: 'Student Affairs Desk' },
];

export const getDepartment = (id: string) => departments.find((d) => d.id === id);
