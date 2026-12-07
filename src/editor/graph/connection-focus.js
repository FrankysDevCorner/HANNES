/** One-hop visual focus only; never mutates selection. */
export function connectedNeighbors(selection, connections) {
  const neighbors = new Set();
  for (const {from, to} of connections) {
    if (selection.has(from.node) && !selection.has(to.node)) neighbors.add(to.node);
    if (selection.has(to.node) && !selection.has(from.node)) neighbors.add(from.node);
  }
  return neighbors;
}
