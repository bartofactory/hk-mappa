export class LocalStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
  }

  read(key, fallback) {
    try {
      const raw = this.storage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  write(key, value) {
    try {
      this.storage.setItem(key, JSON.stringify(value));
    } catch {
      return false;
    }
    return true;
  }

  has(key) {
    return this.storage.getItem(key) !== null;
  }

  keys() {
    return Object.keys(this.storage);
  }

  copyIfMissing(from, to) {
    const value = this.storage.getItem(from);
    if (value !== null && this.storage.getItem(to) === null) this.storage.setItem(to, value);
  }
}

export const PER_DESTINATION_KEYS = Object.freeze([
  "atlantis-visto",
  "atlantis-stay",
  "atlantis-stay-chiesto",
  "atlantis6-iti",
  "atlantis-miei",
  "atlantis13-wx",
]);

export const keyFor = (name, destinationId) => `${name}:${destinationId}`;

export function migrateStorage(store, firstDestinationId) {
  for (const key of store.keys()) {
    if (key.startsWith("hkgiro")) store.copyIfMissing(key, `atlantis${key.slice(6)}`);
  }
  for (const name of PER_DESTINATION_KEYS) store.copyIfMissing(name, keyFor(name, firstDestinationId));
}
