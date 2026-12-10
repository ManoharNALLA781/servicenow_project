import { useCallback, useEffect, useRef, useState } from 'react';
import { MAP_SIZE } from '../../data/campus';

export interface Viewport { x: number; y: number; k: number }
export interface Box { x: number; y: number; w: number; h: number }
const MIN_K = 1, MAX_K = 4;
const clampVp = (v: Viewport): Viewport => {
  const k = Math.min(MAX_K, Math.max(MIN_K, v.k));
  return { k, x: Math.min(0, Math.max(MAP_SIZE.w - MAP_SIZE.w * k, v.x)), y: Math.min(0, Math.max(MAP_SIZE.h - MAP_SIZE.h * k, v.y)) };
};

/** Pan / zoom state for the SVG map: wheel, drag, pinch, buttons and animated focus. */
export function useViewport() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [vp, setVp] = useState<Viewport>({ x: 0, y: 0, k: 1 });
  const [animating, setAnimating] = useState(false);
  const vpRef = useRef(vp); vpRef.current = vp;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const travel = useRef(0);
  const dragged = useRef(false);
  const timer = useRef<number>();

  const unitsPerPx = () => { const m = svgRef.current?.getScreenCTM?.(); return m && m.a ? 1 / m.a : 1; };
  const toSvg = (cx: number, cy: number) => {
    const m = svgRef.current?.getScreenCTM?.();
    if (!m) return { x: cx, y: cy };
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const apply = useCallback((next: Viewport, animate: boolean) => {
    window.clearTimeout(timer.current);
    setAnimating(animate);
    setVp(clampVp(next));
    if (animate) timer.current = window.setTimeout(() => setAnimating(false), 750);
  }, []);

  const zoomAt = useCallback((factor: number, p: { x: number; y: number }, animate = false) => {
    const c = vpRef.current, k = Math.min(MAX_K, Math.max(MIN_K, c.k * factor));
    apply({ k, x: p.x - (p.x - c.x) * (k / c.k), y: p.y - (p.y - c.y) * (k / c.k) }, animate);
  }, [apply]);

  const center = { x: MAP_SIZE.w / 2, y: MAP_SIZE.h / 2 };
  const zoomIn = useCallback(() => zoomAt(1.45, center, true), [zoomAt]);   // eslint-disable-line react-hooks/exhaustive-deps
  const zoomOut = useCallback(() => zoomAt(1 / 1.45, center, true), [zoomAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const reset = useCallback(() => apply({ x: 0, y: 0, k: 1 }, true), [apply]);
  const focusBox = useCallback((b: Box, o: { pad?: number; maxK?: number } = {}) => {
    const pad = o.pad ?? 70, k = Math.min(o.maxK ?? 2.4, Math.max(1, Math.min(MAP_SIZE.w / (b.w + pad * 2), MAP_SIZE.h / (b.h + pad * 2))));
    apply({ k, x: MAP_SIZE.w / 2 - k * (b.x + b.w / 2), y: MAP_SIZE.h / 2 - k * (b.y + b.h / 2) }, true);
  }, [apply]);

  useEffect(() => {
    const el = svgRef.current; if (!el) return;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0016), toSvg(e.clientX, e.clientY)); };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const bind = {
    onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 1) { travel.current = 0; dragged.current = false; }
      setAnimating(false);
    },
    onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => {
      const prev = pointers.current.get(e.pointerId); if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      const u = unitsPerPx();
      if (pointers.current.size === 1) {
        travel.current += Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y);
        if (travel.current > 5) {
          if (!dragged.current) { dragged.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); }
          const c = vpRef.current; apply({ ...c, x: c.x + (cur.x - prev.x) * u, y: c.y + (cur.y - prev.y) * u }, false);
        }
      } else if (pointers.current.size === 2) {
        dragged.current = true;
        const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)![1];
        const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(cur.x - other.x, cur.y - other.y);
        if (d0 > 0) zoomAt(d1 / d0, toSvg((cur.x + other.x) / 2, (cur.y + other.y) / 2));
      }
      pointers.current.set(e.pointerId, cur);
    },
    onPointerUp: (e: React.PointerEvent<SVGSVGElement>) => { pointers.current.delete(e.pointerId); },
    onPointerCancel: (e: React.PointerEvent<SVGSVGElement>) => { pointers.current.delete(e.pointerId); },
  };

  return { svgRef, vp, animating, bind, zoomIn, zoomOut, reset, focusBox, wasDrag: () => dragged.current };
}
