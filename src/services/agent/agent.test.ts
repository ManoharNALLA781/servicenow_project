import { describe, expect, it } from 'vitest';
import { runCampusAgent } from './agent';

describe('CampusAssist AI Agent & Tools', () => {
  it('answers department location and calculates walking route from Main Gate', async () => {
    const res = await runCampusAgent('Where is the Examination Cell? How do I reach it?', {
      user: null,
      defaultStartBuildingId: 'main-gate',
    });
    expect(res.toolsUsed).toContain('findDepartmentLocation("exam")');
    expect(res.toolsUsed).toContain('calculateCampusRoute("main-gate", "academic-block")');
    expect(res.actionCard?.departmentId).toBe('exam');
    expect(res.actionCard?.buildingId).toBe('academic-block');
    expect(res.actionCard?.distanceMeters).toBeGreaterThan(0);
    expect(res.actionCard?.steps?.length).toBeGreaterThan(1);
  });

  it('retrieves building details when asked about the currently selected building', async () => {
    const res = await runCampusAgent('What departments are available here?', {
      user: null,
      selectedBuildingId: 'admin-block',
    });
    expect(res.toolsUsed).toContain('getBuildingDetails("admin-block")');
    expect(res.reply).toContain('Scholarship Office');
    expect(res.reply).toContain('Fee & Accounts Office');
    expect(res.actionCard?.buildingId).toBe('admin-block');
  });

  it('handles hybrid location + problem triage without auto-creating a ticket before confirmation', async () => {
    const res = await runCampusAgent('Where is the Scholarship Office? My scholarship has not been credited.', {
      user: null,
    });
    expect(res.toolsUsed).toContain('classifyText()');
    expect(res.triage?.departmentId).toBe('scholarship');
    expect(res.reply).toContain('confirm');
  });

  it('enforces authentication check before looking up personal requests', async () => {
    const res = await runCampusAgent('Check my requests', { user: null });
    expect(res.toolsUsed).toContain('authCheck()');
    expect(res.reply.toLowerCase()).toContain('sign in');
  });

  it('retrieves university knowledge for procedural questions', async () => {
    const res = await runCampusAgent('Tell me about placement internship procedures', { user: null });
    expect(res.toolsUsed).toContain('queryUniversityKnowledge()');
    expect(res.actionCard?.departmentId).toBe('placement');
  });
});
