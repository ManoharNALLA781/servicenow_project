import { categories, FALLBACK_CATEGORY } from '../../data/categories';
import { getDepartment } from '../../data/departments';
import type { Priority, TriageResult } from '../../types';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const normalize = (s: string) => s.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
const has = (text: string, term: string) => new RegExp(`(?<![a-z])${escapeRe(term)}(?![a-z])`).test(text);
const hasAny = (text: string, terms: string[]) => terms.filter((t) => has(text, t));

const SELF_HARM = ['suicide', 'kill myself', 'end my life', 'self harm', 'self-harm', 'want to die', 'hurt myself'];
const MEDICAL_EMERGENCY = ['emergency', 'unconscious', 'bleeding', 'ambulance', 'chest pain', "can't breathe", 'fainted', 'collapsed'];
const FIRE = ['fire', 'smoke', 'short circuit'];
const SERIOUS_SAFETY = ['harassment', 'harassing', 'harassed', 'ragging', 'ragged', 'assault', 'assaulted', 'stalking', 'stalked', 'threatened', 'molest', 'bullied', 'acoso', 'harcelement'];

const DEADLINE = ['today', 'tomorrow', 'tonight', 'asap', 'immediately', 'urgent', 'deadline', 'last date', 'by friday', 'this week', 'urgente', 'hoy'];
const BLOCKING = ["can't", 'cannot', 'unable', 'blocked', 'not received', 'missing', 'failed', 'not working', "didn't get", 'not getting', 'locked', 'nahi', 'no funciona'];
const PERSISTENT = ['weeks', 'many days', 'again', 'still', 'multiple times', 'repeatedly', 'since last'];
const HIGH_STAKES = ['hall ticket', 'admit card', 'exam', 'scholarship', 'beca', 'bourse', 'fee', 'result', 'bus pass'];
const LOW_KEY = ['no rush', 'whenever', 'just wondering', 'just curious', 'not urgent'];

const NON_ENGLISH_MARKERS: Array<{ label: string; terms: string[] }> = [
  { label: 'Spanish', terms: ['beca', 'pago', 'reembolso', 'examen', 'asistencia', 'horario', 'autobus', 'transporte', 'contrasena', 'biblioteca', 'estres', 'ansiedad', 'acoso', 'urgente', 'hoy', 'no funciona'] },
  { label: 'French', terms: ['bourse', 'facture', 'frais', 'cours', 'chambre', 'connexion', 'bibliotheque', 'angoisse', 'medecin', 'harcelement'] },
  { label: 'Hindi / Hinglish', terms: ['paisa', 'nahi', 'bharna', 'pariksha', 'kam', 'kamra', 'khana', 'aaya', 'chori', 'dhamki', 'pareshan', 'bukhar', 'naukri'] },
];

export const SAFETY_NOTICES = {
  selfHarm:
    'If you or someone else is in immediate danger, call your local emergency number or reach campus security right now. This request is flagged for immediate human counsellor review—AI never makes clinical decisions.',
  emergency:
    'If this is a medical or fire emergency, call your local emergency number first. Campus security and the health centre are being alerted for immediate human response.',
  safety:
    'Safety and grievance reports are routed directly to trained campus security officers for confidential human review.',
};

function detectLanguage(text: string): string {
  for (const m of NON_ENGLISH_MARKERS) {
    if (hasAny(text, m.terms).length > 0) return `Multilingual (${m.label} detected)`;
  }
  if (/[^\x00-\x7F]/.test(text)) return 'Multilingual (Non-Latin script)';
  return 'English';
}

function buildClarifyingQuestions(text: string, topScore: number, secondScore: number, topCatId: string, secondCatId?: string): string[] {
  if (topScore === 0) {
    return [
      'Which area is this related to (e.g., Academics, Exams, Fees, Hostel, IT, Transport, or Safety)?',
      'What happened and is there an upcoming deadline or blocked access?',
    ];
  }
  const questions: string[] = [];
  if (topScore - secondScore <= 1 && secondCatId) {
    const c1 = categories.find((c) => c.id === topCatId)?.label ?? topCatId;
    const c2 = categories.find((c) => c.id === secondCatId)?.label ?? secondCatId;
    questions.push(`Is this mainly about ${c1} or ${c2}?`);
  }
  if (text.split(' ').length < 5) {
    questions.push('Could you share one more sentence about the exact error, room/account, or urgency?');
  }
  return questions;
}

export function classifyText(message: string): TriageResult {
  const text = normalize(message);
  const signals: string[] = [];
  const detectedLanguage = detectLanguage(text);

  // 1. Category scoring across keywords + multilingual synonyms
  const scored = categories
    .map((c) => {
      const matchedKw = Object.entries(c.keywords).filter(([k]) => has(text, k));
      const matchedSyn = Object.entries(c.synonyms ?? {}).filter(([k]) => has(text, k));
      const allMatched = [...matchedKw, ...matchedSyn];
      return {
        c,
        score: allMatched.reduce((s, [, w]) => s + w, 0),
        matched: allMatched.map(([k]) => k),
      };
    })
    .sort((a, b) => b.score - a.score);

  const top = scored[0];
  const second = scored[1];
  let categoryId = top.score > 0 ? top.c.id : FALLBACK_CATEGORY.id;
  let category = top.score > 0 ? top.c.label : FALLBACK_CATEGORY.label;
  let departmentId = top.score > 0 ? top.c.departmentId : FALLBACK_CATEGORY.departmentId;
  if (top.score > 0) signals.push(...top.matched.map((m) => `keyword: "${m}"`));
  if (detectedLanguage !== 'English') signals.push(`language: ${detectedLanguage}`);

  // 2. Safety overrides (always Urgent, always human handoff)
  let priority: Priority | null = null;
  let safetyNotice: string | undefined;
  const selfHarm = hasAny(text, SELF_HARM);
  const medical = hasAny(text, MEDICAL_EMERGENCY);
  const fire = hasAny(text, FIRE);
  const serious = hasAny(text, SERIOUS_SAFETY);

  if (selfHarm.length) {
    categoryId = 'wellness'; category = 'Counselling & Wellbeing'; departmentId = 'wellness';
    priority = 'Urgent'; safetyNotice = SAFETY_NOTICES.selfHarm; signals.push('safety: wellbeing risk language');
  } else if (medical.length) {
    categoryId = 'health'; category = 'Health & Medical'; departmentId = 'health';
    priority = 'Urgent'; safetyNotice = SAFETY_NOTICES.emergency; signals.push('safety: medical emergency language');
  } else if (fire.length) {
    categoryId = 'safety'; category = 'Safety & Grievance'; departmentId = 'security';
    priority = 'Urgent'; safetyNotice = SAFETY_NOTICES.emergency; signals.push('safety: fire / hazard language');
  } else if (serious.length) {
    categoryId = 'safety'; category = 'Safety & Grievance'; departmentId = 'security';
    priority = 'Urgent'; safetyNotice = SAFETY_NOTICES.safety; signals.push('safety: harassment / assault language');
  }

  // 3. Priority scoring (non-emergency)
  if (!priority) {
    let p = 0;
    const d = hasAny(text, DEADLINE); if (d.length) { p += 2; signals.push(`time pressure: ${d[0]}`); }
    const b = hasAny(text, BLOCKING); if (b.length) { p += 1; signals.push('blocking issue'); }
    const s = hasAny(text, PERSISTENT); if (s.length) { p += 1; signals.push('repeated / ongoing'); }
    if (hasAny(text, HIGH_STAKES).length && (d.length || b.length)) p += 1;
    if (hasAny(text, LOW_KEY).length) { p -= 2; signals.push('low urgency stated'); }
    priority = p <= 0 ? 'Low' : p <= 2 ? 'Medium' : 'High';
  }

  const gap = top.score - (second?.score ?? 0);
  const confidence = top.score === 0 && !safetyNotice && priority !== 'Urgent'
    ? 0.35
    : Math.min(0.98, 0.55 + 0.43 * (gap / (top.score + 2)) + (priority === 'Urgent' ? 0.15 : 0));
  const roundedConfidence = Math.round(confidence * 100) / 100;

  const isAmbiguous = !safetyNotice && priority !== 'Urgent' && (top.score === 0 || (roundedConfidence < 0.62 && gap <= 1));
  const clarifyingQuestions = isAmbiguous ? buildClarifyingQuestions(text, top.score, second?.score ?? 0, top.c.id, second?.c.id) : [];

  const dept = getDepartment(departmentId);
  const assignmentGroup = dept?.assignmentGroup ?? 'Student Affairs Desk';
  const clip = message.trim().length > 110 ? `${message.trim().slice(0, 107)}…` : message.trim();

  const reason = safetyNotice
    ? `Safety-critical or wellbeing indicators detected (${signals.slice(0, 3).join(', ')}). Prioritized as Urgent for immediate human review.`
    : top.score > 0
      ? `Matched ${category} signals (${top.matched.slice(0, 3).map((m) => `"${m}"`).join(', ')}) with ${priority} urgency indicators.`
      : 'Insufficient domain signals to auto-route confidently; clarifying details or Student Affairs human review recommended.';

  const recommendedAction = safetyNotice
    ? `Escalate immediately to ${dept?.name ?? 'Campus Security'} (${dept?.room ?? 'Control Room'}) and connect with a human responder.`
    : isAmbiguous
      ? 'Answer the clarifying question below for accurate routing, or submit to Student Affairs Help Desk for human triage.'
      : `Submit request to ${dept?.name ?? 'Help Desk'} (${assignmentGroup}). You can also navigate to ${dept?.room ?? 'the desk'} on the Campus Map.`;

  const humanHandoffRecommended = Boolean(
    safetyNotice || priority === 'Urgent' || categoryId === 'wellness' || categoryId === 'safety' || isAmbiguous,
  );

  return {
    categoryId,
    category,
    departmentId,
    assignmentGroup,
    priority,
    signals,
    confidence: roundedConfidence,
    summary: `${category} — routed to ${dept?.name ?? 'Help Desk'}. "${clip}"`,
    reason,
    recommendedAction,
    autoEscalate: priority === 'Urgent',
    needsClarification: isAmbiguous,
    clarifyingQuestions: clarifyingQuestions.length > 0 ? clarifyingQuestions : undefined,
    humanHandoffRecommended,
    detectedLanguage,
    safetyNotice,
    provider: 'local-rules-v2 (Local Fallback)',
  };
}
