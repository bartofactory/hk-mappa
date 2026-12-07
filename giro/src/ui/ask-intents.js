import { travelIntent } from "../assistant/intents.js";
import { optionsBetween } from "../connections/connections.js";
import { connectionOptionHtml } from "./connection-view.js";

export function startAskIntents({ packs, current, connections }) {
  const destinations = packs.map(pack => ({ id: pack.id, name: pack.name, aliases: pack.aliases ?? [] }));
  window.ATLANTIS_ASK_INTENTS = question => {
    const intent = travelIntent(question, destinations, current.id);
    if (!intent) return null;
    const options = optionsBetween(connections, current.id, intent.to.id);
    if (!options.length) return { text: `Non ho ancora i collegamenti da ${current.name} a ${intent.to.name}.`, html: "" };
    const [best] = options;
    return {
      text: `Per ${intent.to.name} il modo migliore è ${best.title}: circa ${best.minutes} minuti di viaggio.`,
      html: `<div class="akconn">${options.map(connectionOptionHtml).join("")}</div><p class="inota">Quando arrivi, cambi città dal Profilo o te lo propongo io.</p>`,
    };
  };
}
