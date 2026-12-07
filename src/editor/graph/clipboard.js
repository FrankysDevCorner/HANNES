/** Copy and paste of selected nodes. */
import { positions, selection, editorState } from "../app/state.js";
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
  if (
    editorState.activeGroupId &&
    editorState.graphClipboard.nodes.some((n) =>
      ["seamless-terrain-output", "seamless-terrain", "output", "terrain-output-simple", "terrain-output-material"].includes(n.type),
    )
  )
    return setMessage("Seamless Terrain Output is only available in the root graph.", true);
  const clipboard = editorState.graphClipboard;
  const offset = 40 * (editorState.clipboardPasteCount + 1);
  if (insertIndependentCopies(clipboard.nodes, clipboard.connections, clipboard.positions, offset, "Pasted"))
    editorState.clipboardPasteCount++;
}
