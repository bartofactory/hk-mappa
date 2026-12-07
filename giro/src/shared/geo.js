const EARTH_RADIUS_KM = 6371;
const toRadians = degrees => degrees * Math.PI / 180;

export function distanceKm(a, b) {
  const deltaLat = toRadians(b.lat - a.lat);
  const deltaLng = toRadians(b.lng - a.lng);
  const h = Math.sin(deltaLat / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(deltaLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function distanceText(km) {
  return km < 1 ? `${Math.round(km * 100) * 10} m` : `${km.toFixed(1).replace(".", ",")} km`;
}

function planarOffsetKm(point, origin) {
  return [(point.lng - origin.lng) * 111.32 * Math.cos(toRadians(origin.lat)), (point.lat - origin.lat) * 110.57];
}

export function distanceToSegment(point, start, end) {
  const [ax, ay] = planarOffsetKm(start, point);
  const [bx, by] = planarOffsetKm(end, point);
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const fraction = lengthSquared ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared)) : 0;
  return { fraction, km: Math.hypot(ax + fraction * dx, ay + fraction * dy) };
}

export function isInside(bounds, point) {
  return point.lat >= bounds.south && point.lat <= bounds.north && point.lng >= bounds.west && point.lng <= bounds.east;
}

export function nearest(items, point, locate = item => item) {
  let best = null;
  let bestKm = Infinity;
  for (const item of items) {
    const km = distanceKm(point, locate(item));
    if (km < bestKm) {
      bestKm = km;
      best = item;
    }
  }
  return best ? { item: best, km: bestKm } : null;
}
