import { useEffect, useMemo, useRef, useState } from 'react';
import { IconBuilding, IconSearch, IconX } from '../../components/Icons';
import { searchCampus, type SearchHit } from '../../services/navigation/search';

export default function SearchBox({ onPick }: { onPick: (hit: SearchHit) => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const hits = useMemo(() => searchCampus(q), [q]);
  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close);
  }, []);
  const pick = (h: SearchHit) => { onPick(h); setQ(''); setOpen(false); };

  return (
    <div className="search" ref={box}>
      <IconSearch />
      <input role="combobox" aria-expanded={open && q.length > 0} aria-controls="search-list" aria-label="Search departments, buildings or offices" placeholder="Search departments, buildings, offices…"
        value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          else if (e.key === 'Enter' && hits[active]) { e.preventDefault(); pick(hits[active]); }
          else if (e.key === 'Escape') { setOpen(false); }
        }} />
      {q && <button className="clear" aria-label="Clear search" onClick={() => { setQ(''); setOpen(false); }}><IconX /></button>}
      {open && q.trim() && (
        <ul id="search-list" role="listbox" className="search-list">
          {hits.length === 0 && <li className="none">No matches for “{q}”. Try a department, service or building name.</li>}
          {hits.map((h, i) => (
            <li key={`${h.type}-${h.id}`} role="option" aria-selected={i === active} className={i === active ? 'on' : ''} onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(h); }}>
              <span className={`kind ${h.type}`}>{h.type === 'building' ? <IconBuilding /> : 'D'}</span>
              <span className="txt"><b>{h.title}</b><small>{h.subtitle}</small></span>
              <em>{h.type}</em>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
