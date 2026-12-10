import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCampus } from '../../contexts/CampusContext';
import { getDepartment } from '../../data/departments';
import { computeRoutes, getIndoorPlan } from '../../services/navigation/route';

const LAST_START = 'campus-triage.lastStart';
export type Tab = 'directions' | 'place';

/** Navigation state. The URL is the source of truth for destination (?dept= / ?building=) and
 *  start (?from=), so Phase 1 triage links, the request list and shared links all work. */
export function useNavigator() {
  const { getBuildingById } = useCampus();
  const [params, setParams] = useSearchParams();
  const dept = getDepartment(params.get('dept') ?? '');
  const destBuilding = getBuildingById(dept?.buildingId ?? params.get('building') ?? '');
  const start = getBuildingById(params.get('from') ?? '');
  const [tab, setTab] = useState<Tab>('directions');
  const [selectedId, setSelectedId] = useState<string | null>(destBuilding?.id ?? null);
  const [stepFree, setStepFree] = useState(false);
  const [routeIdx, setRouteIdx] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const [picking, setPicking] = useState(false);
  const [lastStart, setLastStart] = useState<string | null>(() => { try { return localStorage.getItem(LAST_START); } catch { return null; } });

  const update = useCallback((fn: (p: URLSearchParams) => void) => setParams((cur) => { const n = new URLSearchParams(cur); fn(n); return n; }, { replace: true }), [setParams]);

  useEffect(() => { // new destination → show directions and highlight its building
    if (destBuilding) { setSelectedId(destBuilding.id); setTab('directions'); setRouteIdx(0); }
  }, [destBuilding?.id, dept?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const outcome = useMemo(() => (start && destBuilding ? computeRoutes(start.id, destBuilding.id, { stepFreeOnly: stepFree }) : null), [start?.id, destBuilding?.id, stepFree, replayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const routes = outcome?.status === 'ok' ? outcome.routes : [];
  const route = routes[Math.min(routeIdx, routes.length - 1)];
  const altRoute = routes.length > 1 ? routes[routeIdx === 0 ? 1 : 0] : undefined;
  const indoor = dept ? getIndoorPlan(dept.id) : null;

  return {
    dept, destBuilding, start, outcome, route, altRoute, routes, routeIdx, indoor, tab, setTab, selectedId, stepFree, replayKey, picking, lastStart,
    selectedBuilding: getBuildingById(selectedId ?? ''),
    setDestinationDept: (id: string) => { setPicking(false); update((p) => { p.set('dept', id); p.delete('building'); }); },
    setDestinationBuilding: (id: string) => { setPicking(false); update((p) => { p.set('building', id); p.delete('dept'); }); },
    clearDestination: () => { setPicking(false); update((p) => { p.delete('dept'); p.delete('building'); p.delete('from'); }); },
    setStart: (id: string) => { setPicking(false); setRouteIdx(0); setReplayKey((k) => k + 1); setLastStart(id); try { localStorage.setItem(LAST_START, id); } catch { /* ignore */ } update((p) => p.set('from', id)); },
    clearStart: () => { setPicking(false); update((p) => { p.delete('from'); }); },
    selectBuilding: (id: string) => { setSelectedId(id); setTab('place'); },
    setPicking, setStepFree: (v: boolean) => { setStepFree(v); setRouteIdx(0); },
    chooseRoute: (i: number) => { setRouteIdx(i); setReplayKey((k) => k + 1); },
    recalculate: () => setReplayKey((k) => k + 1),
  };
}
export type Navigator = ReturnType<typeof useNavigator>;
