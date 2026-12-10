import { Link } from 'react-router-dom';
import { IconPin, IconX } from '../../components/Icons';
import { buildings } from '../../data/campus';
import { departments } from '../../data/departments';
import type { Point } from '../../types/campus';
import DepartmentCard from './DepartmentCard';
import RouteDetails from './RouteDetails';
import type { Navigator } from './useNavigator';

const Stepper = ({ step }: { step: 1 | 2 | 3 }) => (
  <ol className="stepper" aria-label="Navigation progress">
    {['Destination', 'Starting point', 'Directions'].map((l, i) => <li key={l} className={i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''}><span>{i + 1}</span>{l}</li>)}
  </ol>
);

export default function DirectionsPanel({ nav, onFocus, onFit }: { nav: Navigator; onFocus: (p: Point) => void; onFit: () => void }) {
  const { dept, destBuilding, start } = nav;
  if (!destBuilding) {
    const quick = ['scholarship', 'exam', 'it', 'finance', 'hostel'].map((id) => departments.find((d) => d.id === id)!);
    return (
      <div className="empty-state">
        <IconPin /><h3>Where do you need to go?</h3>
        <p>Search above, tap a building on the map, or pick a common office. Reported an issue? The assistant sends you here automatically.</p>
        <div className="chips">{quick.map((d) => <button key={d.id} className="chip btn" onClick={() => nav.setDestinationDept(d.id)}>{d.name}</button>)}</div>
        <Link className="secondary" to="/assistant">Report an issue with the assistant</Link>
      </div>
    );
  }
  const startOptions = buildings;
  return (
    <div className="dir">
      <Stepper step={start ? 3 : 2} />
      <section className="banner">
        <div>
          <span className="eyebrow">{dept ? 'Your destination' : 'Destination building'}</span>
          <h2>{dept ? `You need to visit the ${dept.name}` : destBuilding.name}</h2>
          <p>{dept ? `${destBuilding.name} · ${dept.room}` : destBuilding.description}</p>
        </div>
        <button className="icon-btn" aria-label="Clear destination" onClick={nav.clearDestination}><IconX /></button>
      </section>
      {dept && !start && <DepartmentCard dept={dept} />}

      <section className="start-picker" aria-label="Starting point">
        <h3>{start ? 'Starting point' : 'Where are you now?'}</h3>
        <div className="chips">
          {nav.lastStart && nav.lastStart !== start?.id && startOptions.some((b) => b.id === nav.lastStart) && (
            <button className="chip btn last" onClick={() => nav.setStart(nav.lastStart!)}>Last used: {startOptions.find((b) => b.id === nav.lastStart)!.shortName}</button>
          )}
          {['main-gate', 'hostel-block', 'canteen', 'library-it', 'student-centre'].map((id) => {
            const b = startOptions.find((x) => x.id === id)!;
            return <button key={id} className={`chip btn${start?.id === id ? ' on' : ''}`} aria-pressed={start?.id === id} onClick={() => nav.setStart(id)}>{b.shortName}</button>;
          })}
        </div>
        <div className="row">
          <select aria-label="Choose starting building" value={start?.id ?? ''} onChange={(e) => e.target.value && nav.setStart(e.target.value)}>
            <option value="">Select a building…</option>
            {startOptions.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button className={`secondary${nav.picking ? ' on' : ''}`} onClick={() => nav.setPicking(!nav.picking)}>{nav.picking ? 'Cancel' : 'Pick on map'}</button>
        </div>
        {!start && <p className="fine">Routes begin at the building entrance you choose — the prototype does not track live position.</p>}
      </section>

      {start && <RouteDetails nav={nav} onFocus={onFocus} onFit={onFit} />}
      {dept && start && <DepartmentCard dept={dept} />}
    </div>
  );
}
