/** Bridge between the 3D preview and the Sculpt Layer node. */
import { isPreviewTarget } from "../../engine/core/graph.js";
import { evaluate } from "../evaluation/evaluate.js";
import { setMessage } from "../graph/model.js";
import { showProperties } from "../graph/selection.js";
import { captureHistory, commitHistory } from "../project/history-controller.js";
import { editorState } from "./state.js";

// The preview exposes sculpt tools only for sculpt layers contributing to the root Output.
// Derive this from the graph, not from the current selection or a stale UI toggle.
export function get3DSculptAvailability() {
  const outputs = editorState.graph.nodes
    .filter(isPreviewTarget)
    .filter((node) => node.id === editorState.selectedMainOutputId);
  const multi = outputs.some((node) => (node.parameters.gridSize ?? 1) > 1);
  const wrapped = outputs.some((node) => node.parameters.wrapOuterEdges);
  const reachable = new Set(outputs.map((node) => node.id));
  const pending = [...reachable];
  while (pending.length) {
    const id = pending.pop();
    for (const connection of editorState.graph.connections) {
      if (connection.to.node !== id || reachable.has(connection.from.node)) continue;
      reachable.add(connection.from.node);
      pending.push(connection.from.node);
    }
  }
  const beforeStage = new Set();
  function markUpstream(id) {
    for (const c of editorState.graph.connections)
      if (c.to.node === id && !beforeStage.has(c.from.node)) {
        beforeStage.add(c.from.node);
        markUpstream(c.from.node);
      }
  }
  for (const n of editorState.graph.nodes)
    if (
      n.type === "seamless-terrain" &&
      reachable.has(n.id) &&
      (n.parameters.gridSize > 1 || n.parameters.wrapOuterEdges)
    )
      markUpstream(n.id);
  const painter = editorState.graph.nodes.find(n => n.id === editorState.selected &&
    ["field-painter","mask-painter"].includes(n.type));
  const mask = !!painter && !["height","scalar"].includes(painter.parameters.fieldMode ?? "mask");
  const ids = editorState.graph.nodes
    .filter(
      (node) =>
        (painter ? node === painter && !node.bypassed && !multi &&
          (node.type !== "mask-painter" || editorState.graph.connections.some(c => c.to.node === node.id)) :
          node.type === "sculpt-layer") &&
        reachable.has(node.id) &&
        !beforeStage.has(node.id) &&
        !wrapped &&
        (!multi || node.parameters.coordinateSpace === "Global (entire Terrain)"),
    )
    .map((node) => node.id);
  return {
    available: !editorState.activeGroupId && ids.length > 0,
    painter, mask, count: ids.length,
    selectedId: ids.includes(editorState.selected) ? editorState.selected : null,
    ids,
  };
}

export function notify3DSculptAvailability() {
  window.dispatchEvent(
    new CustomEvent("hannes:sculpt-availability", { detail: get3DSculptAvailability() }),
  );
}

export function begin3DSculpt() {
  if (editorState.sculpt3DSession) return false;
  if (editorState.activeGroupId) {
    setMessage("Open the root graph to sculpt in 3D.", true);
    return false;
  }
  const availability = get3DSculptAvailability();
  if (!availability.available) {
    setMessage("Connect a Sculpt Layer to the Output to paint in 3D.", true);
    return false;
  }
  if (availability.painter && editorState.fieldSample?.node !== availability.painter) {
    setMessage("Wait for the painting surface to load.", true);
    return false;
  }
  const targetId =
    availability.selectedId ?? (availability.ids.length === 1 ? availability.ids[0] : null);
  const node = editorState.graph.nodes.find((n) => n.id === targetId);
  if (!node) {
    setMessage("Select the Sculpt Layer you want to paint on.", true);
    return false;
  }
  editorState.sculpt3DSession = { id: node.id, before: captureHistory(), count: 0 };
  return true;
}

export function append3DSculpt(point, { mode = "raise", radius = 0.055, strength = 0.045 } = {}) {
  if (!editorState.sculpt3DSession) return false;
  const node = editorState.graph.nodes.find((n) => n.id === editorState.sculpt3DSession.id);
  if (!node) return false;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  const stroke = {
    x: Math.max(0, Math.min(1, point.x)),
    y: Math.max(0, Math.min(1, point.y)),
    radius: Math.max(0.005, Math.min(0.5, Number(radius) || 0.055)),
    strength: Math.max(0.001, Math.min(1, Number(strength) || 0.045)),
    mode,
  };
  (node.parameters.strokes ??= []).push(stroke);
  editorState.sculpt3DSession.count++;
  return true;
}

export function end3DSculpt() {
  if (!editorState.sculpt3DSession) return false;
  const session = editorState.sculpt3DSession;
  editorState.sculpt3DSession = null;
  if (session.count) {
    commitHistory(session.before);
    showProperties(editorState.selected);
    evaluate();
    return true;
  }
  return false;
}
