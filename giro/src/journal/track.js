import { distanceKm } from "../shared/geo.js";

export const SAMPLING = Object.freeze({ maxAccuracyMetres: 60, minMoveKm: 0.04, minSeconds: 60, maxPerDay: 2000, keepDays: 14 });

const toSample = ([lat, lng, accuracy, at]) => ({ lat, lng, accuracy, at });
const toRow = sample => [+sample.lat.toFixed(5), +sample.lng.toFixed(5), Math.round(sample.accuracy), sample.at];

export function shouldKeep(previous, sample, rules = SAMPLING) {
  if (sample.accuracy > rules.maxAccuracyMetres) return false;
  if (!previous) return true;
  return distanceKm(previous, sample) >= rules.minMoveKm || (sample.at - previous.at) / 1000 >= rules.minSeconds;
}

export function trackLengthKm(samples) {
  let total = 0;
  for (let i = 1; i < samples.length; i++) {
    const step = distanceKm(samples[i - 1], samples[i]);
    const minutes = (samples[i].at - samples[i - 1].at) / 60000;
    if (step / Math.max(minutes, 0.5) * 60 < 30) total += step;
  }
  return total;
}

export class TrackRepository {
  constructor(store, destinationId, rules = SAMPLING) {
    this.store = store;
    this.key = `atlantis-journal:${destinationId}`;
    this.rules = rules;
  }

  all() {
    return this.store.read(this.key, {});
  }

  samples(date) {
    return (this.all()[date] ?? []).map(toSample);
  }

  dates() {
    return Object.keys(this.all()).sort().reverse();
  }

  record(sample, date) {
    const days = this.all();
    const rows = days[date] ?? [];
    const last = rows.length ? toSample(rows[rows.length - 1]) : null;
    if (!shouldKeep(last, sample, this.rules)) return false;
    rows.push(toRow(sample));
    days[date] = rows.slice(-this.rules.maxPerDay);
    const kept = Object.keys(days).sort().slice(-this.rules.keepDays);
    this.store.write(this.key, Object.fromEntries(kept.map(day => [day, days[day]])));
    return true;
  }
}
