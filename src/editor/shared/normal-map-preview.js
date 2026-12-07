/** Shared normal-map evaluation and canvas conversion for export and Material Studio. */
import { expandGroups } from "../../engine/groups/groups.js";
import { editorState } from "../app/state.js";
import { evaluateGraph } from "../../engine/core/graph.js";
import { visibleGraph } from "../groups/group-navigation.js";

export function evaluateNormalGenerator(nodeId, graph = null) {
  const expanded = graph !== null;
  graph ??= visibleGraph();
  const syntheticId = "__normal_map_export__";
  if (graph.nodes.some((n) => n.id === syntheticId)) throw new Error("Reserved node ID in use");
  const exportGraph = {
    nodes: [...graph.nodes, { id: syntheticId, type: "output", parameters: {} }],
    connections: [
      ...graph.connections,
      {
        from: { node: nodeId, output: "heightmap" },
        to: { node: syntheticId, input: "heightmap" },
      },
    ],
  };
  const result = evaluateGraph(expanded ? exportGraph : expandGroups(exportGraph, editorState.groups), { outputNodeId: syntheticId }).result;
  if (!result?.metadata?.normalMap?.rgba) throw new Error("Generator did not produce a normal map");
  return result.metadata.normalMap;
}

export function normalMapCanvas(map) {
  const canvas = document.createElement("canvas");
  canvas.width = map.width;
  canvas.height = map.height;
  const context = canvas.getContext("2d");
  const image = context.createImageData(map.width, map.height);
  image.data.set(map.rgba);
  context.putImageData(image, 0, 0);
  return canvas;
}

