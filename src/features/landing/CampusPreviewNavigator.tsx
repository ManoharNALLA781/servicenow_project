import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconAccessible, IconHome, IconMinus, IconPin, IconPlus, IconRefresh, IconTarget } from '../../components/Icons';
import { buildings, CAMPUS_DATA_NOTICE, getBuilding } from '../../data/campus';
import { departments, getDepartment } from '../../data/departments';
import { bbox } from '../../services/navigation/geometry';
import { formatDistance, formatDuration } from '../../services/navigation/format';
import { computeRoutes, getIndoorPlan } from '../../services/navigation/route';
import CampusMap from '../map/CampusMap';
import { useViewport } from '../map/useViewport';

interface Props {
  routedDeptId: string;
}

export default function CampusPreviewNavigator({ routedDeptId }: Props) {
  const [deptId, setDeptId] = useState(routedDeptId || 'scholarship');
  const [startId, setStartId] = useState('main-gate');
  const [stepFree, setStepFree] = useState(false);
  const [routeIdx, setRouteIdx] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const [view3D, setView3D] = useState(false);
  const view = useViewport();
  const { focusBox } = view;

  useEffect(() => {
    if (routedDeptId && getDepartment(routedDeptId)) {
      setDeptId(routedDeptId);
      setRouteIdx(0);
      setReplayKey((k) => k + 1);
    }
  }, [routedDeptId]);

  const dept = getDepartment(deptId) ?? departments[0];
  const destBuilding = getBuilding(dept.buildingId)!;
  const startBuilding = getBuilding(startId);

  const outcome = useMemo(
    () => (startBuilding ? computeRoutes(startBuilding.id, destBuilding.id, { stepFreeOnly: stepFree }) : null),
    [startBuilding, destBuilding.id, stepFree],
  );
  const routes = outcome?.status === 'ok' ? outcome.routes : [];
  const route = routes[Math.min(routeIdx, Math.max(0, routes.length - 1))];
  const altRoute = routes.length > 1 ? routes[routeIdx === 0 ? 1 : 0] : undefined;
  const indoor = getIndoorPlan(dept.id);

  useEffect(() => {
    if (route) {
      focusBox(bbox(route.points), { pad: 110, maxK: 2.1 });
    } else if (destBuilding) {
      focusBox(destBuilding.shape, { pad: 150, maxK: 2.1 });
    }
  }, [destBuilding.id, startId, routeIdx, stepFree, replayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const fit = () => { if (route) focusBox(bbox(route.points), { pad: 110, maxK: 2.1 }); };

  return (
    <div className="embedded-map-wrap">
      <div className="map-layout">
        <div className={`map-stage${view3D ? ' perspective-3d' : ''}`}>
          <CampusMap
            vp={view.vp}
            animating={view.animating}
            svgRef={view.svgRef}
            bind={view.bind}
            wasDrag={view.wasDrag}
            selectedId={destBuilding.id}
            destId={destBuilding.id}
            startId={startBuilding?.id}
            destDepartment={dept}
            route={route}
            altRoute={altRoute}
            replayKey={replayKey}
            picking={false}
            onBuildingClick={(id) => {
              const matchingDept = departments.find((d) => d.buildingId === id);
              if (matchingDept) setDeptId(matchingDept.id);
              else setStartId(id);
            }}
            onAltClick={() => setRouteIdx(routeIdx === 0 ? 1 : 0)}
          />
          <div className="map-controls" role="group" aria-label="Embedded map controls">
            <button type="button" onClick={view.zoomIn} aria-label="Zoom in"><IconPlus /></button>
            <button type="button" onClick={view.zoomOut} aria-label="Zoom out"><IconMinus /></button>
            <button type="button" onClick={view.reset} aria-label="Reset view"><IconHome /></button>
            <button type="button" onClick={fit} disabled={!route} aria-label="Fit route"><IconTarget /></button>
            <button
              type="button"
              onClick={() => setView3D((v) => !v)}
              className={view3D ? 'active-3d' : ''}
              aria-pressed={view3D}
              aria-label="Toggle 3D perspective"
              title="Toggle 3D Perspective"
            >
              <span style={{ fontSize: '0.68rem', fontWeight: 700 }}>{view3D ? '2D' : '3D'}</span>
            </button>
          </div>
          <div className="legend" aria-hidden="true">
            <span><i className="lg route" />Route</span>
            <span><i className="lg road" />Road</span>
            <span><i className="lg steps" />Steps</span>
            <span><i className="lg door" />Entrance</span>
          </div>
        </div>

        <aside className="nav-panel">
          <div className="panel-body">
            <div className="dir">
              <section className="banner">
                <div>
                  <span className="eyebrow">Destination Department</span>
                  <h2>{dept.name}</h2>
                  <p>{destBuilding.name} · {dept.room}</p>
                </div>
              </section>

              <div className="dept-card">
                <dl>
                  <div><dt>DEPARTMENT</dt><dd>{dept.name}</dd></div>
                  <div><dt>BUILDING</dt><dd>{destBuilding.name}</dd></div>
                  <div><dt>FLOOR</dt><dd>{dept.floor === 0 ? 'Ground Floor (sample)' : `Floor ${dept.floor} (sample)`}</dd></div>
                  <div><dt>ROOM</dt><dd>{dept.room}</dd></div>
                  <div><dt>CONTACT ROLE</dt><dd>{dept.staffRole}</dd></div>
                </dl>
              </div>

              <div className="start-picker">
                <div className="action-grid">
                  <div className="action-box">
                    <label htmlFor="preview-start">Starting Point</label>
                    <select id="preview-start" value={startId} onChange={(e) => { setStartId(e.target.value); setReplayKey((k) => k + 1); }}>
                      {buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <div className="action-box">
                    <label htmlFor="preview-dept">Switch Department</label>
                    <select id="preview-dept" value={dept.id} onChange={(e) => { setDeptId(e.target.value); setReplayKey((k) => k + 1); }}>
                      {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                </div>
                <label className="toggle">
                  <input type="checkbox" checked={stepFree} onChange={(e) => { setStepFree(e.target.checked); setRouteIdx(0); }} />
                  <span className="track" />
                  <span><IconAccessible /> Step-free accessible route</span>
                </label>
              </div>

              {outcome?.status === 'same-building' && (
                <div className="route-box">
                  <h3>You are already at {destBuilding.shortName}</h3>
                  <p className="muted">Proceed to {dept.room} inside the building.</p>
                </div>
              )}

              {route && (
                <div className="route-box">
                  <div className="stats">
                    <div><small>Outdoor distance</small><b>{formatDistance(route.outdoorMeters)}</b></div>
                    <div><small>Walking time</small><b>{formatDuration(route.outdoorSeconds + (indoor?.configured ? indoor.seconds : 0))}</b></div>
                    <div><small>Indoor plan</small><b>{indoor?.configured ? `+${indoor.meters} m` : 'Sample only'}</b></div>
                  </div>
                  <ol className="steps" style={{ marginTop: 10 }}>
                    {route.steps.slice(0, 5).map((s) => (
                      <li key={s.id}>
                        <button type="button" onClick={() => focusBox({ x: s.at.x, y: s.at.y, w: 0, h: 0 }, { pad: 120, maxK: 2.5 })}>
                          <span className={`ico k-${s.kind}`}><IconPin /></span>
                          <span className="txt">{s.text}</span>
                          {s.meters > 0 && <em>{formatDistance(s.meters)}</em>}
                        </button>
                      </li>
                    ))}
                  </ol>
                  <div className="actions">
                    <button type="button" className="secondary sm" onClick={() => { setStartId('main-gate'); setStepFree(false); setReplayKey((k) => k + 1); }}>
                      <IconRefresh /> Reset Route
                    </button>
                    <Link className="primary sm" to={`/map?dept=${dept.id}&from=${startId}`}>
                      Open Full Navigator
                    </Link>
                  </div>
                </div>
              )}
              <p className="fine">{CAMPUS_DATA_NOTICE}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
