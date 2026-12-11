import { libraryConfirm } from '../shared/dialogs/form-dialog.js';
import { expandGroups } from "../../engine/groups/groups.js";
import { parameterTargets } from "../../engine/groups/parameter-links.js";
import { loadDefault } from "../app/default-graph.js";
import { positions, previews, selection, editorState } from "../app/state.js";
import { evaluate } from "../evaluation/evaluate.js";
import { groupById } from "../groups/group-navigation.js";
import { captureHistory, commitHistory } from "../project/history-controller.js";
import { setMessage } from "./model.js";
import { render } from "./node-view.js";
import { select } from "./selection.js";

export async function resetGraph() {
  const graphAtOpen = editorState.graph;
  const groupAtOpen = editorState.activeGroupId;
  if (
    !await libraryConfirm("Reset graph",
      editorState.activeGroupId
        ? "Reset the current group graph? Internal connections and non-interface nodes will be removed; published port nodes are preserved."
        : "Reset the main graph? This will remove all project nodes and groups.",
      "Reset",
    )
  )
    return;
  if (editorState.graph !== graphAtOpen || editorState.activeGroupId !== groupAtOpen) return;
  const before = captureHistory();
  if (editorState.activeGroupId) {
    const group = groupById(editorState.activeGroupId);
    const old = structuredClone(group);
    // Keep published ports and their referenced nodes valid for all parent instances.
    // Remove optional internal connections and unused nodes only.
    const protectedIds = new Set([
      ...group.inputs.map((p) => p.to?.node),
      ...group.outputs.map((p) => p.from?.node),
      ...(group.parameters ?? []).flatMap(p => parameterTargets(p).map(t => t.node)),
    ]);
    group.nodes = group.nodes.filter((n) => protectedIds.has(n.id));
    group.connections = [];
    group.frames = [];
    try {
      expandGroups(editorState.graph, editorState.groups);
    } catch (error) {
      Object.assign(group, old);
      return setMessage(`Group reset blocked: ${error.message}`, true);
    }
    for (const id of [...positions.keys()]) if (!protectedIds.has(id)) positions.delete(id);
    previews.clear();
    selection.clear();
    editorState.selected = null;
    editorState.pending = null;
    render();
    select(null);
    evaluate();
    commitHistory(before);
    setMessage(
      "Group graph reset. Published port nodes were retained to preserve parent connections.",
    );
  } else {
    loadDefault();
    commitHistory(before);
  }
}
