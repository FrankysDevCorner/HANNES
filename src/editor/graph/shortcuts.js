/** Keyboard shortcuts of the graph editor. */
import { selection, editorState } from "../app/state.js";
import { updateGroupButton, visibleGraph } from "../groups/group-navigation.js";
import { copySelectedNodes, cutSelectedNodes, pasteCopiedNodes } from "./clipboard.js";
import { deleteNodesByIds, duplicateNodesByIds, isBoundaryId } from "./model.js";
import { render } from "./node-view.js";
import { showProperties } from "./selection.js";

export function graphShortcutBlocked(event) {
  const target = event.target;
  if (
    target instanceof Element &&
    target.closest('input,textarea,select,[contenteditable], [role="dialog"], .modal, #tf-academy')
  )
    return true;
  return [...document.querySelectorAll('.tf-modal, .modal, [role="dialog"]')].some(
    (dialog) => !dialog.closest("[hidden]") && dialog.getClientRects().length > 0,
  );
}

export function editorShortcut(event) {
  if (event.defaultPrevented || event.altKey) return;
  if (graphShortcutBlocked(event)) return;
  const modifier = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();
  if (modifier && !event.shiftKey && key === "c") {
    if (selection.size && copySelectedNodes()) event.preventDefault();
  } else if (modifier && !event.shiftKey && key === "x") {
    if (selection.size && cutSelectedNodes()) event.preventDefault();
  } else if (modifier && !event.shiftKey && key === "v") {
    if (editorState.graphClipboard) {
      event.preventDefault();
      pasteCopiedNodes();
    }
  } else if (modifier && key === "d") {
    if (selection.size) {
      event.preventDefault();
      duplicateNodesByIds([...selection]);
    }
  } else if (!modifier && !event.shiftKey && (key === "delete" || key === "backspace")) {
    if (selection.size) {
      event.preventDefault();
      deleteNodesByIds([...selection]);
    }
  } else if (modifier && key === "a") {
    event.preventDefault();
    selection.clear();
    visibleGraph()
      .nodes.filter((n) => !isBoundaryId(n.id))
      .forEach((n) => selection.add(n.id));
    editorState.selected = [...selection].at(-1) ?? null;
    render();
    showProperties(editorState.selected);
    updateGroupButton();
  }
}
