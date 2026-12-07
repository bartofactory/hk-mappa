export const DAY_MINUTES = 1440;
export const LOGICAL_DAY_START = 300;
export const LATEST_MINUTE = 1740;

export function minutesFromClock(text) {
  const [hours, minutes] = String(text).split(":").map(Number);
  return hours * 60 + minutes;
}

export function clockFromMinutes(minutes) {
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60) % 24;
  return `${hours}:${String(((rounded % 60) + 60) % 60).padStart(2, "0")}`;
}

export function paddedClock(minutes) {
  const rounded = Math.round(minutes);
  return `${String(Math.floor(rounded / 60)).padStart(2, "0")}:${String(rounded % 60).padStart(2, "0")}`;
}

export function durationText(minutes) {
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} min`;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return `${hours} ${hours === 1 ? "ora" : "ore"}${rest ? ` e ${rest}` : ""}`;
}

export function addDays(isoDate, days) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function weekdayOf(isoDate) {
  return new Date(`${isoDate}T12:00:00Z`).getUTCDay();
}

export function italianDate(isoDate) {
  const match = String(isoDate ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${+match[3]}/${+match[2]}/${match[1]}` : "";
}

export const WEEKDAY_NAMES = Object.freeze(["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"]);
export const WEEKDAY_SHORT = Object.freeze(["dom", "lun", "mar", "mer", "gio", "ven", "sab"]);
