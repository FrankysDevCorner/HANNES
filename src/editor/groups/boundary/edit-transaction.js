import { groupById } from "../group-navigation.js";
import { reconcileWorldInputs } from "../../../engine/core/dynamic-inputs.js";
import { evaluateGraph } from "../../../engine/core/graph.js";
import { expandGroups } from "../../../engine/groups/groups.js";
import { editorState } from "../../app/state.js";
import { setMessage } from "../../graph/model.js";
import { captureHistory, commitHistory } from "../../project/history-controller.js";

export function validateGroupEditGraph(expanded) {
  // Group editing is allowed to be incomplete and to expose multiple Preview
  // targets. Evaluate each target explicitly; do not require one global output.
  const targets = expanded.nodes.filter(
    (n) => n.type === "output" || n.type === "multi-channel-output",
  );
  for (const target of targets) {
    try {
      evaluateGraph(expanded, { outputNodeId: target.id });
    } catch (error) {
      if (/^missing required connection: /.test(error.message)) continue;
      throw error;
    }
  }
}

/** Apply an edit and record its single undo step, including edits on the root graph. */
export function commitGroupEdit(change) {
  const before = captureHistory();
  if (!editorState.activeGroupId) {
    const value = change();
    reconcileWorldInputs(editorState.graph, before.graph);
    commitHistory(before);
    return value;
  }
  const group = groupById(editorState.activeGroupId);
  const old = structuredClone(group);
  try {
    change();
    reconcileWorldInputs(group, old);
    expandGroups(editorState.graph, editorState.groups);
    validateGroupEditGraph(expandGroups(editorState.graph, editorState.groups));
    commitHistory(before);
    return true;
  } catch (error) {
    Object.assign(group, old);
    setMessage(`Group edit rejected: ${error.message}`, true);
    return false;
  }
}
