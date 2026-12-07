import { trackLengthKm } from "./track.js";

export function buildDayLog({ visits, samples, placesById }) {
  const entries = visits
    .map(visit => ({ ...visit, place: placesById.get(visit.placeId) }))
    .filter(entry => entry.place);
  const times = [...samples.map(sample => sample.at), ...entries.map(entry => entry.at)];
  return {
    entries,
    samples,
    walkedKm: trackLengthKm(samples),
    startedAt: times.length ? Math.min(...times) : null,
    endedAt: times.length ? Math.max(...times) : null,
  };
}
