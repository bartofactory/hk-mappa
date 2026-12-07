import { locateDestination } from "../destination/geometry.js";
import { Banner } from "./banner.js";
import { legacy, onLegacy } from "./legacy-bridge.js";

const MAX_ACCURACY_METRES = 250;

export function startCitySwitch({ packs, trips, currentId }) {
  const banner = new Banner("cityBanner");
  let asked = null;
  const check = position => {
    if (!position || position.accuracy > MAX_ACCURACY_METRES || banner.visible) return;
    const found = locateDestination(packs, position);
    if (!found || found.id === currentId || found.id === asked) return;
    const today = legacy().date();
    if (trips.hasDeclined(found.id, today)) return;
    asked = found.id;
    banner.show({
      text: `Sei a ${found.name}.`,
      detail: `Passo a ${found.name}? Luoghi, giri e meteo cambiano città.`,
      actions: [
        { label: `Passa a ${found.name}`, primary: true, run: () => switchTo(trips, found.id) },
        { label: "Non ora", run: () => trips.declineSwitch(found.id, today) },
      ],
    });
  };
  onLegacy("position", check);
  const known = legacy().position();
  if (known) check({ lat: known.lat, lng: known.lng, accuracy: known.acc });
}

export function switchTo(trips, destinationId) {
  trips.moveTo(destinationId);
  location.reload();
}
