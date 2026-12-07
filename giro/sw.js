// service worker dell'app: offline per pagina, destinazione, foto, Leaflet e le tile già viste.
// VER cambia a ogni rilascio: il browser vede un sw.js diverso, lo aggiorna e butta le cache vecchie.
const VER = 30;
const C_APP = "giro-app-" + VER, C_IMG = "giro-img-" + VER, C_TILE = "giro-tile";
const C_GAL = "giro-gal", MAX_GAL = 150;
const MAX_TILE = 500;
const BASE = new URL("./", self.location).href, BASEP = new URL(BASE).pathname;
// the list of destinations is a page script that writes on window: here window is the worker itself
self.window = self;
importScripts("destinations/index.js");
const DEST = "destinations/" + self.ATLANTIS_DESTINATIONS.default + "/";
const PRE = ["./", "ask.js", "destinations/index.js", DEST + "destination.js", DEST + "places.json",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css", "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(C_APP).then(c => Promise.all(PRE.map(u => c.add(new Request(u, {cache: "reload"})).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith("giro-app-") && k !== C_APP) || (k.startsWith("giro-img") && k !== C_IMG)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// rete prima, con timeout; se la rete non risponde, la copia in cache
async function retePrima(req, chiave) {
  const c = await caches.open(C_APP);
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 4000);
    // con l'URL e non con la Request: una richiesta di navigazione non si può copiare con opzioni nuove
    const r = await fetch(req.url, {signal: ctl.signal, cache: "no-store", credentials: "same-origin"}); clearTimeout(to);
    if (r.ok) c.put(chiave, r.clone());
    return r;
  } catch (err) {
    const v = await c.match(chiave); if (v) return v; throw err;
  }
}
// cache prima; se manca la prende dalla rete e la tiene (le risposte opache no: pesano molto nella quota)
async function cachePrima(req, nome, max) {
  const c = await caches.open(nome);
  const v = await c.match(req, {ignoreSearch: nome === C_IMG}); if (v) return v;
  const r = await fetch(req);
  if (r.ok) {
    await c.put(req, r.clone());
    if (max) c.keys().then(ks => { if (ks.length > max) ks.slice(0, ks.length - max).forEach(k => c.delete(k)); });
  }
  return r;
}

self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.href.startsWith(BASE)) {
    const p = u.pathname.slice(BASEP.length);
    if (p === "" || p === "index.html") { e.respondWith(retePrima(req, "./")); return; } // solo la pagina dell'app, non le altre della cartella
    if (/^destinations\/[^/]+(\/(destination\.js|places\.json))?$|^destinations\/index\.js$/.test(p)) { e.respondWith(retePrima(req, p)); return; }
    if (p === "ask.js") { e.respondWith(retePrima(req, "ask.js")); return; }
    if (/^destinations\/[^/]+\/img\//.test(p) || p.startsWith("icons/")) { e.respondWith(cachePrima(req, C_IMG)); return; }
    return; // version.json, sw.js, manifest e il resto: solo rete
  }
  if (u.hostname === "unpkg.com") { e.respondWith(cachePrima(req, C_APP)); return; }
  if (u.hostname === "upload.wikimedia.org" || u.hostname === "thumb.wikimedia.org") { e.respondWith(cachePrima(req, C_GAL, MAX_GAL)); return; }
  if (u.hostname === "tile.openstreetmap.org") { e.respondWith(cachePrima(req, C_TILE, MAX_TILE)); return; }
  // meteo, avvisi, ricerca, Wikipedia: solo rete (la pagina ha le sue copie)
});
