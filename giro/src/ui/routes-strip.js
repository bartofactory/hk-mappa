import { escapeHtml } from "../shared/html.js";
import { clockFromMinutes } from "../shared/time.js";
import { legacy } from "./legacy-bridge.js";

const photoOf = place => place?.cover && (place.cover.url.startsWith("img/") ? null : place.cover.url.replace(/\/\d+px-([^/]+)$/, "/330px-$1"));

function cardHtml(route, placesById, imagesFolder) {
  const stops = route.placeIds.map(id => placesById.get(id)).filter(Boolean);
  const photos = stops.filter(place => place.cover).slice(0, 3).map(place => {
    const url = photoOf(place) ?? `${imagesFolder}${place.cover.url.slice(4)}`;
    return `<img src="${escapeHtml(url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
  }).join("") || "<span></span>";
  const window = route.startMinutes != null ? ` · ${clockFromMinutes(route.startMinutes)}-${clockFromMinutes(route.endMinutes)}` : "";
  return `<button type="button" class="rcard" data-route="${escapeHtml(route.id)}">
    <span class="kind">${route.kind === "community" ? "Dal web" : "Nostro"}</span>
    <span class="imgs">${photos}</span>
    <b>${escapeHtml(route.title)}</b>
    <small>${stops.length} tappe${window}${route.summary ? ` · ${escapeHtml(route.summary)}` : ""}</small>
    ${route.source ? `<span class="src">Fonte: ${escapeHtml(route.source.name)}</span>` : ""}
  </button>`;
}

export function startRoutesStrip({ routes, places, pack }) {
  const slot = document.querySelector("#routes");
  const placesById = new Map(places.map(place => [place.id, place]));
  const usable = routes.filter(route => route.placeIds.filter(id => placesById.has(id)).length >= 2);
  if (!slot || !usable.length) return;
  const ordered = [...usable.filter(route => route.kind === "community"), ...usable.filter(route => route.kind !== "community")];
  slot.innerHTML = `<div class="rtl"><b>Percorsi pronti</b><small>tocca per farne il tuo giro</small></div>
    <div class="strip">${ordered.map(route => cardHtml(route, placesById, `${pack.folder}img/`)).join("")}</div>`;
  slot.hidden = false;
  slot.addEventListener("click", event => {
    const card = event.target.closest("[data-route]");
    if (card) legacy().applyRoute(card.dataset.route);
  });
}
