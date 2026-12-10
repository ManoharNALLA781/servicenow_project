import { IconBuilding, IconClock } from '../../components/Icons';
import { getBuilding } from '../../data/campus';
import type { Department } from '../../types';

export default function DepartmentCard({ dept }: { dept: Department }) {
  const b = getBuilding(dept.buildingId);
  const floor = b?.floors.find((f) => f.level === dept.floor)?.label ?? `Floor ${dept.floor}`;
  return (
    <section className="dept-card" aria-label={`${dept.name} details`}>
      <header><span className="dept-icon"><IconBuilding /></span><div><h3>{dept.name}</h3><small>{b?.name}</small></div></header>
      <dl>
        <div><dt>Floor</dt><dd>{floor}</dd></div>
        <div><dt>Room</dt><dd>{dept.room}</dd></div>
        <div><dt><IconClock /> Hours</dt><dd>{dept.hours}</dd></div>
        <div><dt>Responsible role</dt><dd>{dept.staffRole}</dd></div>
        <div><dt>Contact</dt><dd className={dept.contact ? '' : 'muted'}>{dept.contact ?? 'Not configured'}</dd></div>
      </dl>
      <div className="chips">{dept.services.map((s) => <span key={s} className="chip">{s}</span>)}</div>
    </section>
  );
}
