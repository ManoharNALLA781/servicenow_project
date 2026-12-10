import { buildings, edges, getBuilding, indoorRoutes, nodes, WALK_CONFIG } from '../../data/campus';
import { getDepartment } from '../../data/departments';
import type { Building, Point } from '../../types/campus';
import { angleDiff, bearing, compass, distance } from './geometry';
import { WalkGraph, type PathResult } from './graph';

export const campusGraph = new WalkGraph(nodes, edges, WALK_CONFIG.metersPerUnit);

export type StepKind = 'depart' | 'straight' | 'slight-left' | 'slight-right' | 'left' | 'right' | 'uturn' | 'arrive';
export interface RouteStep { id: string; kind: StepKind; text: string; meters: number; at: Point; hasSteps: boolean }

export interface Route {
  id: 'fastest' | 'alternative';
  nodeIds: string[];
  points: Point[];
  outdoorMeters: number;
  outdoorSeconds: number;
  steps: RouteStep[];
  usesSteps: boolean;
  extraMeters: number;
}

export type RouteOutcome =
  | { status: 'ok'; routes: Route[] }
  | { status: 'same-building' }
  | { status: 'no-route'; reason: string };

interface Seg { name: string; a: Point; b: Point; meters: number; bearing: number; stepFree: boolean }

function buildSteps(path: PathResult, start: Building, dest: Building): RouteStep[] {
  const segs: Seg[] = path.edgeIds.map((id, i) => {
    const ed = campusGraph.edge(id), a = campusGraph.node(path.nodeIds[i]), b = campusGraph.node(path.nodeIds[i + 1]);
    return { name: ed.name, a, b, meters: distance(a, b) * campusGraph.metersPerUnit, bearing: bearing(a, b), stepFree: ed.stepFree };
  });
  const groups: Seg[][] = [];
  for (const s of segs) {
    const g = groups[groups.length - 1]; const last = g?.[g.length - 1];
    if (last && last.name === s.name && Math.abs(angleDiff(last.bearing, s.bearing)) < 25) g.push(s); else groups.push([s]);
  }
  const steps: RouteStep[] = groups.map((g, i) => {
    const meters = g.reduce((s, x) => s + x.meters, 0), name = g[0].name, hasSteps = g.some((x) => !x.stepFree);
    const note = hasSteps ? ' (includes steps)' : '';
    if (i === 0) return { id: 's0', kind: 'depart', at: g[0].a, meters, hasSteps, text: `Leave ${start.shortName} and head ${compass(g[0].bearing)} along ${name}${note}` };
    const d = angleDiff(groups[i - 1][groups[i - 1].length - 1].bearing, g[0].bearing), ad = Math.abs(d), side = d > 0 ? 'right' : 'left';
    const kind: StepKind = ad < 25 ? 'straight' : ad < 60 ? (`slight-${side}` as StepKind) : ad < 135 ? (side as StepKind) : 'uturn';
    const lead = kind === 'straight' ? 'Continue straight' : kind === 'uturn' ? 'Turn around' : `${kind.startsWith('slight') ? 'Bear' : 'Turn'} ${side}`;
    return { id: `s${i}`, kind, at: g[0].a, meters, hasSteps, text: `${lead} onto ${name}${note}` };
  });
  steps.push({ id: 'arrive', kind: 'arrive', at: campusGraph.node(path.nodeIds[path.nodeIds.length - 1]), meters: 0, hasSteps: false, text: `You have arrived at ${dest.name}` });
  return steps;
}

const toRoute = (id: Route['id'], path: PathResult, start: Building, dest: Building, base = 0): Route => ({
  id, nodeIds: path.nodeIds, points: path.nodeIds.map((n) => campusGraph.node(n)),
  outdoorMeters: path.meters, outdoorSeconds: path.meters / WALK_CONFIG.walkingSpeedMps,
  steps: buildSteps(path, start, dest), usesSteps: path.edgeIds.some((eid) => !campusGraph.edge(eid).stepFree),
  extraMeters: id === 'fastest' ? 0 : path.meters - base,
});

/** Shortest walkable route between two building entrances, plus one alternative when a
 *  reasonably different path exists. Pure function over the configured campus graph. */
export function computeRoutes(startBuildingId: string, destBuildingId: string, opts: { stepFreeOnly?: boolean } = {}): RouteOutcome {
  const start = getBuilding(startBuildingId), dest = getBuilding(destBuildingId);
  if (!start || !dest) return { status: 'no-route', reason: 'Unknown building' };
  if (start.id === dest.id) return { status: 'same-building' };
  const fast = campusGraph.shortestPath(start.entranceNodeId, dest.entranceNodeId, { stepFreeOnly: opts.stepFreeOnly });
  if (!fast) return { status: 'no-route', reason: opts.stepFreeOnly ? 'No step-free route is configured between these buildings.' : 'No walkable connection is configured between these buildings.' };
  const routes = [toRoute('fastest', fast, start, dest)];
  const penalty = new Map(fast.edgeIds.map((id) => [id, 3] as const));
  const alt = campusGraph.shortestPath(start.entranceNodeId, dest.entranceNodeId, { stepFreeOnly: opts.stepFreeOnly, penalty });
  if (alt && alt.nodeIds.join() !== fast.nodeIds.join() && alt.meters - fast.meters <= Math.max(150, fast.meters * 0.75)) routes.push(toRoute('alternative', alt, start, dest, fast.meters));
  return { status: 'ok', routes };
}

export interface IndoorPlan {
  configured: boolean;
  steps: (typeof indoorRoutes)[string]['steps'];
  meters: number;
  seconds: number;
  floorLabel: string;
  room: string;
}

/** Floor / room details are always available; indoor routing only where configured. */
export function getIndoorPlan(departmentId: string): IndoorPlan | null {
  const dept = getDepartment(departmentId);
  const b = dept && buildings.find((x) => x.id === dept.buildingId);
  if (!dept || !b) return null;
  const cfg = indoorRoutes[departmentId];
  const floorLabel = b.floors.find((fl) => fl.level === dept.floor)?.label ?? `Floor ${dept.floor}`;
  const steps = cfg?.steps ?? [];
  const meters = steps.reduce((s, x) => s + (x.meters ?? 0), 0);
  const seconds = steps.reduce((s, x) => s + (x.meters ?? 0) / WALK_CONFIG.walkingSpeedMps + (x.floors ?? 0) * (x.via === 'lift' ? WALK_CONFIG.secondsPerFloorLift : WALK_CONFIG.secondsPerFloorStairs), 0);
  return { configured: !!cfg, steps, meters, seconds, floorLabel, room: dept.room };
}
