import { fetchJson } from "../platform/http.js";

const folderOf = id => `destinations/${id}/`;

export async function loadRegistry(version) {
  const registry = await fetchJson(`destinations/index.json?v=${version}`, { cache: "no-store" });
  if (!registry) throw new Error("destinations registry unavailable");
  return registry;
}

export async function loadPackData(id, version) {
  const pack = await fetchJson(`${folderOf(id)}pack-data.json?v=${version}`, { cache: "no-store" });
  if (!pack) throw new Error(`destination ${id} unavailable`);
  return Object.freeze({ ...pack, folder: folderOf(id) });
}

export async function loadDestination(id, version) {
  const [pack, places, routes] = await Promise.all([
    loadPackData(id, version),
    fetchJson(`${folderOf(id)}places.json?v=${version}`, { cache: "no-store" }),
    fetchJson(`${folderOf(id)}routes.json?v=${version}`, { cache: "no-store" }),
  ]);
  if (!places) throw new Error(`catalog of ${id} unavailable`);
  return { pack, places, routes: routes ?? [] };
}

export async function loadConnections(version) {
  return (await fetchJson(`destinations/connections.json?v=${version}`, { cache: "no-store" })) ?? [];
}
