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

// Focused visual paths sit immediately below the selected node tier.
// Hit paths stay behind every node so sockets and controls retain priority.
export function wireStack(focused, selectedRanks = []) {
  return focused && selectedRanks.length ? Math.max(2, Math.min(...selectedRanks) - 1) : 1;
}
export function placeWire(path, focused, hit = null) {
  let layer = path.parentElement;
  if (!layer?.classList.contains('stacked-wire')) {
    layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    layer.classList.add('stacked-wire');
    document.getElementById('graph-content').append(layer);
    layer.append(path);
  }
  const selectedRanks = [...document.querySelectorAll('#nodes-layer .graph-node.selected')]
    .map(node => Number(getComputedStyle(node).zIndex)).filter(rank => rank >= 4);
  layer.style.zIndex = String(wireStack(focused, selectedRanks));
  if (hit) {
    let hitLayer = hit.parentElement;
    if (!hitLayer?.classList.contains('stacked-wire-hit')) {
      hitLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      hitLayer.classList.add('stacked-wire', 'stacked-wire-hit');
      document.getElementById('graph-content').append(hitLayer);
      hitLayer.append(hit);
    }
    hitLayer.style.zIndex = '1';
  }
  return layer;
}
