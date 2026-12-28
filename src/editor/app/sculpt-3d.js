/** Bridge between the 3D preview and the Sculpt Layer node. */
import { isPreviewTarget } from "../../engine/core/graph.js";
import { evaluate } from "../evaluation/evaluate.js";
import { setMessage } from "../graph/model.js";
import { showProperties } from "../graph/selection.js";
import { instanceKey, terrainScope, localTerrainNode, withTerrainScope } from "./terrain-scope.js";
import { commitGroupEdit } from "../groups/boundary.js";
import { canEditWithoutOutput } from "../../viewer/tool-context.js";
import { editorState } from "./state.js";

// The preview exposes sculpt tools only for sculpt layers contributing to the root Output.
// Derive this from the graph, not from the current selection or a stale UI toggle.
export function get3DSculptAvailability(target = instanceKey(editorState.selected), scope = terrainScope()) {
  const outputs = scope.graph.nodes
    .filter(isPreviewTarget)
    .filter((node) => node.id === editorState.selectedMainOutputId);
  const multi = outputs.some((node) => (node.parameters.gridSize ?? 1) > 1);
  const wrapped = outputs.some((node) => node.parameters.wrapOuterEdges);
  const reachable = new Set(outputs.map((node) => node.id));
  const pending = [...reachable];
  while (pending.length) {
    const id = pending.pop();
    for (const connection of scope.graph.connections) {
      if (connection.to.node !== id || reachable.has(connection.from.node)) continue;
      reachable.add(connection.from.node);
      pending.push(connection.from.node);
    }
  }
  const beforeStage = new Set();
  function markUpstream(id) {
    for (const c of scope.graph.connections)
      if (c.to.node === id && !beforeStage.has(c.from.node)) {
        beforeStage.add(c.from.node);
        markUpstream(c.from.node);
      }
  }
  for (const n of scope.graph.nodes)
    if (
      n.type === "seamless-terrain" &&
      reachable.has(n.id) &&
      (n.parameters.gridSize > 1 || n.parameters.wrapOuterEdges)
    )
      markUpstream(n.id);
  const painter = scope.graph.nodes.find(n => n.id === target &&
    ["field-painter","mask-painter","vegetation"].includes(n.type));
  const mask = !!painter && !["height","scalar"].includes(painter.parameters.fieldMode ?? "mask");
  const ids = scope.graph.nodes
    .filter(
      (node) =>
        node.id === target && !node.bypassed &&
        (painter ? node === painter && canEditWithoutOutput(scope.graph,node) :
          node.type === "sculpt-layer" && scope.graph.connections.some(
            c => c.to.node === node.id && c.to.input === "heightmap")) &&
        ((painter && !reachable.has(node.id)) || (reachable.has(node.id) &&
          !beforeStage.has(node.id) && !wrapped &&
          (!multi || (!painter && node.parameters.coordinateSpace === "Global (entire Terrain)")))),
    )
    .map((node) => node.id);
  return {
    available: ids.length > 0,
    painter:painter && scope.source(target), mask, count: ids.length,
    selectedId: ids.includes(target) ? target : null,
    ids,
  };
}

export function notify3DSculptAvailability() {
  withTerrainScope(() => window.dispatchEvent(
    new CustomEvent("hannes:sculpt-availability", { detail: get3DSculptAvailability() }),
  ));
}

export function begin3DSculpt() {
  if (editorState.sculpt3DSession) return false;
  const availability = get3DSculptAvailability();
  if (!availability.available) {
    setMessage("Connect a Sculpt Layer to the Output to paint in 3D.", true);
    return false;
  }
  if (availability.painter && editorState.fieldSample?.node !== availability.painter) {
    setMessage("Wait for the painting surface to load.", true);
    return false;
  }
  const node = localTerrainNode();
  if (!node || availability.selectedId !== instanceKey(node.id)) return false;
  editorState.sculpt3DSession = { node, key:availability.selectedId, strokes:[] };
  return true;
}

export function append3DSculpt(point, { mode = "raise", radius = 0.055, strength = 0.045 } = {}) {
  if (!editorState.sculpt3DSession) return false;

  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  const stroke = {
    x: Math.max(0, Math.min(1, point.x)),
    y: Math.max(0, Math.min(1, point.y)),
    radius: Math.max(0.005, Math.min(0.5, Number(radius) || 0.055)),
    strength: Math.max(0.001, Math.min(1, Number(strength) || 0.045)),
    mode,
  };
  editorState.sculpt3DSession.strokes.push(stroke);
  return true;
}

export function end3DSculpt() {
  if (!editorState.sculpt3DSession) return false;
  const session = editorState.sculpt3DSession;
  editorState.sculpt3DSession = null;
  if(session.node.type==="vegetation" && (session.node.parameters.strokes?.length??0)+session.strokes.length>20000){setMessage("Vegetation brush limit reached. Reset brush edits or use a connected mask.",true);return false;}
  if (session.strokes.length && localTerrainNode()===session.node &&
      get3DSculptAvailability().selectedId===session.key) {
    if (commitGroupEdit(()=>{
      const p = session.node.parameters;
      p.strokes = (p.strokes ?? []).concat(session.strokes);
    })===false) return false;
    showProperties(editorState.selected);
    evaluate();
    return true;
  }
  return false;
}
