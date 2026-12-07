export function optionsBetween(connections, fromId, toId) {
  const options = connections.find(connection => connection.from === fromId && connection.to === toId)?.options ?? [];
  return [...options].sort((a, b) => Number(Boolean(b.recommended)) - Number(Boolean(a.recommended)) || a.minutes - b.minutes);
}

export function arrivalGateway(connections, fromId, toId) {
  const [best] = optionsBetween(connections, fromId, toId);
  return best ? { ...best.toPoint } : null;
}

export function anyArrivalGateway(connections, toId) {
  const options = connections.filter(connection => connection.to === toId).flatMap(connection => connection.options);
  const best = options.find(option => option.recommended) ?? options[0];
  return best ? { ...best.toPoint } : null;
}
