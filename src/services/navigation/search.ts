import { buildings } from '../../data/campus';
import { departments } from '../../data/departments';

export interface SearchHit { type: 'department' | 'building'; id: string; title: string; subtitle: string; score: number }

const norm = (s: string) => s.toLowerCase();
const compact = (s: string) => norm(s).replace(/[^a-z0-9]/g, '');
const starts = (text: string, t: string) => norm(text).startsWith(t) || compact(text).startsWith(compact(t));
const contains = (text: string, t: string) => norm(text).includes(t) || compact(text).includes(compact(t));

/** Every query token must match somewhere; name matches outrank services, roles and rooms. */
export function searchCampus(query: string, limit = 8): SearchHit[] {
  const tokens = norm(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const hits: SearchHit[] = [];
  const rank = (fields: [string, number][]) => {
    let total = 0;
    for (const t of tokens) {
      const best = Math.max(0, ...fields.map(([text, w]) => (starts(text, t) ? w + 10 : contains(text, t) ? w : 0)));
      if (!best) return 0;
      total += best;
    }
    return total;
  };
  for (const d of departments) {
    const b = buildings.find((x) => x.id === d.buildingId);
    const score = rank([[d.name, 100], [d.services.join(' '), 55], [d.staffRole, 45], [b?.name ?? '', 30], [d.room, 20]]);
    if (score) hits.push({ type: 'department', id: d.id, title: d.name, subtitle: `${b?.shortName ?? ''} · Floor ${d.floor} · ${d.room}`, score });
  }
  for (const b of buildings) {
    const score = rank([[b.name, 90], [b.shortName, 90], [b.services.join(' '), 40], [b.description, 25]]);
    if (score) hits.push({ type: 'building', id: b.id, title: b.name, subtitle: `${b.floors.length} floor${b.floors.length > 1 ? 's' : ''} · ${departments.filter((d) => d.buildingId === b.id).length} departments`, score });
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
