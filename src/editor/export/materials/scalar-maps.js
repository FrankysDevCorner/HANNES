import { expandGroups } from "../../../engine/groups/groups.js";
import { evaluateGraph } from "../../../engine/core/graph.js";
import { editorState } from "../../app/state.js";
import { visibleGraph } from "../../groups/group-navigation.js";

/** Evaluate a chosen scalar map generator rather than silently selecting a matching node. */
export function evaluateScalarMapGenerator(nodeId, key, graph = null) {
  const expanded = graph !== null;
  graph ??= visibleGraph();
  const syntheticId = "__scalar_map_export__";
  if (graph.nodes.some(node => node.id === syntheticId)) throw new Error("Reserved scalar export ID is already in use");
  const exportGraph = { nodes: [...graph.nodes, { id: syntheticId, type: "output", parameters: {} }],
    connections: [...graph.connections, { from: { node: nodeId, output: "heightmap" }, to: { node: syntheticId, input: "heightmap" } }] };
  const result = evaluateGraph(expanded ? exportGraph : expandGroups(exportGraph, editorState.groups), { outputNodeId: syntheticId }).result;
  const map = result?.metadata?.[key];
  if (!map?.rgba) throw new Error(`Selected generator did not produce ${key}`);
  return map;
}
export function grayscaleMapRgba(field) {
  const rgba = new Uint8Array(field.data.length * 4);
  for (let i = 0; i < field.data.length; i++) {
    const v = Math.round(Math.max(0,Math.min(1,Number.isFinite(field.data[i]) ? field.data[i] : 0))*255);
    rgba.set([v,v,v,255],i*4);
  }
  return rgba;
}
