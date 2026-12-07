import { VERSION } from "./version.js";
import { LocalStore, migrateStorage, keyFor } from "./platform/storage.js";
import { loadRegistry, loadDestination, loadConnections } from "./destination/pack-loader.js";
import { toLegacyDestination, toLegacyPlace } from "./destination/legacy-mapper.js";
import { TripRepository } from "./trip/trip-repository.js";
import { arrivalGateway, anyArrivalGateway } from "./connections/connections.js";
import { startFeatures } from "./features.js";
import { createPlanner } from "./planning/planner.js";
import { reasonText } from "./planning/reasons.js";

const PROFILE_KEY = "atlantis-profilo";

const loadClassicScript = source => new Promise((resolve, reject) => {
  const script = document.createElement("script");
  script.src = source;
  script.onload = resolve;
  script.onerror = () => reject(new Error(`cannot load ${source}`));
  document.body.append(script);
});

function showStartupError() {
  const panel = document.querySelector("#sugg");
  panel.className = "";
  panel.innerHTML = '<div class="nota0">Non riesco a caricare la città: controlla la connessione e riapri l\'app.</div>';
}

function welcomeToDestination(store, trips, destinationId) {
  if (trips.isOnboarded(destinationId)) return;
  trips.markOnboarded(destinationId);
  const profileDone = store.read(PROFILE_KEY, null)?.fatto;
  const staySet = store.has(keyFor("atlantis-stay", destinationId));
  if (profileDone && !staySet) window.atlantis.openOnboarding(0, false, true);
}

async function start() {
  const store = new LocalStore();
  const registry = await loadRegistry(VERSION);
  migrateStorage(store, registry.default);
  const trips = new TripRepository(store, registry);
  const destinationId = trips.currentDestination();
  if (destinationId === registry.default && store.read(PROFILE_KEY, null)?.fatto) trips.markOnboarded(destinationId);
  const [destination, connections] = await Promise.all([loadDestination(destinationId, VERSION), loadConnections(VERSION)]);
  const previous = trips.previousDestination();
  window.ATLANTIS_VERSION = VERSION;
  window.AtlantisPlanning = Object.freeze({ createPlanner, reasonText });
  window.ATLANTIS_DESTINATION = toLegacyDestination(destination.pack, destination.places, destination.routes);
  window.ATLANTIS_PLACES = destination.places.map(place => toLegacyPlace(place, destination.pack));
  window.ATLANTIS_GATEWAY = (previous && arrivalGateway(connections, previous, destinationId)) ?? (destinationId === registry.default ? null : anyArrivalGateway(connections, destinationId));
  await loadClassicScript(`legacy/app.js?v=${VERSION}`);
  await loadClassicScript(`ask.js?v=${VERSION}`);
  welcomeToDestination(store, trips, destinationId);
  startFeatures({ store, registry, trips, connections, ...destination, version: VERSION });
}

start().catch(showStartupError);
