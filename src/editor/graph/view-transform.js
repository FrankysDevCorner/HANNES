import { localPoint, uiScale } from "../../shared/ui-scale.js";
/** Graph canvas viewport: pan/zoom transform, fit-to-content, auto-arrange and coordinate conversion. */
import { $, content, nodesLayer, positions, selection, stage, editorState } from "../app/state.js";
import { visibleGraph } from "../groups/group-navigation.js";
import { captureHistory, commitHistory } from "../project/history-controller.js";
import { alignNodeRects, distributeNodeRects } from "./arrangement/align-nodes.js";
import { nodeRects } from "./node-rects.js";
import { arrangeScope } from "./arrangement/arrange-scope.js";
import { arrangeGraph } from "./arrangement/auto-arrange.js";
import { scheduleMinimap } from "./minimap/minimap-view.js";
import { setMessage } from "./model.js";
import { render } from "./node-view.js";
import { fitBounds } from "./viewport.js";

export function applyViewport() {
  content.style.transform = `translate(${editorState.viewport.x}px,${editorState.viewport.y}px) scale(${editorState.viewport.zoom})`;
  $("zoom-level").textContent = `${Math.round(editorState.viewport.zoom * 100)}%`;
  scheduleMinimap();
}

export function fitGraph() {
  if (!visibleGraph().nodes.length && !(visibleGraph().frames ?? []).length) return;
  // Use actual rendered dimensions: inline properties can make nodes much taller.
  // Offset dimensions are in graph coordinates and unaffected by viewport zoom.
  const bounds = [...nodesLayer.querySelectorAll(".graph-node")]
    .map((element) => {
      const p = element.classList.contains("parameter-hub") ? {x:element.offsetLeft,y:element.offsetTop} : positions.get(element.dataset.id);
      if (!p) return null;
      return {
        minX: p.x,
        minY: p.y,
        maxX: p.x + element.offsetWidth,
        maxY: p.y + element.offsetHeight,
      };
    })
    .filter(Boolean);
  if (editorState.framesVisible)
    for (const f of visibleGraph().frames ?? [])
      bounds.push({ minX: f.x, minY: f.y, maxX: f.x + f.width, maxY: f.y + f.height });
  if (!bounds.length) return;
  const minX = Math.min(...bounds.map((b) => b.minX));
  const minY = Math.min(...bounds.map((b) => b.minY));
  const maxX = Math.max(...bounds.map((b) => b.maxX));
  const maxY = Math.max(...bounds.map((b) => b.maxY));
  editorState.viewport = fitBounds(
    { minX, minY, maxX, maxY },
    { width: stage.clientWidth, height: stage.clientHeight },
    65,
    1,
  );
  applyViewport();
}

export function autoArrangeGraph() {
  const graphNow = visibleGraph();
  if (!graphNow.nodes.length) return;
  const before = captureHistory();
  // A selection from another graph must not prevent arranging the current view.
  const ids = arrangeScope(graphNow, selection);
  const sizes = new Map(
    [...nodesLayer.querySelectorAll(".graph-node")].map((el) => [
      el.dataset.id,
      { width: el.offsetWidth, height: el.offsetHeight },
    ]),
  );
  const result = arrangeGraph(graphNow, positions, sizes, ids);
  for (const [id, pos] of result) {
    const current = positions.get(id);
    if (current) {
      current.x = pos.x;
      current.y = pos.y;
    }
  }
  render();
  commitHistory(before);
  fitGraph();
  setMessage(`Auto arranged ${result.size} node${result.size === 1 ? "" : "s"}.`);
}

export function alignSelectedNodes(direction) {
  const ids = new Set(visibleGraph().nodes.filter(n => selection.has(n.id)).map(n => n.id));
  const rects = nodeRects().filter(r => ids.has(r.id));
  const distribute = direction === "horizontal" || direction === "vertical";
  const result = distribute ? distributeNodeRects(rects, direction) : alignNodeRects(rects, direction);
  if (distribute && !result.size) { setMessage("Distribution requires three nodes and enough space between the outer nodes."); return; }
  const changed = [...result].filter(([id,p]) => positions.get(id).x !== p.x || positions.get(id).y !== p.y);
  if (!changed.length) return;
  const before = captureHistory();
  for (const [id,p] of changed) Object.assign(positions.get(id), p);
  render();
  commitHistory(before);
  setMessage(`${distribute ? "Distributed" : "Aligned"} ${result.size} nodes ${direction}.`);
}

export function stagePoint(event) {
  return localPoint(stage, event.clientX, event.clientY);
}

// A port can be connected either by clicking two ports or by dragging between them.
// Pointer coordinates are converted into graph coordinates so the rubber-band wire
// works at arbitrary zoom and with negative node positions.
export function graphPointFromClient(clientX, clientY) {
  const rect = content.getBoundingClientRect();
  return {
    x: (clientX - rect.left) / (editorState.viewport.zoom * uiScale()),
    y: (clientY - rect.top) / (editorState.viewport.zoom * uiScale()),
  };
}
