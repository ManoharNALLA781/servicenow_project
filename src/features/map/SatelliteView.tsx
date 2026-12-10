import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { IconHome, IconMinus, IconPin, IconPlus, IconTarget } from '../../components/Icons';
import { useCampus } from '../../contexts/CampusContext';
import { departments } from '../../data/departments';
import type { Building, BuildingCategory } from '../../types/campus';

interface Props {
  buildings: Building[];
  selectedId?: string | null;
  destId?: string | null;
  startId?: string | null;
  categoryFilter: BuildingCategory | 'all';
  picking: boolean;
  onBuildingClick: (id: string) => void;
}

export default function SatelliteView({
  buildings,
  selectedId,
  destId,
  startId,
  categoryFilter,
  picking,
  onBuildingClick,
}: Props) {
  const campus = useCampus();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number; moved: boolean }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
    moved: false,
  });

  const visibleBuildings = categoryFilter === 'all' ? buildings : buildings.filter((b) => b.category === categoryFilter);

  // Real MapLibre Satellite Map when tile URL & campus coords are configured
  useEffect(() => {
    if (!campus.satelliteConfigured || !campus.satelliteTileUrl || campus.lat === null || campus.lng === null) return;
    if (!mapContainerRef.current) return;

    const map = new MapLibreMap({
      container: mapContainerRef.current,
      center: [campus.lng, campus.lat],
      zoom: 16.5,
      pitch: 45,
      style: {
        version: 8,
        sources: {
          satellite: {
            type: 'raster',
            tiles: [campus.satelliteTileUrl],
            tileSize: 256,
            attribution: campus.satelliteAttribution || 'Configured Satellite Provider',
          },
        },
        layers: [{ id: 'satellite-layer', type: 'raster', source: 'satellite' }],
      },
    });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [campus.satelliteConfigured, campus.satelliteTileUrl, campus.satelliteAttribution, campus.lat, campus.lng]);

  const zoomIn = () => {
    if (mapRef.current) mapRef.current.zoomIn();
    else setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))));
  };

  const zoomOut = () => {
    if (mapRef.current) mapRef.current.zoomOut();
    else setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))));
  };

  const resetView = () => {
    if (mapRef.current && campus.lat !== null && campus.lng !== null) {
      mapRef.current.flyTo({ center: [campus.lng, campus.lat], zoom: 16.5, pitch: 45 });
    } else {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  };

  const focusSelected = () => {
    const target = buildings.find((b) => b.id === (destId || selectedId));
    if (!target) return resetView();
    if (mapRef.current && target.lat && target.lng) {
      mapRef.current.flyTo({ center: [target.lng, target.lat], zoom: 17.5 });
      return;
    }
    const pos = target.satellitePos;
    if (pos) {
      setZoom(1.45);
      setPan({ x: (50 - pos.xPct) * 3.5, y: (50 - pos.yPct) * 2.5 });
    }
  };

  if (campus.satelliteConfigured) {
    return (
      <div className="sat-stage" data-testid="satellite-view">
        <div ref={mapContainerRef} className="sat-maplibre" />
        <div className="sat-status-pill">
          <span className="sat-dot live" />
          <span>AI CAMPUS · SATELLITE CONNECTED</span>
        </div>
        <div className="map-controls" role="group" aria-label="Satellite map controls">
          <button type="button" onClick={zoomIn} aria-label="Zoom in"><IconPlus /></button>
          <button type="button" onClick={zoomOut} aria-label="Zoom out"><IconMinus /></button>
          <button type="button" onClick={resetView} aria-label="Reset view"><IconHome /></button>
          <button type="button" onClick={focusSelected} aria-label="Fit campus"><IconTarget /></button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`sat-stage${picking ? ' picking' : ''}`}
      data-testid="satellite-view"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.sat-marker') || (e.target as HTMLElement).closest('.map-controls')) return;
        dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y, moved: false };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.sx;
        const dy = e.clientY - dragRef.current.sy;
        if (Math.abs(dx) + Math.abs(dy) > 4) dragRef.current.moved = true;
        setPan({
          x: Math.max(-240, Math.min(240, dragRef.current.ox + dx)),
          y: Math.max(-180, Math.min(180, dragRef.current.oy + dy)),
        });
      }}
      onPointerUp={() => { dragRef.current.active = false; }}
      onPointerLeave={() => { dragRef.current.active = false; }}
    >
      <div
        className="sat-canvas"
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
      >
        <img
          src="/images/satellite-campus.jpg"
          alt="Prototype aerial campus view fallback"
          className="sat-bg-img"
          draggable={false}
        />
        <div className="sat-scrim" />

        {visibleBuildings.map((b) => {
          const pos = b.satellitePos ?? { xPct: 50, yPct: 50 };
          const isDest = b.id === destId;
          const isSelected = b.id === selectedId || isDest;
          const isStart = b.id === startId;
          const deptList = departments.filter((d) => d.buildingId === b.id);
          const subLabel = deptList.length > 0
            ? `${b.floors.length} Floors · ${deptList[0].name}${deptList.length > 1 ? ` +${deptList.length - 1}` : ''}`
            : `${b.floors.length} Floor${b.floors.length > 1 ? 's' : ''} · ${b.category}`;

          return (
            <button
              key={b.id}
              type="button"
              className={`sat-marker${isSelected ? ' selected' : ''}${isStart ? ' start' : ''}`}
              style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
              data-sat-building={b.id}
              onClick={() => onBuildingClick(b.id)}
            >
              {isSelected && <span className="sat-gold-dot" aria-hidden="true" />}
              {isStart && <span className="sat-start-tag">START</span>}
              <div className="sat-marker-title">
                <IconPin />
                <span>{b.name}</span>
              </div>
              <div className="sat-marker-sub">{subLabel}</div>
            </button>
          );
        })}
      </div>

      {/* Bottom-left prototype fallback status badge */}
      <div className="sat-status-pill" title="Set SATELLITE_TILE_URL and CAMPUS_LAT/CAMPUS_LNG on backend for live imagery">
        <span className="sat-dot fallback" />
        <span>AI CAMPUS · PROTOTYPE AERIAL FALLBACK</span>
      </div>

      {picking && (
        <div className="pick-banner" role="status">
          Click any building marker to set it as your starting point
        </div>
      )}

      {/* Bottom-right zoom & reset controls matching reference */}
      <div className="map-controls sat-controls" role="group" aria-label="Satellite map controls">
        <button type="button" onClick={zoomIn} aria-label="Zoom in"><IconPlus /></button>
        <button type="button" onClick={zoomOut} aria-label="Zoom out"><IconMinus /></button>
        <button type="button" onClick={resetView} aria-label="Reset orientation"><IconHome /></button>
        <button type="button" onClick={focusSelected} aria-label="Fit to campus"><IconTarget /></button>
      </div>
    </div>
  );
}
