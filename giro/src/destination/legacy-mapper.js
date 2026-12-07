import { warningFeed } from "../weather/warning-feeds.js";
import { fetchJson, fetchText } from "../platform/http.js";
import { escapeHtml } from "../shared/html.js";

const LEGACY_CATEGORY = Object.freeze({
  food: "cibo", markets: "mercati", culture: "cultura", museums: "musei", temples: "templi", nature: "natura",
  views: "panorami", night: "notte", rides: "giri", shopping: "shopping", entertainment: "svago",
});
const TASTE_GROUP = Object.freeze({ musei: "cultura", templi: "cultura", panorami: "natura", shopping: "mercati", svago: "notte" });
const LEGACY_ICON = Object.freeze({
  metro: "mtr", subway: "mtr", train: "mtr", rail: "mtr", bus: "bus", tram: "tram", "light-rail": "tram", lrt: "tram",
  ferry: "nave", boat: "nave", taxi: "taxi", walk: "piedi", walking: "piedi",
});
const LEGACY_SETTING = Object.freeze({ outdoor: "fuori", indoor: "dentro", mixed: "misto" });
const LEGACY_FEE = Object.freeze({ free: "gratis", paid: "pagamento", purchase: "consumazione", mixed: "misto" });
const WORTH_VALUE = Object.freeze({ must: 3, recommended: 2, optional: 1.2, skip: 0.6 });
const WORTH_SECTION = Object.freeze({ must: "citta", recommended: "citta", optional: "domani", skip: "skip" });
const WEEKDAYS = ["0", "1", "2", "3", "4", "5", "6"];
const COMMONS_THUMB = /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/)\d+px-([^/]+)$/;

const legacyMode = mode => mode && { t: mode.label, ic: LEGACY_ICON[mode.icon] ?? "bus" };
const tasteOf = category => TASTE_GROUP[LEGACY_CATEGORY[category]] ?? LEGACY_CATEGORY[category] ?? "altro";
const thumbnailOf = url => url.replace(COMMONS_THUMB, "$1330px-$2");

function legacyHours(hours) {
  if (hours === null) return { h: [["00:00", "24:00"]] };
  const weekly = Object.fromEntries(WEEKDAYS.map(day => [day, hours[day] ?? []]));
  return { h: WEEKDAYS.map(day => weekly[day]).find(intervals => intervals.length) ?? [], hw: weekly };
}

function legacyPhoto(place, imagesFolder) {
  const cover = place.cover;
  if (!cover) return {};
  if (cover.url.startsWith("img/")) {
    const file = cover.url.slice(4).replace(/\.jpg$/, "");
    return { foto: [file, cover.author, cover.license, cover.link], images: imagesFolder };
  }
  return { img: cover.url, thumb: thumbnailOf(cover.url), imgCredit: { autore: cover.author, licenza: cover.license, link: cover.link } };
}

export function toLegacyPlace(place, pack) {
  const legacy = {
    id: place.id,
    s: WORTH_SECTION[place.worth],
    v: WORTH_VALUE[place.worth],
    worth: place.worth,
    worthReason: place.worthReason,
    nome: place.name,
    localName: place.localName,
    lat: place.lat,
    lng: place.lng,
    cat: LEGACY_CATEGORY[place.category] ?? "altro",
    info: place.summary,
    perche: place.why,
    tipico: place.highlights,
    dur: place.durationMinutes,
    ar: LEGACY_SETTING[place.setting],
    esp: place.exposed,
    pasto: place.meal,
    cibo: place.foodStyle,
    ...legacyHours(place.hours),
    orari_note: place.hoursNote,
    fonti_orari: place.hoursSources,
    pref: place.preferredHours,
    gm: place.mapsQuery,
    modo: place.accessMode,
    mezzo: place.transitHint,
    come: place.gettingThere && escapeHtml(place.gettingThere),
    cons: place.tip,
    galleria: place.gallery?.map(media => ({ url: media.url, autore: media.author, licenza: media.license, link: media.link, did: media.caption })),
    scheda: place.sections?.map(section => ({ t: section.title, p: section.paragraphs, l: section.items })),
    sito: place.website,
    wiki: place.wiki,
    fonti: place.sources,
    verificato: place.verifiedOn,
    ferryMinutes: place.ferryMinutes,
    molo: place.entranceName,
    ...legacyPhoto(place, `${pack.folder}img/`),
  };
  if (place.fee) legacy.ingresso = { tipo: LEGACY_FEE[place.fee.type], prezzo: place.fee.price ?? null, note: place.fee.note ?? null, url: place.fee.url ?? null };
  const [otherEnd] = place.accessPoints ?? [];
  if (otherEnd) legacy.altro = { lat: otherEnd.lat, lng: otherEnd.lng, q: otherEnd.mapsQuery ?? otherEnd.name, nome: otherEnd.name };
  for (const key of Object.keys(legacy)) if (legacy[key] === undefined) delete legacy[key];
  return legacy;
}

function weatherPointRule(pack) {
  const rules = pack.weather.pointAreas ?? [];
  if (!rules.length) return undefined;
  const fallback = Object.keys(pack.weather.points)[0];
  const matches = (rule, point) => point.lat >= (rule.south ?? -90) && point.lat <= (rule.north ?? 90) && point.lng >= (rule.west ?? -180) && point.lng <= (rule.east ?? 180);
  return point => rules.find(rule => matches(rule, point))?.point ?? fallback;
}

function legacyWarnings(pack) {
  const source = pack.weather.warnings;
  if (!source || !source.feed || source.feed === "none") return undefined;
  const feed = warningFeed(source.feed);
  return {
    source: source.source,
    severeHint: source.severeHint,
    async load() {
      if (feed.format === "json") return feed.read(await fetchJson(source.url, { cache: "no-store" }));
      return feed.read(await fetchText(source.url));
    },
  };
}

export function toLegacyRoute(route, placeIds) {
  const tastes = [...new Set((route.categories ?? []).map(tasteOf))];
  const legacy = {
    id: route.id,
    t: route.title,
    ic: LEGACY_CATEGORY[route.categories?.[0]] ?? "altro",
    ids: route.placeIds.filter(id => placeIds.has(id)),
    cat: tastes,
    ini: route.startMinutes,
    fine: route.endMinutes,
    kind: route.kind,
    fonte: route.source,
    sommario: route.summary,
  };
  if (route.needsWalking) legacy.poco = false;
  return legacy;
}

function sourcesHtmlOf(pack) {
  if (pack.sourcesHtml) return pack.sourcesHtml;
  const links = (pack.sources ?? []).slice(0, 6).map(url => {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(host)}</a>`;
  });
  return `Orari e informazioni da ${links.join(", ") || "fonti ufficiali"}. Possono cambiare: in caso di dubbio guarda Google Maps. Tempi stimati in linea d'aria. Meteo <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>. Mappe &copy; OpenStreetMap. Foto da Wikimedia Commons, autori e licenze sulle foto.`;
}

export function toLegacyDestination(pack, places, routes) {
  const placeIds = new Set(places.map(place => place.id));
  const covered = places.filter(place => place.worth === "must" && place.cover).slice(0, 9).map(place => place.id);
  const categoryLabels = Object.fromEntries(Object.entries(pack.categoryLabels ?? {}).map(([key, label]) => [LEGACY_CATEGORY[key], label]));
  const transit = pack.transit ?? {};
  return {
    id: pack.id,
    name: pack.name,
    timeZone: pack.timeZone,
    center: pack.center,
    bounds: pack.bounds,
    images: `${pack.folder}img/`,
    categoryLabels,
    onboarding: {
      mixedMobilityHint: pack.onboarding?.mixedMobilityHint ?? (transit.mixedHint ? `oltre i 20 minuti ${transit.mixedHint}` : undefined),
      treatHint: pack.onboarding?.treatHint,
      seen: pack.onboarding?.seen ?? covered,
    },
    areas: pack.areas ?? {},
    zones: pack.zones ?? [],
    divide: pack.divide ?? undefined,
    transit: {
      defaultMode: legacyMode(transit.defaultMode),
      closed: transit.closed ? { from: transit.closed.from, to: transit.closed.to, mode: legacyMode(transit.closed.mode) } : undefined,
      corridors: (transit.corridors ?? []).map(corridor => ({ ...corridor, mode: legacyMode(corridor.mode) })),
      mixedHint: transit.mixedHint,
      lastServiceHint: transit.lastServiceHint,
      crossingHint: transit.crossingHint,
    },
    themedRoutes: routes.map(route => toLegacyRoute(route, placeIds)).filter(route => route.ids.length >= 2),
    weather: {
      points: pack.weather.points,
      pointOf: weatherPointRule(pack),
      credit: pack.weather.credit,
      warnings: legacyWarnings(pack),
    },
    sourcesHtml: sourcesHtmlOf(pack),
  };
}
