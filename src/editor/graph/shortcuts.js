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
    target.closest('input,textarea,select,[contenteditable], [role="dialog"], .modal, #hannes-academy, #node-context-menu')
  )
    return true;
  return [...document.querySelectorAll('.hannes-modal, .modal, [role="dialog"]')].some(
    (dialog) => dialog.id !== "hannes-node-handbook" && !dialog.closest("[hidden]") && dialog.getClientRects().length > 0,
  );
}

export function editorShortcut(event) {
  if (event.defaultPrevented || event.altKey || event.isComposing) return;
  if (graphShortcutBlocked(event)) return;
  const modifier = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();
  if (!document.getElementById("hannes-startup")?.getClientRects().length &&
      !document.querySelector("#terrain-presentation canvas")) {
    if (modifier && !event.shiftKey && key === "s") {
      event.preventDefault();
      if (!event.repeat) document.getElementById("save-project")?.click();
      return;
    }
    if (!modifier && key === "/") {
      const search = document.getElementById("node-palette-search");
      if (!search?.getClientRects().length) return;
      event.preventDefault();
      search.focus();
      search.select();
      return;
    }
    if (!modifier && event.shiftKey && (key === "p" || key === "l")) {
      const section = key === "p" ? ".parameter-presets" : ".related-lessons";
      const box = document.querySelector("#node-properties " + section);
      if (!box?.getClientRects().length) return;
      event.preventDefault();
      if (event.repeat) return;
      box.open = !box.open;
      box.querySelector("summary").focus();
      return;
    }
  }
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
