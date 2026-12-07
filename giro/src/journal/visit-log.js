export class VisitLog {
  constructor(store, destinationId) {
    this.store = store;
    this.key = `atlantis-visits-log:${destinationId}`;
  }

  all() {
    return this.store.read(this.key, {});
  }

  visits(date) {
    return this.all()[date] ?? [];
  }

  dates() {
    return Object.keys(this.all()).sort().reverse();
  }

  record(visit, date) {
    const days = this.all();
    const visits = (days[date] ?? []).filter(existing => existing.placeId !== visit.placeId);
    visits.push(visit);
    visits.sort((a, b) => a.at - b.at);
    days[date] = visits;
    this.store.write(this.key, days);
  }
}
