import type { Point } from '../../types/campus';

export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** Compass bearing in degrees, clockwise from north (map up). */
export const bearing = (a: Point, b: Point) => ((Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI + 360) % 360;

/** Signed difference b − a in (−180, 180]; positive means a right (clockwise) turn. */
export const angleDiff = (a: number, b: number) => ((b - a + 540) % 360) - 180;

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = (deg: number) => COMPASS[Math.round(deg / 45) % 8];

export const polylineLength = (pts: Point[]) => pts.slice(1).reduce((s, p, i) => s + distance(pts[i], p), 0);

export function sampleAlong(pts: Point[], spacing: number): { x: number; y: number; angle: number }[] {
  const out: { x: number; y: number; angle: number }[] = [];
  let carry = spacing / 2;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], len = distance(a, b);
    if (len === 0) continue;
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    for (let d = carry; d < len; d += spacing) out.push({ x: a.x + ((b.x - a.x) * d) / len, y: a.y + ((b.y - a.y) * d) / len, angle });
    carry = spacing - ((len - carry) % spacing);
    if (carry > spacing) carry -= spacing;
  }
  return out;
}

export function bbox(pts: Point[]) {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
