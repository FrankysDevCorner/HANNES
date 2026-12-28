import {composerDefinition} from "../../engine/nodes/compositing/terrain-composer/definition.js";
import { getOperation } from "../../engine/nodes/registry.js";
import { scriptDefinition } from "../../engine/script/script-inputs.js";

function previewOutputs(node, groups, seen = new Set()) {
  if (node.type !== "group") return composerDefinition(node, scriptDefinition(node, getOperation(node.type))).outputs;
  const group = groups.find((g) => g.id === node.groupId);
  if (!group) throw new Error(`Unknown group template: ${node.groupId}`);
  if (seen.has(group.id)) throw new Error("Recursive group preview");
  const next = new Set(seen);
  next.add(group.id);
  return group.outputs.map((port) => {
    const source = group.nodes.find((n) => n.id === port.from?.node);
    if (!source) throw new Error(`Unknown group output source: ${port.id}`);
    const sourcePort = previewOutputs(source, groups, next).find((p) => p.id === port.from.output);
    if (!sourcePort) throw new Error(`Unknown group output port: ${port.id}`);
    return { id: port.id, type: sourcePort.type };
  });
}

/** Build a scalar preview from a node's first supported output.
 * Vector outputs are visualized as magnitude, without modifying the user's graph.
 */
export function nodePreviewGraph(
  graph,
  nodeId,
  { syntheticId = "__preview_output__", component = "magnitude", groups = [], outputPort = null } = {},
) {
  const node = graph.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error("Preview node not found");
  if (graph.nodes.some((n) => n.id === syntheticId || n.id === `${syntheticId}_magnitude`))
    throw new Error("Reserved preview node ID");
  const outputs = previewOutputs(node, groups);
  const port = outputs.find((p) => (!outputPort || p.id===outputPort) && (p.type === "heightmap" || p.type === "vector-field"));
  if (!port) throw new Error("Node has no previewable output");
  const nodes = [...graph.nodes],
    connections = [...graph.connections];
  let from = { node: nodeId, output: port.id };
  if (port.type === "vector-field") {
    const id = `${syntheticId}_magnitude`;
    nodes.push({ id, type: "vector-magnitude", parameters: { scale: 1, component } });
    connections.push({ from, to: { node: id, input: "vector" } });
    from = { node: id, output: "heightmap" };
  }
  nodes.push({ id: syntheticId, type: "output", parameters: {} });
  connections.push({ from, to: { node: syntheticId, input: "heightmap" } });
  return { nodes, connections };
}
