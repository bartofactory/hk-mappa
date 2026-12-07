import { distanceKm, isInside } from "../shared/geo.js";

function insideRing(ring, point) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [latI, lngI] = ring[i];
    const [latJ, lngJ] = ring[j];
    const crosses = (latI > point.lat) !== (latJ > point.lat) && point.lng < (lngJ - lngI) * (point.lat - latI) / (latJ - latI) + lngI;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function containsPoint(pack, point) {
  if (!isInside(pack.bounds, point)) return false;
  return pack.boundary?.length ? pack.boundary.some(ring => insideRing(ring, point)) : true;
}

export function nearestZoneKm(pack, point) {
  let best = Infinity;
  for (const [, lat, lng] of pack.zones ?? []) best = Math.min(best, distanceKm(point, { lat, lng }));
  return best;
}

const NEAR_ZONE_KM = 1.5;
const AT_ZONE_KM = 0.6;

export function locateDestination(packs, point) {
  const inBounds = packs.filter(pack => isInside(pack.bounds, point));
  const inside = inBounds.filter(pack => containsPoint(pack, point) || nearestZoneKm(pack, point) <= AT_ZONE_KM);
  const candidates = inside.length ? inside : inBounds.filter(pack => nearestZoneKm(pack, point) <= NEAR_ZONE_KM);
  if (candidates.length < 2) return candidates[0] ?? null;
  return candidates.reduce((best, pack) => nearestZoneKm(pack, point) < nearestZoneKm(best, point) ? pack : best);
}

export function sideOfDivide(divide, point) {
  if (!divide) return "x";
  let latitude = divide.steps[0][1];
  for (const [fromLongitude, lineLatitude] of divide.steps) if (point.lng >= fromLongitude) latitude = lineLatitude;
  return point.lat < latitude ? divide.southSide : divide.northSide;
}
