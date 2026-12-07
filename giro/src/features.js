import { loadPackData } from "./destination/pack-loader.js";
import { startCitySwitch } from "./ui/city-switch.js";
import { startCityPicker } from "./ui/city-picker.js";
import { startRoutesStrip } from "./ui/routes-strip.js";
import { startJournal } from "./ui/journal-feature.js";
import { startAskIntents } from "./ui/ask-intents.js";

export async function startFeatures({ store, registry, trips, pack, places, routes, connections, version }) {
  startRoutesStrip({ routes, places, pack });
  startJournal({ store, pack });
  const packs = await Promise.all(registry.destinations.map(id => id === pack.id ? pack : loadPackData(id, version).catch(() => null)));
  const available = packs.filter(Boolean);
  startCitySwitch({ packs: available, trips, currentId: pack.id });
  startCityPicker({ packs: available, trips, current: pack, connections });
  startAskIntents({ packs: available, current: pack, connections });
}
