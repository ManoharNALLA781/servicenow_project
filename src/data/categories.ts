import type { CategoryDef } from '../types';

/** Keyword & multilingual synonym weights are configurable. A ServiceNow Now Assist / AI Agent provider
 *  can replace this entirely by implementing TriageProvider (see services/triage/types.ts). */
export const categories: CategoryDef[] = [
  {
    id: 'scholarship',
    label: 'Scholarship & Financial Aid',
    departmentId: 'scholarship',
    keywords: { scholarship: 4, 'fee reimbursement': 4, stipend: 3, 'financial aid': 3, disbursement: 3, 'not credited': 2, sanction: 2, 'income certificate': 2, grant: 2, fellowship: 3 },
    synonyms: { beca: 4, bourse: 4, chhatravritti: 4, 'scholarship paisa': 4, 'paisa nahi aaya': 3 },
  },
  {
    id: 'fees',
    label: 'Fees & Payments',
    departmentId: 'finance',
    keywords: { fee: 3, fees: 3, payment: 2, 'paid twice': 3, refund: 4, receipt: 3, challan: 2, 'transaction failed': 3, 'amount deducted': 3, 'late fine': 2, tuition: 3, invoice: 3, billed: 2 },
    synonyms: { 'fees bharna': 3, pago: 3, reembolso: 4, facture: 3, frais: 3, 'double payment': 4 },
  },
  {
    id: 'exam',
    label: 'Examinations & Results',
    departmentId: 'exam',
    keywords: { 'hall ticket': 5, exam: 3, exams: 3, result: 3, results: 3, revaluation: 4, 'marks memo': 3, backlog: 2, supplementary: 3, 'grade card': 3, transcript: 3, 'admit card': 5, marksheet: 4 },
    synonyms: { examen: 3, calificaciones: 3, pariksha: 3, 'admit card nahi': 4 },
  },
  {
    id: 'academics',
    label: 'Academics & Courses',
    departmentId: 'academics',
    keywords: { attendance: 3, 'course registration': 4, timetable: 3, faculty: 2, subject: 1, elective: 3, condonation: 4, syllabus: 2, class: 1, credit: 2, 'add drop': 4, professor: 2, shortage: 2 },
    synonyms: { asistencia: 3, horario: 3, cours: 2, 'attendance kam': 4 },
  },
  {
    id: 'hostel',
    label: 'Hostel & Accommodation',
    departmentId: 'hostel',
    keywords: { hostel: 4, room: 1, mess: 3, warden: 3, water: 1, laundry: 2, roommate: 3, 'room allotment': 4, electricity: 1, dorm: 4, dormitory: 4, 'ac not working': 3, 'hostel food': 4 },
    synonyms: { residencia: 3, chambre: 2, alojamiento: 3, kamra: 2, khana: 2 },
  },
  {
    id: 'transport',
    label: 'Transportation & Commute',
    departmentId: 'transport',
    keywords: { bus: 4, 'bus pass': 5, shuttle: 4, transport: 4, transportation: 4, parking: 3, commute: 3, 'bus route': 4, 'shuttle timing': 4, 'parking permit': 4, pickup: 2 },
    synonyms: { autobus: 4, transporte: 4, 'bus nahi': 4, 'bus pass renew': 5 },
  },
  {
    id: 'it',
    label: 'IT & Connectivity',
    departmentId: 'it',
    keywords: { wifi: 5, 'wi-fi': 5, internet: 4, password: 3, login: 3, lms: 3, portal: 2, email: 2, 'cannot log in': 4, "can't login": 4, 'account locked': 4, eduroam: 5, vpn: 3, 'student portal': 3, network: 3 },
    synonyms: { 'wifi nahi': 5, 'net nahi': 4, contrasena: 3, connexion: 3, 'portal error': 4 },
  },
  {
    id: 'library',
    label: 'Library Services',
    departmentId: 'library',
    keywords: { library: 4, book: 2, books: 2, 'library card': 4, journal: 2, overdue: 3, 'book fine': 3, ebook: 3, 'reading room': 3 },
    synonyms: { biblioteca: 4, libro: 2, bibliotheque: 4 },
  },
  {
    id: 'wellness',
    label: 'Counselling & Wellbeing',
    departmentId: 'wellness',
    keywords: { stress: 3, anxiety: 4, depressed: 4, depression: 4, counselling: 4, counseling: 4, lonely: 3, 'mental health': 4, overwhelmed: 3, panic: 3, 'cannot sleep': 2, burnout: 4, hopeless: 4 },
    synonyms: { estres: 3, ansiedad: 4, angoisse: 4, 'tension ho raha': 3, pareshan: 3 },
  },
  {
    id: 'health',
    label: 'Health & Medical',
    departmentId: 'health',
    keywords: { fever: 3, sick: 3, injury: 3, injured: 3, doctor: 3, medical: 2, 'medical certificate': 4, 'first aid': 4, 'health insurance': 4, ambulance: 4, clinic: 3 },
    synonyms: { fiebre: 3, medico: 3, medecin: 3, bukhar: 3 },
  },
  {
    id: 'placement',
    label: 'Placements & Internships',
    departmentId: 'placement',
    keywords: { placement: 4, internship: 3, 'campus drive': 4, recruiter: 3, resume: 2, 'offer letter': 3, eligibility: 2, noc: 3, interview: 2, career: 2 },
    synonyms: { practicas: 3, stage: 2, naukri: 3 },
  },
  {
    id: 'safety',
    label: 'Safety & Grievance',
    departmentId: 'security',
    keywords: { harassment: 5, ragging: 5, bullying: 4, theft: 4, stolen: 4, unsafe: 4, threat: 4, stalking: 5, 'lost phone': 2, 'lost wallet': 2, fight: 3, assault: 5, 'security': 3 },
    synonyms: { acoso: 5, robo: 4, harcelement: 5, chori: 4, dhamki: 4 },
  },
];

export const FALLBACK_CATEGORY = { id: 'general', label: 'General Enquiry', departmentId: 'helpdesk' };
