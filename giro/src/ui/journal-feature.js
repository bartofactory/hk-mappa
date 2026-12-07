import { TrackRepository } from "../journal/track.js";
import { VisitLog } from "../journal/visit-log.js";
import { detectDwell } from "../journal/visit-detector.js";
import { planDrift } from "../journal/plan-drift.js";
import { Banner } from "./banner.js";
import { JournalView, journalButtonHtml } from "./journal-view.js";
import { legacy, onLegacy } from "./legacy-bridge.js";

const DRIFT_PAUSE_MS = 10 * 60000;
const RECENT_SAMPLES = 40;

export function startJournal({ store, pack }) {
  const track = new TrackRepository(store, pack.id);
  const visits = new VisitLog(store, pack.id);
  const banner = new Banner("journalBanner");
  const view = new JournalView({ track, visits, timeZone: pack.timeZone, destinationName: pack.name });
  const declinedVisits = new Set();
  const declinedDrifts = new Set();
  let lastDriftAt = 0;

  const busy = () => banner.visible || document.querySelector("#cityBanner:not([hidden])");

  const renderSlot = () => {
    const slot = document.querySelector("#journalSlot");
    if (slot) slot.innerHTML = journalButtonHtml(visits.visits(legacy().date()).length);
  };

  const askAboutVisit = date => {
    const visited = legacy().visited();
    const candidates = legacy().places()
      .filter(place => !visited[place.id] && !declinedVisits.has(place.id) && place.lat != null)
      .map(place => ({ id: place.id, name: place.nome, lat: place.lat, lng: place.lng }));
    const dwell = detectDwell(track.samples(date).slice(-RECENT_SAMPLES), candidates);
    if (!dwell) return false;
    banner.show({
      text: `Sei a ${dwell.place.name} da ${Math.round(dwell.minutes)} minuti.`,
      detail: "Lo segno come fatto? Il giro riparte da qui.",
      actions: [
        { label: "Sì, fatto", primary: true, run: () => legacy().markDone(dwell.place.id) },
        { label: "No", run: () => declinedVisits.add(dwell.place.id) },
      ],
    });
    return true;
  };

  const askAboutDrift = position => {
    if (Date.now() - lastDriftAt < DRIFT_PAUSE_MS || legacy().isTomorrow() || !legacy().orderLocked()) return;
    const plan = legacy().plan();
    if (!plan) return;
    const stops = plan.out.filter(stop => !stop.ko).map(stop => ({ id: stop.p.id, name: stop.p.nome, lat: (stop.ent || stop.p).lat, lng: (stop.ent || stop.p).lng }));
    const drift = planDrift({ stops, position });
    if (!drift) return;
    const key = `${drift.expected.id}>${drift.instead.id}`;
    if (declinedDrifts.has(key)) return;
    lastDriftAt = Date.now();
    banner.show({
      text: `Sei vicino a ${drift.instead.name}, ma la prossima tappa era ${drift.expected.name}.`,
      detail: "Rifaccio il giro partendo da dove sei?",
      actions: [
        { label: "Rifai il giro", primary: true, run: () => legacy().replanFromHere() },
        { label: "No", run: () => declinedDrifts.add(key) },
      ],
    });
  };

  onLegacy("position", position => {
    const date = legacy().date();
    track.record(position, date);
    if (busy()) return;
    if (!askAboutVisit(date)) askAboutDrift(position);
  });
  onLegacy("visit", ({ id, at }) => {
    visits.record({ placeId: id, at }, legacy().date());
    renderSlot();
  });
  onLegacy("itinerary", renderSlot);
  document.addEventListener("click", event => {
    if (event.target.closest("[data-journal]")) view.open();
  });
  renderSlot();
}
