/** Builds evaluation jobs for node previews. */
import { nodesLayer, editorState, previews } from "../../app/state.js";
import { defAt, nodeAt } from "../../graph/model.js";
import { nodePreviewGraph } from "../../graph/node-preview-graph.js";
import { visibleGraph } from "../../groups/group-navigation.js";

export function isVectorPreview(id) {
  const node = nodeAt(id);
  return !!node && defAt(id)?.outputs?.some((p) => p.type === "vector-field");
}

export function previewJob(id) {
  if (!previews.has(id)) return null;
  const node = nodeAt(id);
  const holder = nodesLayer.querySelector(`[data-id="${id}"] .node-preview`);
  if (!node || !holder) return null;
  const syntheticId = "__preview_output__";
  try {
    return {
      key: `preview:${id}`,
      phase: "Node preview",
      outputNodeId: syntheticId,
      graph: nodePreviewGraph(visibleGraph(), id, { syntheticId, groups: editorState.groups }),
    };
  } catch (error) {
    holder.textContent = error.message;
    holder.classList.add("preview-error");
    return null;
  }
}

export function vectorComponentJob(id, component) {
  if (!previews.has(id) || !nodesLayer.querySelector(`[data-id="${id}"] .node-preview`)) return null;
  const syntheticId = `__preview_${component}__`;
  try {
    return {
      key: `vector:${id}:${component}`,
      phase: "Vector preview",
      outputNodeId: syntheticId,
      graph: nodePreviewGraph(visibleGraph(), id, {
        syntheticId,
        component,
        groups: editorState.groups,
      }),
    };
  } catch (error) {
    return { key: `vector:${id}:${component}`, phase: "Vector preview", error: error.message };
  }
}
