import { chooseMainOutput } from "../evaluation/main-output-selector.js";
import { localTerrainNode } from "../app/terrain-scope.js";
import { raiseConnectedNodes, applyNodeStack } from "./node-stack.js";
/** Node selection and showing the properties panel. */
import { isPreviewTarget } from "../../engine/core/graph.js";
import { craterPlacementTarget, cancelCraterPlacement } from "../app/crater-placement.js";
import { notify3DSculptAvailability } from "../app/sculpt-3d.js";
import { $, nodesLayer, selection, editorState, positions } from "../app/state.js";
import { evaluate, refreshGraphView, syncMainOutputSelector } from "../evaluation/evaluate.js";
import { updateGroupButton, visibleGraph } from "../groups/group-navigation.js";
import { renderNodeProperties } from "../properties/node-properties.js";
import { renderFrames } from "./frames-view.js";

function refreshSettlementSelection() {
  const node=localTerrainNode();
  if(node?.type==="settlement") refreshGraphView("selection");
}

function focusPreviewTarget(id) {
  if (editorState.activeGroupId || !id) return;
  const node = editorState.graph.nodes.find((n) => n.id === id);
  if (!isPreviewTarget(node)) return;
  const changed = editorState.selectedMainOutputId !== id;
  chooseMainOutput(id);
  if (!changed) return;
  syncMainOutputSelector();
  evaluate();
}

export function toggleSelection(id) {
  if (selection.has(id)) selection.delete(id);
  else { selection.add(id); raiseConnectedNodes(positions, selection, visibleGraph().connections, id); }
  applyNodeStack(nodesLayer, positions);
  editorState.selected = selection.has(id) ? id : ([...selection].at(-1) ?? null);
  if (craterPlacementTarget() && craterPlacementTarget() !== editorState.selected) cancelCraterPlacement();
  showProperties(editorState.selected);
  for (const el of nodesLayer.children)
    el.classList.toggle("selected", selection.has(el.dataset.id));
  updateGroupButton();
  notify3DSculptAvailability();
  if (selection.has(id)) focusPreviewTarget(id);
  refreshSettlementSelection();
  document.dispatchEvent(new CustomEvent('hannes:node-selection-changed', { detail: { id: editorState.selected } }));
}

export function select(id) {
  editorState.selected = id;
  selection.clear();
  if (id) { selection.add(id); raiseConnectedNodes(positions, selection, visibleGraph().connections, id); }
  applyNodeStack(nodesLayer, positions);
  for (const el of nodesLayer.children)
    el.classList.toggle("selected", selection.has(el.dataset.id));
  updateGroupButton();
  if (craterPlacementTarget() && craterPlacementTarget() !== id) cancelCraterPlacement();
  showProperties(id);
  notify3DSculptAvailability();
  focusPreviewTarget(id);
  refreshSettlementSelection();
  document.dispatchEvent(new CustomEvent('hannes:node-selection-changed', { detail: { id } }));
}

export function showProperties(id) {
  if (editorState.selectedFrame) {
    editorState.selectedFrame = null;
    renderFrames();
  }
  const pane = $("node-properties");
  if (id) renderNodeProperties(id, pane);
  else pane.textContent = "Select a node to edit its parameters.";
}
