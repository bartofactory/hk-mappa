import { escapeHtml } from "../shared/html.js";
import { durationText } from "../shared/time.js";
import { icon } from "./legacy-bridge.js";

const MODE_ICON = Object.freeze({ ferry: "nave", bus: "bus", train: "mtr", rail: "mtr", metro: "mtr", taxi: "taxi", walk: "piedi", coach: "bus" });

const directionsUrl = (point, mode) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(point.mapsQuery ?? `${point.lat},${point.lng}`)}&travelmode=${mode}`;

export function connectionOptionHtml(option) {
  const facts = [
    option.minutes ? `${durationText(option.minutes)} di viaggio` : "",
    option.frequency,
    option.firstDeparture && option.lastDeparture ? `dalle ${option.firstDeparture} alle ${option.lastDeparture}` : "",
    option.price,
  ].filter(Boolean).map(escapeHtml).join(" · ");
  const steps = (option.steps ?? []).map(step => `<li>${escapeHtml(step)}</li>`).join("");
  const links = [
    option.fromPoint ? `<a href="${directionsUrl(option.fromPoint, "transit")}" target="_blank" rel="noopener">Portami a ${escapeHtml(option.fromPoint.name)}</a>` : "",
    option.booking ? `<a href="${escapeHtml(option.booking)}" target="_blank" rel="noopener">Orari e biglietti</a>` : "",
  ].join("");
  return `<div class="conn">
    <h4>${icon(MODE_ICON[option.mode] ?? "bus")}${escapeHtml(option.title)}${option.recommended ? '<span class="best">Consigliato</span>' : ""}</h4>
    <div class="facts">${facts}</div>
    ${option.recommended && option.recommendedReason ? `<div class="why">${escapeHtml(option.recommendedReason)}</div>` : ""}
    ${option.border ? `<div class="border"><b>${escapeHtml(option.border.name)}</b>${option.border.notes ? `: ${escapeHtml(option.border.notes)}` : ""}</div>` : ""}
    ${steps ? `<ol>${steps}</ol>` : ""}
    ${option.cons ? `<div class="facts">Attenzione: ${escapeHtml(option.cons)}</div>` : ""}
    <div class="links">${links}</div>
  </div>`;
}

export function practicalHtml(pack) {
  if (!pack.practical?.length) return "";
  return `<div class="practical">${pack.practical.map(section =>
    `<h5>${escapeHtml(section.title)}</h5><ul>${(section.items ?? []).map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`).join("")}</div>`;
}
