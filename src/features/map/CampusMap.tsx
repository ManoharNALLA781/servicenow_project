import { useMemo } from 'react';
import { useCampus } from '../../contexts/CampusContext';
import { decor, MAP_SIZE } from '../../data/campus';
import { departments } from '../../data/departments';
import type { Department } from '../../types';
import type { BuildingCategory } from '../../types/campus';
import { campusGraph, type Route } from '../../services/navigation/route';
import { polylineLength, sampleAlong } from '../../services/navigation/geometry';
import type { Viewport } from './useViewport';

interface Props {
  vp: Viewport; animating: boolean; svgRef: React.RefObject<SVGSVGElement>; bind: Record<string, unknown>;
  selectedId?: string | null; destId?: string | null; startId?: string | null; destDepartment?: Department | null;
  categoryFilter?: BuildingCategory | 'all';
  route?: Route; altRoute?: Route; replayKey: number; picking: boolean;
  onBuildingClick: (id: string) => void; onAltClick: () => void; wasDrag: () => boolean;
}

const pathD = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
const pill = (text: string) => Math.max(70, text.length * 6.4 + 22);

export default function CampusMap(p: Props) {
  const { buildings } = useCampus();
  const { vp, route } = p;
  const s = 1 / Math.sqrt(vp.k); // keep markers readable while zooming
  const dest = buildings.find((b) => b.id === p.destId);
  const start = buildings.find((b) => b.id === p.startId);
  const arrows = useMemo(() => (route ? sampleAlong(route.points, 58) : []), [route]);
  const d = route ? pathD(route.points) : '';
  const alt = p.altRoute ? pathD(p.altRoute.points) : '';
  const entrance = (id: string) => campusGraph.node(buildings.find((b) => b.id === id)!.entranceNodeId);

  return (
    <svg ref={p.svgRef} className={`campus-svg${p.picking ? ' picking' : ''}`} viewBox={`0 0 ${MAP_SIZE.w} ${MAP_SIZE.h}`} role="application" aria-label="Interactive campus map" {...p.bind}>
      <defs>
        <filter id="bshadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#0b1020" floodOpacity=".28" /></filter>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="var(--map-grid)" strokeWidth="1" /></pattern>
      </defs>
      <g className="vp" style={{ transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.k})`, transformOrigin: '0 0', transition: p.animating ? 'transform .7s cubic-bezier(.2,.8,.2,1)' : 'none' }}>
        <rect width={MAP_SIZE.w} height={MAP_SIZE.h} className="map-ground" />
        <rect width={MAP_SIZE.w} height={MAP_SIZE.h} fill="url(#grid)" />

        {decor.map((it, i) => it.kind === 'lawn' ? <rect key={i} x={it.x} y={it.y} width={it.w} height={it.h} rx="22" className="lawn" />
          : it.kind === 'pond' ? <g key={i}><ellipse cx={it.x + it.w! / 2} cy={it.y + it.h! / 2} rx={it.w! / 2} ry={it.h! / 2} className="pond" /><text x={it.x + it.w! / 2} y={it.y + it.h! / 2 + 4} className="decor-label" textAnchor="middle">{it.label}</text></g>
          : it.kind === 'parking' ? <g key={i}><rect x={it.x} y={it.y} width={it.w} height={it.h} rx="8" className="parking" /><text x={it.x + it.w! / 2} y={it.y + it.h! / 2 + 4} className="decor-label" textAnchor="middle">{it.label}</text></g>
          : it.kind === 'plaza' ? <g key={i}><circle cx={it.x} cy={it.y} r={it.r} className="plaza" /><circle cx={it.x} cy={it.y} r={it.r! - 12} className="plaza-inner" /></g>
          : <circle key={i} cx={it.x} cy={it.y} r={it.r} className="tree" />)}

        {/* walkable network */}
        {campusGraph.allEdges().map((ed) => { const a = campusGraph.node(ed.from), b = campusGraph.node(ed.to); return <line key={`o${ed.id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={ed.kind === 'road' ? 'road-edge' : 'path-edge'} />; })}
        {campusGraph.allEdges().map((ed) => { const a = campusGraph.node(ed.from), b = campusGraph.node(ed.to); return <line key={`f${ed.id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={ed.kind === 'road' ? 'road' : 'footpath'} />; })}
        {campusGraph.allEdges().filter((ed) => !ed.stepFree).map((ed) => { const a = campusGraph.node(ed.from), b = campusGraph.node(ed.to); return <line key={`s${ed.id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="steps-edge" />; })}
        <text x="500" y="520" className="road-label" transform="rotate(-90 500 520)" textAnchor="middle">MAIN AVENUE</text>

        {/* buildings */}
        {buildings.map((b) => {
          const { x, y, w, h } = b.shape;
          const role = b.id === p.destId ? 'destination' : b.id === p.startId ? 'start' : b.id === p.selectedId ? 'selected' : 'idle';
          const dimmed = p.categoryFilter && p.categoryFilter !== 'all' && b.category !== p.categoryFilter && role === 'idle';
          const n = departments.filter((dp) => dp.buildingId === b.id).length;
          const door = entrance(b.id);
          return (
            <g key={b.id} className={`bld cat-${b.category} role-${role}${dimmed ? ' dimmed' : ''}`} data-building={b.id} data-role={role} tabIndex={0} role="button"
              aria-label={`${b.name}, ${n} department${n === 1 ? '' : 's'}`}
              onClick={() => { if (!p.wasDrag()) p.onBuildingClick(b.id); }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onBuildingClick(b.id); } }}>
              {role !== 'idle' && <rect x={x - 7} y={y - 7} width={w + 14} height={h + 14} rx="16" className="halo" />}
              <rect x={x} y={y} width={w} height={h} rx="11" className="bld-body" filter="url(#bshadow)" />
              <rect x={x} y={y} width={w} height="7" rx="3" className="bld-band" />
              <text x={x + w / 2} y={y + h / 2 + (h >= 60 ? 0 : 5)} className="bld-name" textAnchor="middle">{b.shortName}</text>
              {h >= 60 && n > 0 && <text x={x + w / 2} y={y + h / 2 + 17} className="bld-sub" textAnchor="middle">{n} department{n > 1 ? 's' : ''} · {b.floors.length} floor{b.floors.length > 1 ? 's' : ''}</text>}
              {h >= 60 && n === 0 && <text x={x + w / 2} y={y + h / 2 + 17} className="bld-sub" textAnchor="middle">Landmark</text>}
              <circle cx={door.x} cy={door.y} r="5.5" className="door" />
            </g>
          );
        })}

        {/* alternative route (clickable) */}
        {alt && <g className="alt-route" onClick={p.onAltClick}><path d={alt} className="alt-hit" /><path d={alt} className="alt-line" /></g>}

        {/* active route */}
        {route && route.points.length > 1 && (
          <g key={`${p.replayKey}-${route.nodeIds.join('')}`} className="route" data-testid="route-path">
            <path d={d} className="route-halo" />
            <path d={d} className="route-draw" pathLength={1} />
            <path d={d} className="route-flow" />
            {arrows.map((a, i) => <polygon key={i} className="route-arrow" points="-5,-5.5 6,0 -5,5.5 -2,0" transform={`translate(${a.x} ${a.y}) rotate(${a.angle})`} />)}
            <circle r="5.5" className="walker"><animateMotion dur={`${Math.max(5, polylineLength(route.points) / 55)}s`} begin="1.1s" repeatCount="indefinite" path={d} /></circle>
          </g>
        )}

        {/* markers */}
        {start && (() => { const e = entrance(start.id); return (
          <g transform={`translate(${e.x} ${e.y}) scale(${s})`} className="marker-start" data-testid="start-marker"><circle r="16" className="pulse" /><circle r="9" className="start-dot" /><circle r="3.5" fill="#fff" />
            <g transform="translate(0 -26)"><rect x={-pill('You are here') / 2} y="-12" width={pill('You are here')} height="22" rx="11" className="pill-start" /><text className="pill-text" textAnchor="middle" y="3">You are here</text></g></g>); })()}
        {dest && (() => { const bx = dest.shape.x + dest.shape.w / 2, by = dest.shape.y; const label = p.destDepartment ? p.destDepartment.name : dest.shortName;
          const sub = p.destDepartment ? `Floor ${p.destDepartment.floor} · ${p.destDepartment.room.replace(' (sample)', '')}` : dest.name; return (
          <g transform={`translate(${bx} ${by + 2}) scale(${s})`} className="marker-dest" data-testid="dest-marker">
            <path d="M0 0C-12-14-17-22-17-32A17 17 0 1 1 17-32C17-22 12-14 0 0Z" className="pin" /><circle cy="-32" r="6.5" fill="#fff" />
            <g transform="translate(0 -62)"><rect x={-pill(label) / 2} y="-15" width={pill(label)} height="34" rx="10" className="pill-dest" /><text className="pill-text" textAnchor="middle" y="1">{label}</text><text className="pill-sub" textAnchor="middle" y="13">{sub}</text></g></g>); })()}
      </g>
    </svg>
  );
}
