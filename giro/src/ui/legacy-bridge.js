export const legacy = () => window.atlantis;

export const icon = name => legacy()?.icons?.[name] ?? "";

export function onLegacy(eventName, handler) {
  addEventListener(`atlantis:${eventName}`, event => handler(event.detail));
}
