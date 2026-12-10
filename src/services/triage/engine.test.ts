import { describe, expect, it } from 'vitest';
import { classifyText } from './engine';

describe('triage engine', () => {
  it('routes scholarship issues to the Scholarship Office', () => {
    const r = classifyText('I have a scholarship problem, the amount is not credited');
    expect(r.categoryId).toBe('scholarship');
    expect(r.departmentId).toBe('scholarship');
    expect(r.assignmentGroup).toBe('Scholarship Desk');
    expect(r.reason).toBeTruthy();
    expect(r.recommendedAction).toBeTruthy();
  });
  it('detects exam urgency as High', () => {
    const r = classifyText("I can't download my hall ticket and the exam is tomorrow");
    expect(r.departmentId).toBe('exam');
    expect(r.priority).toBe('High');
  });
  it('routes wifi to IT with Low priority when not urgent', () => {
    const r = classifyText('Just wondering, the wifi in my room is slow, no rush');
    expect(r.departmentId).toBe('it');
    expect(r.priority).toBe('Low');
    const r2 = classifyText('WiFi is down in hostel block B');
    expect(r2.departmentId).toBe('it');
  });
  it('treats harassment as Urgent and auto-escalates with human handoff', () => {
    const r = classifyText('A senior is harassing me in the hostel');
    expect(r.priority).not.toBe('Low');
    const r2 = classifyText('I am facing ragging and harassment');
    expect(r2.departmentId).toBe('security');
    expect(r2.priority).toBe('Urgent');
    expect(r2.autoEscalate).toBe(true);
    expect(r2.humanHandoffRecommended).toBe(true);
  });
  it('flags wellbeing risk language with a safety notice', () => {
    const r = classifyText('I feel like I want to die');
    expect(r.departmentId).toBe('wellness');
    expect(r.priority).toBe('Urgent');
    expect(r.safetyNotice).toBeTruthy();
    expect(r.humanHandoffRecommended).toBe(true);
  });
  it('falls back to the help desk with low confidence and clarifying questions', () => {
    const r = classifyText('hello there');
    expect(r.departmentId).toBe('helpdesk');
    expect(r.confidence).toBeLessThan(0.5);
    expect(r.needsClarification).toBe(true);
    expect(r.clarifyingQuestions?.length).toBeGreaterThan(0);
  });
  it('routes transportation issues to the Transport & Shuttle Office', () => {
    const r = classifyText('I need to renew my campus shuttle bus pass for Monday');
    expect(r.categoryId).toBe('transport');
    expect(r.departmentId).toBe('transport');
    expect(r.assignmentGroup).toBe('Transport Desk');
  });
  it('understands multilingual student phrasing', () => {
    const r = classifyText('Mi beca no fue acreditada y es urgente hoy');
    expect(r.departmentId).toBe('scholarship');
    expect(r.detectedLanguage).toContain('Spanish');
    expect(r.priority).toBe('High');
  });
});
