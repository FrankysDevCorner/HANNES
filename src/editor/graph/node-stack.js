import { connectedNeighbors } from "./connection-focus.js";
// Stack order is editor layout metadata, independent of focus styling.
const rank = pos => Number.isSafeInteger(pos.z) && pos.z >= 0 ? pos.z : 0;
export function stackOrder(positions) {
  return [...positions.keys()].sort((a,b) => rank(positions.get(a)) - rank(positions.get(b)));
}
export function raiseNode(positions, id) {
  if (!positions.has(id)) return;
  const order = stackOrder(positions).filter(key => key !== id);
  order.push(id);
  order.forEach((key,i) => { positions.get(key).z = i + 1; });
}
// Raise only the selected nodes and their one-hop neighbors in this workspace.
export function raiseConnectedNodes(positions, selected, connections, primary) {
  const chosen = new Set([...selected].filter(id => positions.has(id)));
  if (!chosen.size) return;
  const neighbors = connectedNeighbors(chosen, connections);
  const order = stackOrder(positions);
  const next = [
    ...order.filter(id => !chosen.has(id) && !neighbors.has(id)),
    ...order.filter(id => neighbors.has(id)),
    ...order.filter(id => chosen.has(id) && id !== primary),
    ...order.filter(id => chosen.has(id) && id === primary),
  ];
  next.forEach((id, i) => { positions.get(id).z = i + 1; });
}
export function applyNodeStack(layer, positions, selected = new Set()) {
  const order = stackOrder(positions);
  const ranks = new Map(order.map((id,i) => [id,i*4+4 + (selected.has(id) ? order.length*4+4 : 0)]));
  for (const el of layer.querySelectorAll('.graph-node')) {
    if (ranks.has(el.dataset.id)) el.style.zIndex = String(ranks.get(el.dataset.id));
  }
}

// Focused connections sit above neighbors, immediately below the selected tier.
export function wireStack(fromRank, toRank, focused = false, selectedRank = 0) {
  const a = Number(fromRank) || 0, b = Number(toRank) || 0;
  return focused ? (Number(selectedRank) || Math.max(4, a, b)) - 1 : Math.max(4, a, b) - 2;
}
export function foregroundWireStack(ranks, focused, selectedRanks = []) {
  return Math.max(4, ...ranks, ...(focused ? selectedRanks : [])) + (focused ? 2 : 1);
}
export function placeWire(path, from, to, focused, hit = null, foreground = false, foregroundRanks = null) {
  let layer = path.parentElement;
  if (!layer?.classList.contains('stacked-wire')) {
    layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    layer.classList.add('stacked-wire');
    document.getElementById('graph-content').append(layer);
    layer.append(path);
  }
  if (hit && hit.parentNode !== layer) layer.append(hit);
  const rank = node => node ? getComputedStyle(node).zIndex : 0;
  const selected = focused ? [...document.querySelectorAll("#graph-content .graph-node.selected")]
    .map(node => Number(rank(node))).filter(value => value >= 4) : [];
  if (foreground) {
    const ranks = foregroundRanks ?? [...document.querySelectorAll("#graph-content .graph-node:not(.selected)")].map(node => Number(rank(node)) || 0);
    layer.style.zIndex = String(foregroundWireStack(ranks, focused, selected));
    return layer;
  }
  layer.style.zIndex = String(wireStack(rank(from), rank(to), focused, selected.length ? Math.min(...selected) : 0));
  return layer;
}
