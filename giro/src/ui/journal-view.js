import { escapeHtml } from "../shared/html.js";
import { distanceText } from "../shared/geo.js";
import { durationText } from "../shared/time.js";
import { buildDayLog } from "../journal/day-log.js";
import { icon, legacy } from "./legacy-bridge.js";

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export class JournalView {
  constructor({ track, visits, timeZone, destinationName }) {
    this.track = track;
    this.visits = visits;
    this.destinationName = destinationName;
    this.clock = new Intl.DateTimeFormat("it-IT", { timeZone, hour: "2-digit", minute: "2-digit" });
    this.dayName = new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
    this.element = document.createElement("div");
    this.element.className = "journal";
    this.element.hidden = true;
    this.element.setAttribute("role", "dialog");
    this.element.setAttribute("aria-modal", "true");
    this.element.innerHTML = `<div class="jh"><button type="button" data-close aria-label="Chiudi">&lsaquo;</button><div><b>La tua giornata</b><small></small></div></div><div class="jmap"></div><div class="jbody"></div>`;
    document.body.append(this.element);
    this.element.addEventListener("click", event => this.handle(event));
    addEventListener("popstate", () => { if (!this.element.hidden) this.close(false); });
  }

  dates() {
    return [...new Set([...this.track.dates(), ...this.visits.dates()])].sort().reverse();
  }

  open(date = legacy().date()) {
    this.date = date;
    this.element.hidden = false;
    history.pushState({ journal: 1 }, "");
    this.render();
  }

  close(goBack = true) {
    this.element.hidden = true;
    if (goBack && history.state?.journal) history.back();
  }

  handle(event) {
    if (event.target.closest("[data-close]")) { this.close(); return; }
    const day = event.target.closest("[data-day]");
    if (day) { this.date = day.dataset.day; this.render(); return; }
    const place = event.target.closest("[data-place]");
    if (place) { this.close(); legacy().openPlace(place.dataset.place); }
  }

  render() {
    const placesById = new Map(legacy().places().map(place => [place.id, { id: place.id, name: place.nome, lat: place.lat, lng: place.lng }]));
    const day = buildDayLog({ visits: this.visits.visits(this.date), samples: this.track.samples(this.date), placesById });
    const dates = this.dates();
    this.element.querySelector(".jh small").textContent = `${this.destinationName}, ${this.dayName.format(new Date(`${this.date}T12:00:00Z`))}`;
    const span = day.startedAt != null && day.endedAt > day.startedAt ? durationText((day.endedAt - day.startedAt) / 60000) : "";
    const list = day.entries.map((entry, index) => `<li><span class="n">${index + 1}</span><span><button type="button" class="ti" data-place="${escapeHtml(entry.placeId)}" style="border:0;background:none;padding:0;text-align:left;font:inherit;font-weight:700">${escapeHtml(entry.place.name)}</button><small>alle ${this.clock.format(entry.at)}</small></span></li>`).join("");
    this.element.querySelector(".jbody").innerHTML = `
      ${dates.length > 1 ? `<div class="days">${dates.map(date => `<button type="button" data-day="${date}" class="${date === this.date ? "on" : ""}">${escapeHtml(this.dayName.format(new Date(`${date}T12:00:00Z`)))}</button>`).join("")}</div>` : ""}
      <div class="stats"><div><b>${day.entries.length}</b>posti fatti</div><div><b>${distanceText(day.walkedKm)}</b>registrati a piedi</div><div><b>${span || "-"}</b>in giro</div></div>
      ${list ? `<ol>${list}</ol>` : `<div class="jnote">Oggi non hai ancora segnato posti come fatti. Quando tocchi "Fatto" o ti fermi in un posto, lo ritrovi qui.</div>`}
      <div class="jnote">La strada è ricostruita: il telefono registra la posizione solo mentre l'app è aperta (iPhone non permette di farlo in background). Le linee tratteggiate uniscono i posti fatti.</div>`;
    requestAnimationFrame(() => this.drawMap(day));
  }

  drawMap(day) {
    const container = this.element.querySelector(".jmap");
    if (!this.map) {
      this.map = L.map(container, { zoomControl: false, attributionControl: true });
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(this.map);
      this.layer = L.layerGroup().addTo(this.map);
    }
    this.map.invalidateSize();
    this.layer.clearLayers();
    const points = [];
    if (day.samples.length > 1) {
      const path = day.samples.map(sample => [sample.lat, sample.lng]);
      L.polyline(path, { color: "#1e74ff", weight: 4, opacity: 0.7 }).addTo(this.layer);
      points.push(...path);
    }
    const stops = day.entries.map(entry => [entry.place.lat, entry.place.lng]);
    if (stops.length > 1) L.polyline(stops, { color: "#111", weight: 3, opacity: 0.6, dashArray: "6 8" }).addTo(this.layer);
    day.entries.forEach((entry, index) => {
      L.marker([entry.place.lat, entry.place.lng], {
        icon: L.divIcon({ className: "", html: `<div class="npin" style="background:#1e74ff;color:#fff;border-color:#fff">${index + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] }),
      }).addTo(this.layer);
    });
    points.push(...stops);
    if (points.length > 1) this.map.fitBounds(points, { padding: [30, 30], maxZoom: 16 });
    else if (points.length === 1) this.map.setView(points[0], 16);
    else {
      const stay = legacy().stay();
      this.map.setView([stay.lat, stay.lng], 13);
    }
  }
}

export function journalButtonHtml(count) {
  return `<button type="button" class="jbtn" data-journal>${icon("bandiera")}${count ? `La tua giornata: ${count} ${count === 1 ? "posto fatto" : "posti fatti"}` : "La tua giornata"}</button>`;
}
