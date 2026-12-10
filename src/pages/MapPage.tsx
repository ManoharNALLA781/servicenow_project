import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IconHome, IconMinus, IconPlus, IconSparkles, IconTarget, IconX } from '../components/Icons';
import { useCampus } from '../contexts/CampusContext';
import { CAMPUS_DATA_NOTICE } from '../data/campus';
import BuildingPanel from '../features/map/BuildingPanel';
import CampusMap from '../features/map/CampusMap';
import DirectionsPanel from '../features/map/DirectionsPanel';
import GlobeView from '../features/map/GlobeView';
import SatelliteView from '../features/map/SatelliteView';
import SearchBox from '../features/map/SearchBox';
import { useNavigator } from '../features/map/useNavigator';
import { useViewport } from '../features/map/useViewport';
import ChatPanel from '../features/triage/ChatPanel';
import { bbox } from '../services/navigation/geometry';
import type { Building, BuildingCategory } from '../types/campus';

export type MapMode = 'globe' | 'satellite' | 'map';

const CATEGORY_FILTERS: Array<{ id: BuildingCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Places' },
  { id: 'administration', label: 'Administration' },
  { id: 'academic', label: 'Academic' },
  { id: 'services', label: 'Library & Services' },
  { id: 'residential', label: 'Hostels' },
  { id: 'recreation', label: 'Amenities' },
  { id: 'gate', label: 'Gate & Transit' },
];

/** Smart Campus Navigator with 3D Globe, Satellite View, Interactive Map View, and integrated Campus AI Agent. */
export default function MapPage() {
  const campus = useCampus();
  const nav = useNavigator();
  const view = useViewport();
  const [params, setParams] = useSearchParams();
  const { focusBox } = view;
  const route = nav.route;

  const initialMode = (params.get('mode') as MapMode) || 'map';
  const [mode, setModeState] = useState<MapMode>(
    initialMode === 'globe' || initialMode === 'satellite' ? initialMode : 'map',
  );
  const [view3D, setView3D] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<BuildingCategory | 'all'>('all');
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState<string | null>(null);

  const setMode = (next: MapMode) => {
    setModeState(next);
    setParams((cur) => {
      const n = new URLSearchParams(cur);
      if (next === 'map') n.delete('mode');
      else n.set('mode', next);
      return n;
    }, { replace: true });
  };

  useEffect(() => {
    const s = nav.destBuilding?.shape;
    if (s) focusBox({ x: s.x, y: s.y, w: s.w, h: s.h }, { pad: 150, maxK: 2.2 });
    else view.reset();
  }, [nav.destBuilding?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const fit = () => { if (route) focusBox(bbox(route.points), { pad: 110, maxK: 2.2 }); };
  useEffect(() => {
    if (route) focusBox(bbox(route.points), { pad: 110, maxK: 2.2 });
  }, [nav.start?.id, nav.destBuilding?.id, nav.routeIdx, nav.stepFree, nav.replayKey, !!route]); // eslint-disable-line react-hooks/exhaustive-deps

  const onBuilding = (id: string) => (nav.picking ? nav.setStart(id) : nav.selectBuilding(id));

  const handleAskAiAboutBuilding = (b: Building) => {
    setAiPrompt(`What departments and services are available in ${b.name}?`);
    setAiOpen(true);
  };

  const handleAgentNavigate = (target: { deptId?: string; buildingId?: string; fromId?: string }) => {
    setModeState('map');
    setParams((cur) => {
      const n = new URLSearchParams(cur);
      n.delete('mode');
      if (target.deptId) {
        n.set('dept', target.deptId);
        n.delete('building');
      } else if (target.buildingId) {
        n.set('building', target.buildingId);
        n.delete('dept');
      }
      if (target.fromId) n.set('from', target.fromId);
      return n;
    }, { replace: true });
    setAiOpen(false);
  };

  return (
    <div className="page wide">
      <div className="map-head">
        <div>
          <h1>Smart Campus Digital Twin &amp; Navigator</h1>
          <p className="lead">{campus.campusLabel}</p>
        </div>
        <div className="map-head-right">
          <div className="mode-seg" role="tablist" aria-label="Campus view mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'globe'}
              className={mode === 'globe' ? 'on' : ''}
              onClick={() => setMode('globe')}
            >
              3D Globe
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'satellite'}
              className={mode === 'satellite' ? 'on' : ''}
              onClick={() => setMode('satellite')}
            >
              Satellite
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'map'}
              className={mode === 'map' ? 'on' : ''}
              onClick={() => setMode('map')}
            >
              Map View
            </button>
          </div>
          <button type="button" className="primary sm" onClick={() => setAiOpen((v) => !v)}>
            <IconSparkles /> {aiOpen ? 'Close Campus AI' : 'Ask Campus AI'}
          </button>
        </div>
      </div>

      {/* Category Filter Pills & Prototype Notice */}
      <div className="map-filter-row">
        <div className="cat-pills" role="group" aria-label="Filter buildings by category">
          {CATEGORY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`chip btn${categoryFilter === f.id ? ' on' : ''}`}
              onClick={() => setCategoryFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="notice">{CAMPUS_DATA_NOTICE}</span>
      </div>

      <div className="map-layout">
        <div className={`map-stage${mode === 'map' && view3D ? ' perspective-3d' : ''}`}>
          {mode === 'globe' ? (
            <GlobeView
              destBuilding={nav.destBuilding}
              onEnterCampus={() => setMode('satellite')}
            />
          ) : mode === 'satellite' ? (
            <SatelliteView
              buildings={campus.buildings}
              selectedId={nav.selectedId}
              destId={nav.destBuilding?.id}
              startId={nav.start?.id}
              categoryFilter={categoryFilter}
              picking={nav.picking}
              onBuildingClick={onBuilding}
            />
          ) : (
            <>
              <CampusMap
                vp={view.vp}
                animating={view.animating}
                svgRef={view.svgRef}
                bind={view.bind}
                wasDrag={view.wasDrag}
                selectedId={nav.selectedId}
                destId={nav.destBuilding?.id}
                startId={nav.start?.id}
                destDepartment={nav.dept}
                categoryFilter={categoryFilter}
                route={nav.route}
                altRoute={nav.altRoute}
                replayKey={nav.replayKey}
                picking={nav.picking}
                onBuildingClick={onBuilding}
                onAltClick={() => nav.chooseRoute(nav.routeIdx === 0 ? 1 : 0)}
              />
              <div className="map-controls" role="group" aria-label="Map controls">
                <button onClick={view.zoomIn} aria-label="Zoom in"><IconPlus /></button>
                <button onClick={view.zoomOut} aria-label="Zoom out"><IconMinus /></button>
                <button onClick={view.reset} aria-label="Reset view"><IconHome /></button>
                <button onClick={fit} disabled={!route} aria-label="Fit route"><IconTarget /></button>
                <button
                  onClick={() => setView3D((v) => !v)}
                  className={view3D ? 'active-3d' : ''}
                  aria-pressed={view3D}
                  aria-label="Toggle 3D perspective"
                  title="Toggle 3D Perspective"
                >
                  <span style={{ fontSize: '0.68rem', fontWeight: 700 }}>{view3D ? '2D' : '3D'}</span>
                </button>
              </div>
              {nav.picking && (
                <div className="pick-banner" role="status">
                  Click a building to set it as your starting point{' '}
                  <button onClick={() => nav.setPicking(false)} aria-label="Cancel picking"><IconX /></button>
                </div>
              )}
              <div className="legend" aria-hidden="true">
                <span><i className="lg route" />Route</span>
                <span><i className="lg road" />Road</span>
                <span><i className="lg steps" />Steps</span>
                <span><i className="lg door" />Entrance</span>
              </div>
            </>
          )}
        </div>

        <aside className="nav-panel">
          <SearchBox
            onPick={(h) => {
              if (h.type === 'department') nav.setDestinationDept(h.id);
              else nav.selectBuilding(h.id);
            }}
          />
          <div className="seg" role="tablist">
            <button role="tab" aria-selected={nav.tab === 'directions'} className={nav.tab === 'directions' ? 'on' : ''} onClick={() => nav.setTab('directions')}>Directions</button>
            <button role="tab" aria-selected={nav.tab === 'place'} className={nav.tab === 'place' ? 'on' : ''} onClick={() => nav.setTab('place')}>Building info</button>
          </div>
          <div className="panel-body" key={nav.tab}>
            {nav.tab === 'directions' ? (
              <DirectionsPanel nav={nav} onFocus={(p) => focusBox({ x: p.x, y: p.y, w: 0, h: 0 }, { pad: 120, maxK: 2.6 })} onFit={fit} />
            ) : (
              <BuildingPanel nav={nav} onAskAi={handleAskAiAboutBuilding} />
            )}
          </div>
        </aside>
      </div>

      {/* Integrated Campus AI Agent Drawer */}
      {aiOpen && (
        <div className="map-ai-drawer" role="dialog" aria-label="Campus AI Assistant">
          <div className="map-ai-head">
            <strong>Campus AI Assistant</strong>
            <button type="button" className="secondary sm" onClick={() => setAiOpen(false)}>Close</button>
          </div>
          <ChatPanel
            compact
            selectedBuildingId={nav.selectedBuilding?.id ?? nav.destBuilding?.id}
            selectedBuildingName={nav.selectedBuilding?.name ?? nav.destBuilding?.name}
            initialPrompt={aiPrompt}
            onNavigateMap={handleAgentNavigate}
          />
        </div>
      )}
    </div>
  );
}
