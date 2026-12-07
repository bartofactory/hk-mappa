import { LATEST_MINUTE } from "../shared/time.js";

export const MAX_WAIT_MINUTES = 60;
export const MIN_USEFUL_VISIT = 20;

export function minimumVisit(duration) {
  return Math.min(duration, Math.max(MIN_USEFUL_VISIT, duration * 0.6));
}

export function visitWindow(intervals, duration, arrival) {
  const need = minimumVisit(duration);
  let firstLongWait = null;
  for (const [opens, closes] of intervals) {
    const start = Math.max(arrival, opens);
    if (start + need > closes) continue;
    const wait = start - arrival;
    if (wait > MAX_WAIT_MINUTES) {
      firstLongWait ??= opens;
      continue;
    }
    return { start, end: Math.min(start + duration, closes), wait };
  }
  if (firstLongWait !== null) {
    return { reason: firstLongWait >= LATEST_MINUTE ? { code: "AFTER_CLOSING", arrival } : { code: "WAIT_TOO_LONG", opens: firstLongWait } };
  }
  const openAtArrival = intervals.find(([opens, closes]) => opens <= arrival && arrival < closes);
  return { reason: openAtArrival ? { code: "CLOSES_SOON", arrival, closes: openAtArrival[1] } : { code: "CLOSED", arrival } };
}
