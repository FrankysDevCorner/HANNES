/** Copy and paste of selected nodes. */
import { isNodeAllowed } from "./node-scope.js";
import { defs, positions, selection, editorState } from "../app/state.js";
import { visibleGraph } from "../groups/group-navigation.js";
import { deleteNodesByIds, isBoundaryId, setMessage, insertIndependentCopies } from "./model.js";

export function copySelectedNodes() {
  const working = visibleGraph();
  const nodes = working.nodes.filter((n) => selection.has(n.id) && !isBoundaryId(n.id));
  if (!nodes.length) return false;
  const ids = new Set(nodes.map((n) => n.id));
  editorState.graphClipboard = {
    nodes: structuredClone(nodes),
    connections: structuredClone(
      working.connections.filter((c) => ids.has(c.from.node) && ids.has(c.to.node)),
    ),
    positions: nodes.map((n) => ({ ...(positions.get(n.id) ?? { x: 80, y: 80 }) })),
  };
  editorState.clipboardPasteCount = 0;
  setMessage(`Copied ${nodes.length} node${nodes.length === 1 ? "" : "s"}.`);
  return true;
}

export function cutSelectedNodes() {
  if (!copySelectedNodes()) return false;
  deleteNodesByIds([...selection].filter(id => !isBoundaryId(id)));
  return true;
}

export function pasteCopiedNodes() {
  if (!editorState.graphClipboard?.nodes.length) return;
  const blocked = editorState.graphClipboard.nodes.find(n => !isNodeAllowed(n.type, editorState.activeGroupId));
  if (blocked) return setMessage(`${defs.get(blocked.type)?.label ?? blocked.type} is only available in the root graph.`, true);
  const clipboard = editorState.graphClipboard;
  const offset = 40 * (editorState.clipboardPasteCount + 1);
  if (insertIndependentCopies(clipboard.nodes, clipboard.connections, clipboard.positions, offset, "Pasted"))
    editorState.clipboardPasteCount++;
}
