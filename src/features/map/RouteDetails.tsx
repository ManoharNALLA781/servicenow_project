import { IconAccessible, IconArrowUp, IconFlag, IconPin, IconRefresh, IconStairs, IconTarget } from '../../components/Icons';
import { formatDistance, formatDuration } from '../../services/navigation/format';
import type { RouteStep, StepKind } from '../../services/navigation/route';
import type { Point } from '../../types/campus';
import type { Navigator } from './useNavigator';

const ROT: Record<StepKind, number> = { depart: 0, straight: 0, 'slight-left': -40, 'slight-right': 40, left: -90, right: 90, uturn: 180, arrive: 0 };
const StepIcon = ({ kind }: { kind: StepKind }) => kind === 'arrive' ? <IconFlag /> : kind === 'depart' ? <IconPin /> : <span style={{ display: 'inline-flex', transform: `rotate(${ROT[kind]}deg)` }}><IconArrowUp /></span>;

interface Props { nav: Navigator; onFocus: (p: Point) => void; onFit: () => void }

export default function RouteDetails({ nav, onFocus, onFit }: Props) {
  const { outcome, route, indoor, dept } = nav;
  if (!outcome) return null;

  if (outcome.status === 'no-route') return (
    <section className="route-box warn" role="alert"><h3>No route found</h3><p>{outcome.reason}</p>
      {nav.stepFree && <button className="secondary" onClick={() => nav.setStepFree(false)}>Allow routes with steps</button>}</section>
  );

  const indoorBlock = dept && indoor && (
    <section className="indoor" aria-label="Indoor directions">
      <h3>Inside {nav.destBuilding?.shortName}</h3>
      <p className="where"><b>{indoor.floorLabel}</b> · {indoor.room}</p>
      {indoor.configured ? (
        <ol>{indoor.steps.map((s, i) => (
          <li key={i}><span className="ico">{s.floors ? <IconStairs /> : <IconArrowUp />}</span><span>{s.text}{s.floors ? ` (${s.floors} floor${s.floors > 1 ? 's' : ''} by ${s.via})` : ''}</span>{s.meters ? <em>{s.meters} m</em> : null}</li>
        ))}</ol>
      ) : (
        <p className="notice-warn">Indoor routing isn’t configured for this building (prototype). The outdoor route ends at the main entrance — then head to {indoor.floorLabel}, {indoor.room} and follow the signage.</p>
      )}
    </section>
  );

  if (outcome.status === 'same-building') return (
    <section className="route-box"><h3>You are already here</h3><p>Your starting point and destination are in the same building.</p>{indoorBlock}</section>
  );

  const r = route!;
  const indoorSec = indoor?.configured ? indoor.seconds : 0, indoorM = indoor?.configured ? indoor.meters : 0;
  return (
    <section className="route-box" aria-label="Route">
      {nav.routes.length > 1 && (
        <div className="route-tabs" role="tablist">
          {nav.routes.map((x, i) => (
            <button key={x.id} role="tab" aria-selected={nav.routeIdx === i} className={nav.routeIdx === i ? 'on' : ''} onClick={() => nav.chooseRoute(i)}>
              {x.id === 'fastest' ? 'Fastest' : 'Alternative'}<small>{x.id === 'fastest' ? formatDistance(x.outdoorMeters) : `+${formatDistance(x.extraMeters)}`}</small>
            </button>
          ))}
        </div>
      )}
      <div className="stats" data-testid="route-summary">
        <div><small>Outdoor distance</small><b>{formatDistance(r.outdoorMeters)}</b></div>
        <div><small>Walking time</small><b>{formatDuration(r.outdoorSeconds + indoorSec)}</b></div>
        <div><small>{indoorM ? 'Incl. indoor' : 'Outdoor only'}</small><b>{indoorM ? `+${indoorM} m` : '—'}</b></div>
      </div>
      {r.usesSteps && <p className="notice-warn">This route includes a stepped path.</p>}
      <label className="toggle"><input type="checkbox" checked={nav.stepFree} onChange={(e) => nav.setStepFree(e.target.checked)} /><span className="track" /><span><IconAccessible /> Step-free route only</span></label>

      <ol className="steps" data-testid="route-steps">
        {r.steps.map((s: RouteStep) => (
          <li key={s.id}>
            <button onClick={() => onFocus(s.at)} aria-label={`${s.text}. Show on map`}>
              <span className={`ico k-${s.kind}`}><StepIcon kind={s.kind} /></span>
              <span className="txt">{s.text}</span>{s.meters > 0 && <em>{formatDistance(s.meters)}</em>}
            </button>
          </li>
        ))}
      </ol>
      {indoorBlock}
      <div className="actions">
        <button className="secondary" onClick={nav.recalculate}><IconRefresh /> Recalculate route</button>
        <button className="secondary" onClick={onFit}><IconTarget /> Fit route</button>
      </div>
      <p className="fine">Distances use the configured sample walking graph (1 map unit = 0.42 m) at 1.3 m/s. Indoor figures appear only where indoor routes are configured.</p>
    </section>
  );
}
