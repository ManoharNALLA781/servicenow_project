export const formatDistance = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
export const formatDuration = (s: number) => (s < 45 ? 'under 1 min' : `${Math.max(1, Math.round(s / 60))} min`);
