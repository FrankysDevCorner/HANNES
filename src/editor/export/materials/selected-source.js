import { expandGroups } from "../../../engine/groups/groups.js";
import { evaluateGraph } from "../../../engine/core/graph.js";
import { defs, editorState } from "../../app/state.js";

/** Evaluate the exact material source selected in the export dialog. */
export function evaluateSelectedMaterial(graph, heightSource, materialSelection, expanded = false) {
  if (!materialSelection) return null;
  const [materialNodeId, materialPortId] = materialSelection.split("::");
  const selectedNode = graph.nodes.find(node => node.id === materialNodeId);
  const sourcePort = defs.get(selectedNode?.type)?.outputs?.find(port => port.id === materialPortId);
  if (!sourcePort || !["material", "heightmap"].includes(sourcePort.type)) throw new Error("Invalid material export source");
  const terminalId = "__export_material_terminal__";
  const applyId = "__export_material_apply__";
  if (graph.nodes.some(n => n.id === terminalId || n.id === applyId)) throw new Error("Reserved material export ID in use");
  const pbr = sourcePort.type === "material" && ["pbr-material", "material-merge"].includes(selectedNode.type);
  const textured = sourcePort.type === "heightmap";
  const materialGraph = {
    nodes: [...graph.nodes,
      ...(!pbr && !textured ? [{ id: applyId, type: "material-apply", parameters: {} }] : []),
      { id: terminalId, type: pbr ? "terrain-output-material" : "output", parameters: {} }],
    connections: [...graph.connections,
      ...(!textured ? [{ from: heightSource, to: { node: pbr ? terminalId : applyId, input: "heightmap" } }] : []),
      { from: { node: materialNodeId, output: materialPortId }, to: { node: pbr ? terminalId : textured ? terminalId : applyId, input: pbr ? "material" : textured ? "heightmap" : "material" } },
      ...(!pbr && !textured ? [{ from: { node: applyId, output: "heightmap" }, to: { node: terminalId, input: "heightmap" } }] : []),
    ],
  };
  const result = evaluateGraph(expanded ? materialGraph : expandGroups(materialGraph, editorState.groups), { outputNodeId: terminalId }).result;
  if (!result) throw new Error("Selected material produced no terrain data");
  return result;
}
