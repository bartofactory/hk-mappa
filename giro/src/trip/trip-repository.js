const TRIP_KEY = "atlantis-trip";

export class TripRepository {
  constructor(store, registry) {
    this.store = store;
    this.registry = registry;
  }

  read() {
    return this.store.read(TRIP_KEY, {});
  }

  update(changes) {
    this.store.write(TRIP_KEY, { ...this.read(), ...changes });
  }

  currentDestination() {
    const { destination } = this.read();
    return this.registry.destinations.includes(destination) ? destination : this.registry.default;
  }

  previousDestination() {
    return this.read().previous ?? null;
  }

  moveTo(destinationId) {
    const current = this.currentDestination();
    if (current === destinationId) return;
    this.update({ destination: destinationId, previous: current, declined: null });
  }

  isOnboarded(destinationId) {
    return (this.read().onboarded ?? []).includes(destinationId);
  }

  markOnboarded(destinationId) {
    const onboarded = new Set(this.read().onboarded ?? []);
    onboarded.add(destinationId);
    this.update({ onboarded: [...onboarded] });
  }

  declineSwitch(destinationId, logicalDate) {
    this.update({ declined: { destination: destinationId, date: logicalDate } });
  }

  hasDeclined(destinationId, logicalDate) {
    const { declined } = this.read();
    return declined?.destination === destinationId && declined.date === logicalDate;
  }
}
