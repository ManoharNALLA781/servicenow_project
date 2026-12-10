import { useEffect, useState } from 'react';
import { IconAccessible, IconBuilding, IconClock, IconPin, IconSparkles } from '../../components/Icons';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { useCampus } from '../../contexts/CampusContext';
import { departments } from '../../data/departments';
import type { Building } from '../../types/campus';
import type { Navigator } from './useNavigator';

interface Props {
  nav: Navigator;
  onAskAi?: (building: Building) => void;
}

export default function BuildingPanel({ nav, onAskAi }: Props) {
  const { user } = useAuth();
  const { updateBuilding } = useCampus();
  const toast = useToast();
  const b = nav.selectedBuilding;

  const [level, setLevel] = useState(0);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editHours, setEditHours] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLevel(nav.dept && nav.dept.buildingId === b?.id ? nav.dept.floor : 0);
    setEditing(false);
    if (b) {
      setEditName(b.name);
      setEditDesc(b.description);
      setEditHours(b.openHours);
    }
  }, [b?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!b) {
    return (
      <div className="empty-state">
        <IconBuilding />
        <h3>Select a building</h3>
        <p>Click any building on the map or satellite view to inspect floors, departments, services, and office hours.</p>
      </div>
    );
  }

  const depts = departments.filter((d) => d.buildingId === b.id);
  const onFloor = depts.filter((d) => d.floor === level);

  const saveEdit = async () => {
    setSaving(true);
    try {
      await updateBuilding(b.id, { name: editName, description: editDesc, openHours: editHours });
      setEditing(false);
      toast(`Updated ${editName}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update building');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bpanel">
      <header className={`bhead cat-${b.category}`}>
        <span className="eyebrow">{b.category}</span>
        <h2>{b.name}</h2>
        <p>{b.description}</p>
        <div className="meta">
          <span><IconClock /> {b.openHours}</span>
          <span>{depts.length} department{depts.length === 1 ? '' : 's'}</span>
          <span>{b.floors.length} floor{b.floors.length === 1 ? '' : 's'}</span>
        </div>
      </header>

      <div className="actions" style={{ marginTop: 0 }}>
        <button className="primary sm" onClick={() => nav.setDestinationBuilding(b.id)}><IconPin /> Navigate here</button>
        <button className="secondary sm" onClick={() => nav.setStart(b.id)}>Set as start</button>
        {onAskAi && (
          <button type="button" className="secondary sm" onClick={() => onAskAi(b)}>
            <IconSparkles /> Ask AI
          </button>
        )}
        {user?.role === 'admin' && (
          <button type="button" className="secondary sm" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Cancel Edit' : 'Edit Info'}
          </button>
        )}
      </div>

      {editing && user?.role === 'admin' && (
        <div className="wb-actions-panel" style={{ gap: 8 }}>
          <label className="field">
            <span>Building Name</span>
            <input value={editName} onChange={(e) => setEditName(e.target.value)} />
          </label>
          <label className="field">
            <span>Description</span>
            <input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </label>
          <label className="field">
            <span>Opening Hours</span>
            <input value={editHours} onChange={(e) => setEditHours(e.target.value)} />
          </label>
          <button type="button" className="primary sm" disabled={saving} onClick={() => void saveEdit()}>
            {saving ? 'Saving…' : 'Save Building Info'}
          </button>
        </div>
      )}

      <h4>Floors &amp; Departments</h4>
      <div className="floor-tabs" role="tablist">
        {[...b.floors].reverse().map((f) => {
          const count = depts.filter((d) => d.floor === f.level).length;
          return (
            <button
              key={f.level}
              role="tab"
              aria-label={`${f.label}, ${count} department${count === 1 ? '' : 's'}`}
              aria-selected={level === f.level}
              className={level === f.level ? 'on' : ''}
              onClick={() => setLevel(f.level)}
            >
              <b>{f.level === 0 ? 'G' : f.level}</b>
              <small>{count || '–'}</small>
            </button>
          );
        })}
      </div>

      <p className="floor-label">{b.floors.find((f) => f.level === level)?.label}</p>
      {onFloor.length === 0 && <p className="muted">No departments are configured on this floor (prototype data).</p>}
      <ul className="dept-rows">
        {onFloor.map((d) => (
          <li key={d.id} className={nav.dept?.id === d.id ? 'on' : ''}>
            <div>
              <b>{d.name}</b>
              <small>{d.room} · {d.hours}</small>
              <small>{d.staffRole}</small>
            </div>
            <button className="secondary sm" onClick={() => nav.setDestinationDept(d.id)}>Navigate</button>
          </li>
        ))}
      </ul>

      <h4>Building services</h4>
      <div className="chips">{b.services.map((s) => <span key={s} className="chip">{s}</span>)}</div>
      <h4><IconAccessible /> Accessibility</h4>
      <div className="chips">{b.accessibility.map((s) => <span key={s} className="chip">{s}</span>)}</div>
    </div>
  );
}
