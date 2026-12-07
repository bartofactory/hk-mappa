import { normalize } from "../shared/text.js";

const TRAVEL_WORDS = /\b(come|andare|vado|arrivo|arrivare|raggiungere|raggiungo|passare|traghetto|bus|treno|frontiera|confine|to|get|go)\b/;

export function travelIntent(question, destinations, currentId) {
  const text = normalize(question);
  if (!TRAVEL_WORDS.test(text)) return null;
  const target = destinations.find(destination => destination.id !== currentId && [destination.name, destination.id, ...(destination.aliases ?? [])]
    .some(name => new RegExp(`\\b${normalize(name)}\\b`).test(text)));
  return target ? { kind: "travel", to: target } : null;
}
