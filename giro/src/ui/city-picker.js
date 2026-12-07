import { escapeHtml } from "../shared/html.js";
import { optionsBetween } from "../connections/connections.js";
import { connectionOptionHtml, practicalHtml } from "./connection-view.js";
import { onLegacy } from "./legacy-bridge.js";
import { switchTo } from "./city-switch.js";

function rowHtml(pack, current, connections) {
  if (pack.id === current.id) {
    return `<div class="cityrow on"><div class="ch"><span><b>${escapeHtml(pack.name)}</b><small>Sei qui</small></span></div>
      ${pack.practical?.length ? `<details><summary>Da sapere a ${escapeHtml(pack.name)}</summary>${practicalHtml(pack)}</details>` : ""}</div>`;
  }
  const options = optionsBetween(connections, current.id, pack.id);
  return `<div class="cityrow"><div class="ch"><span><b>${escapeHtml(pack.name)}</b><small>${options.length ? `${options.length} modi per arrivarci` : ""}</small></span>
    <button type="button" data-city="${escapeHtml(pack.id)}">Passa a ${escapeHtml(pack.name)}</button></div>
    ${options.length ? `<details><summary>Come arrivare a ${escapeHtml(pack.name)}</summary>${options.map(connectionOptionHtml).join("")}</details>` : ""}
    ${pack.practical?.length ? `<details><summary>Da sapere a ${escapeHtml(pack.name)}</summary>${practicalHtml(pack)}</details>` : ""}</div>`;
}

export function startCityPicker({ packs, trips, current, connections }) {
  const render = () => {
    const slot = document.querySelector("#cityPick");
    if (!slot || packs.length < 2) return;
    slot.innerHTML = `<h3 class="dsx">Le tue città</h3><div class="citylist">${packs.map(pack => rowHtml(pack, current, connections)).join("")}</div>`;
  };
  onLegacy("profile", render);
  render();
  document.addEventListener("click", event => {
    const button = event.target.closest("#cityPick [data-city]");
    if (button) switchTo(trips, button.dataset.city);
  });
}
