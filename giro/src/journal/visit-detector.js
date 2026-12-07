import { distanceKm, nearest } from "../shared/geo.js";

export const DWELL = Object.freeze({ radiusKm: 0.075, minMinutes: 5 });

export function detectDwell(samples, places, rules = DWELL) {
  const last = samples[samples.length - 1];
  if (!last) return null;
  const closest = nearest(places, last);
  if (!closest || closest.km > rules.radiusKm) return null;
  let since = last.at;
  for (let i = samples.length - 2; i >= 0 && distanceKm(samples[i], closest.item) <= rules.radiusKm; i--) since = samples[i].at;
  const minutes = (last.at - since) / 60000;
  return minutes >= rules.minMinutes ? { place: closest.item, since, minutes } : null;
}
