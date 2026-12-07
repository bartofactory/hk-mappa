import { distanceKm } from "../shared/geo.js";

export const DRIFT = Object.freeze({ offRouteKm: 0.4, nearOtherKm: 0.3 });

export function planDrift({ stops, position }, rules = DRIFT) {
  if (!position || stops.length < 2) return null;
  const [next, ...later] = stops;
  const toNext = distanceKm(position, next);
  if (toNext <= rules.offRouteKm) return null;
  const closer = later
    .map(stop => ({ stop, km: distanceKm(position, stop) }))
    .filter(candidate => candidate.km <= rules.nearOtherKm && candidate.km < toNext / 2)
    .sort((a, b) => a.km - b.km)[0];
  return closer ? { kind: "near_other_stop", expected: next, instead: closer.stop } : null;
}
