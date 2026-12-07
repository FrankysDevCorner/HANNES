/* Shared DOM geometry for graph nodes; independent of view rendering. */
import { nodesLayer, positions } from "../app/state.js";

export function nodeRects() {
  return [...nodesLayer.querySelectorAll(".graph-node")]
    .map((el) => ({
      id: el.dataset.id,
      el,
      ...positions.get(el.dataset.id),
      width: el.offsetWidth,
      height: el.offsetHeight,
    }))
    .filter((r) => Number.isFinite(r.x));
}

