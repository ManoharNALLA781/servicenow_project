import { describe, expect, it } from 'vitest';
import { buildings, edges, nodes, WALK_CONFIG } from '../../data/campus';
import { departments, getDepartment } from '../../data/departments';
import { classifyText } from '../triage/engine';
import { bearing, angleDiff, compass } from './geometry';
import { WalkGraph } from './graph';
import { campusGraph, computeRoutes, getIndoorPlan } from './route';
import { searchCampus } from './search';

describe('campus configuration', () => {
  it('has a connected walkable graph', () => expect(campusGraph.isConnected()).toBe(true));
  it('every building entrance exists in the graph and every department maps to a building floor', () => {
    for (const b of buildings) expect(campusGraph.hasNode(b.entranceNodeId), b.id).toBe(true);
    for (const d of departments) {
      const b = buildings.find((x) => x.id === d.buildingId);
      expect(b, d.id).toBeTruthy();
      expect(b!.floors.some((f) => f.level === d.floor), `${d.id} floor`).toBe(true);
    }
  });
});

describe('geometry', () => {
  it('computes compass bearings with north up', () => {
    expect(bearing({ x: 0, y: 0 }, { x: 0, y: -10 })).toBeCloseTo(0);
    expect(compass(bearing({ x: 0, y: 0 }, { x: 10, y: 0 }))).toBe('east');
    expect(angleDiff(350, 10)).toBe(20);
  });
});

describe('graph', () => {
  it('finds the true shortest path on a small graph and respects step-free', () => {
    const g = new WalkGraph(
      [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 100, y: 0 }, { id: 'c', x: 50, y: 80 }],
      [{ id: 'ab', from: 'a', to: 'b', name: 'Direct', kind: 'path', stepFree: false }, { id: 'ac', from: 'a', to: 'c', name: 'Via', kind: 'road', stepFree: true }, { id: 'cb', from: 'c', to: 'b', name: 'Via', kind: 'road', stepFree: true }],
      1,
    );
    expect(g.shortestPath('a', 'b')!.meters).toBeCloseTo(100);
    const sf = g.shortestPath('a', 'b', { stepFreeOnly: true })!;
    expect(sf.nodeIds).toEqual(['a', 'c', 'b']);
    expect(sf.meters).toBeCloseTo(2 * Math.hypot(50, 80));
  });
  it('returns null when nodes are disconnected', () => {
    const g = new WalkGraph([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 1, y: 1 }], [], 1);
    expect(g.shortestPath('a', 'b')).toBeNull();
  });
});

describe('route computation', () => {
  it('derives distance and time from the graph, not random values', () => {
    const out = computeRoutes('main-gate', 'admin-block');
    expect(out.status).toBe('ok');
    if (out.status !== 'ok') return;
    const r = out.routes[0];
    let units = 0;
    for (let i = 1; i < r.points.length; i++) units += Math.hypot(r.points[i].x - r.points[i - 1].x, r.points[i].y - r.points[i - 1].y);
    expect(r.outdoorMeters).toBeCloseTo(units * WALK_CONFIG.metersPerUnit, 6);
    expect(r.outdoorSeconds).toBeCloseTo(r.outdoorMeters / WALK_CONFIG.walkingSpeedMps, 6);
    expect(computeRoutes('main-gate', 'admin-block')).toEqual(out); // deterministic
    expect(r.steps[0].kind).toBe('depart');
    expect(r.steps[r.steps.length - 1].kind).toBe('arrive');
    expect(r.steps.reduce((s, x) => s + x.meters, 0)).toBeCloseTo(r.outdoorMeters, 6);
  });
  it('is symmetric and never beats the straight-line distance', () => {
    const a = computeRoutes('hostel-block', 'auditorium'), b = computeRoutes('auditorium', 'hostel-block');
    if (a.status !== 'ok' || b.status !== 'ok') throw new Error('expected routes');
    expect(a.routes[0].outdoorMeters).toBeCloseTo(b.routes[0].outdoorMeters, 6);
    const hb = buildings.find((x) => x.id === 'hostel-block')!, au = buildings.find((x) => x.id === 'auditorium')!;
    const e1 = nodes.find((n) => n.id === hb.entranceNodeId)!, e2 = nodes.find((n) => n.id === au.entranceNodeId)!;
    expect(a.routes[0].outdoorMeters).toBeGreaterThanOrEqual(Math.hypot(e1.x - e2.x, e1.y - e2.y) * WALK_CONFIG.metersPerUnit - 1e-6);
  });
  it('step-free routing avoids stepped edges, and the default route may use them', () => {
    const sf = computeRoutes('main-gate', 'hostel-block', { stepFreeOnly: true });
    if (sf.status !== 'ok') throw new Error('expected route');
    expect(sf.routes.every((r) => !r.usesSteps)).toBe(true);
    const stepped = new Set(edges.filter((x) => !x.stepFree).flatMap((x) => [x.from, x.to]));
    expect(stepped.size).toBeGreaterThan(0);
  });
  it('reports same-building and unknown buildings', () => {
    expect(computeRoutes('admin-block', 'admin-block').status).toBe('same-building');
    expect(computeRoutes('nope', 'admin-block').status).toBe('no-route');
  });
  it('offers an alternative only when it genuinely differs', () => {
    const out = computeRoutes('hostel-block', 'academic-block');
    if (out.status !== 'ok') throw new Error('expected route');
    if (out.routes.length > 1) expect(out.routes[1].nodeIds.join()).not.toBe(out.routes[0].nodeIds.join());
  });
});

describe('indoor plans', () => {
  it('is configured for scholarship and honest about unconfigured departments', () => {
    const s = getIndoorPlan('scholarship')!;
    expect(s.configured).toBe(true);
    expect(s.meters).toBe(36);
    expect(s.seconds).toBeGreaterThan(36 / WALK_CONFIG.walkingSpeedMps);
    const it = getIndoorPlan('it')!;
    expect(it.configured).toBe(false);
    expect(it.steps).toHaveLength(0);
    expect(it.floorLabel).toBe('First Floor');
  });
});

describe('search', () => {
  it('finds departments by name, service and building', () => {
    expect(searchCampus('scholar')[0].id).toBe('scholarship');
    expect(searchCampus('wifi')[0].id).toBe('it');
    expect(searchCampus('hall ticket')[0].id).toBe('exam');
    expect(searchCampus('canteen')[0].type).toBe('building');
    expect(searchCampus('zzzz')).toHaveLength(0);
  });
});

describe('triage → map workflow (data path)', () => {
  it('routes a scholarship complaint to a department, its building and a real route', () => {
    const t = classifyText('I have a scholarship problem');
    const dept = getDepartment(t.departmentId)!;
    expect(dept.name).toBe('Scholarship Office');
    const b = buildings.find((x) => x.id === dept.buildingId)!;
    expect(b.id).toBe('admin-block');
    const out = computeRoutes('main-gate', b.id);
    expect(out.status).toBe('ok');
    expect(getIndoorPlan(dept.id)!.configured).toBe(true);
  });
  it('every triage category lands on a department that can be reached from the main gate', () => {
    for (const text of ['wifi down', 'hall ticket', 'fee refund', 'hostel mess', 'library book', 'internship', 'fever', 'ragging', 'hello']) {
      const d = getDepartment(classifyText(text).departmentId)!;
      expect(computeRoutes('main-gate', d.buildingId).status === 'ok' || d.buildingId === 'main-gate').toBe(true);
    }
  });
});
