export const CATEGORIES = Object.freeze(["food", "markets", "culture", "museums", "temples", "nature", "views", "night", "rides", "shopping", "entertainment"]);
export const WORTH_LEVELS = Object.freeze(["must", "recommended", "optional", "skip"]);
export const SETTINGS = Object.freeze(["outdoor", "indoor", "mixed"]);
export const FEE_TYPES = Object.freeze(["free", "paid", "purchase", "mixed"]);
export const FOOD_STYLES = Object.freeze(["street", "treat"]);
export const ACCESS_MODES = Object.freeze(["walking", "transit", "driving"]);

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TIME_PATTERN = /^([01]\d|2\d|3[0-4]):[0-5]\d$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const URL_PATTERN = /^https:\/\/\S+$/;
const WEB_PATTERN = /^https?:\/\/\S+$/;
const IMAGE_PATTERN = /^(https:\/\/\S+|img\/[\w.-]+\.(jpg|jpeg|png|webp))$/;

const isText = value => typeof value === "string" && value.trim().length > 0;
const isTextList = value => Array.isArray(value) && value.every(isText);
const isInterval = value => Array.isArray(value) && value.length === 2 && value.every(time => TIME_PATTERN.test(time)) && value[0] < value[1];

function checkWeeklyHours(hours, problems) {
  if (hours === null) return;
  if (typeof hours !== "object" || Array.isArray(hours)) return problems.push("hours must be null or an object keyed by weekday 0-6");
  for (const [day, intervals] of Object.entries(hours)) {
    if (!/^[0-6]$/.test(day)) problems.push(`hours: weekday ${day} is not 0-6 (0 = Sunday)`);
    if (!Array.isArray(intervals) || !intervals.every(isInterval)) problems.push(`hours[${day}] must be a list of ["HH:MM","HH:MM"] with start < end`);
  }
}

function checkMedia(media, label, problems) {
  if (!media || typeof media !== "object") return problems.push(`${label} must be an object`);
  if (!IMAGE_PATTERN.test(media.url ?? "")) problems.push(`${label}.url must be https or img/<file> inside the pack`);
  for (const field of ["author", "license"]) if (!isText(media[field])) problems.push(`${label}.${field} is required`);
  if (!URL_PATTERN.test(media.link ?? "")) problems.push(`${label}.link must be the https source page`);
}

function checkSections(sections, problems) {
  if (!Array.isArray(sections)) return problems.push("sections must be a list");
  sections.forEach((section, index) => {
    if (!isText(section.title)) problems.push(`sections[${index}].title is required`);
    const hasParagraphs = isTextList(section.paragraphs) && section.paragraphs.length > 0;
    const hasItems = isTextList(section.items) && section.items.length > 0;
    if (!hasParagraphs && !hasItems) problems.push(`sections[${index}] needs paragraphs or items`);
  });
}

export function validatePlace(place, { bounds } = {}) {
  const problems = [];
  if (!ID_PATTERN.test(place.id ?? "")) problems.push("id must be kebab-case");
  for (const field of ["name", "summary", "worthReason", "mapsQuery"]) if (!isText(place[field])) problems.push(`${field} is required`);
  if (typeof place.lat !== "number" || typeof place.lng !== "number") problems.push("lat and lng must be numbers");
  else if (bounds && !(place.lat >= bounds.south && place.lat <= bounds.north && place.lng >= bounds.west && place.lng <= bounds.east)) problems.push("coordinates are outside the destination bounds");
  if (!CATEGORIES.includes(place.category)) problems.push(`category must be one of ${CATEGORIES.join(", ")}`);
  if (!WORTH_LEVELS.includes(place.worth)) problems.push(`worth must be one of ${WORTH_LEVELS.join(", ")}`);
  if (!SETTINGS.includes(place.setting)) problems.push(`setting must be one of ${SETTINGS.join(", ")}`);
  if (!ACCESS_MODES.includes(place.accessMode)) problems.push(`accessMode must be one of ${ACCESS_MODES.join(", ")}`);
  if (!Number.isInteger(place.durationMinutes) || place.durationMinutes < 5 || place.durationMinutes > 600) problems.push("durationMinutes must be an integer between 5 and 600");
  if (!("hours" in place)) problems.push("hours is required (null when there are no opening hours)");
  else checkWeeklyHours(place.hours, problems);
  if (place.preferredHours !== undefined && !(Array.isArray(place.preferredHours) && place.preferredHours.every(isInterval))) problems.push("preferredHours must be a list of intervals");
  if (place.fee !== undefined) {
    if (!FEE_TYPES.includes(place.fee?.type)) problems.push(`fee.type must be one of ${FEE_TYPES.join(", ")}`);
  }
  if (place.cover !== undefined && place.cover !== null) checkMedia(place.cover, "cover", problems);
  (place.gallery ?? []).forEach((media, index) => checkMedia(media, `gallery[${index}]`, problems));
  if (place.sections !== undefined) checkSections(place.sections, problems);
  for (const field of ["highlights"]) if (place[field] !== undefined && !isTextList(place[field])) problems.push(`${field} must be a list of strings`);
  for (const field of ["sources", "hoursSources"]) if (place[field] !== undefined && !(Array.isArray(place[field]) && place[field].every(url => WEB_PATTERN.test(url)))) problems.push(`${field} must be a list of web urls`);
  for (const field of ["website", "wiki"]) if (place[field] !== undefined && !WEB_PATTERN.test(place[field])) problems.push(`${field} must be a web url`);
  if (place.verifiedOn !== undefined && !DATE_PATTERN.test(place.verifiedOn)) problems.push("verifiedOn must be YYYY-MM-DD");
  if (place.foodStyle !== undefined && !FOOD_STYLES.includes(place.foodStyle)) problems.push(`foodStyle must be one of ${FOOD_STYLES.join(", ")}`);
  if (place.ferryMinutes !== undefined && !(Number.isInteger(place.ferryMinutes) && place.ferryMinutes > 0)) problems.push("ferryMinutes must be a positive integer");
  for (const [index, point] of (place.accessPoints ?? []).entries()) {
    if (!isText(point.name) || typeof point.lat !== "number" || typeof point.lng !== "number") problems.push(`accessPoints[${index}] needs name, lat, lng`);
  }
  return problems;
}

export function validateCatalog(places, options) {
  const problems = [];
  const seen = new Set();
  for (const place of places) {
    if (seen.has(place.id)) problems.push(`${place.id}: duplicate id`);
    seen.add(place.id);
    for (const problem of validatePlace(place, options)) problems.push(`${place.id ?? "?"}: ${problem}`);
  }
  return problems;
}
