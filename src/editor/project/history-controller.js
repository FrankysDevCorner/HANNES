/** Undo/redo: captures and restores editor state through the history stack. */
import {
  $,
  boundaryPositions,
  groupLayouts,
  groupPreviews,
  groupViewports,
  history,
  navigationStack,
  positions,
  previews,
  selection,
  editorState,
} from "../app/state.js";
import { evaluate } from "../evaluation/evaluate.js";
import { setMessage } from "../graph/model.js";
import { render } from "../graph/node-view.js";
import { showProperties } from "../graph/selection.js";
import {
  restoreWorkspace,
  snapshotWorkspace,
  updateNavigation,
  visibleGraph,
} from "../groups/group-navigation.js";

export function captureHistory() {
  const layouts = new Map(
    [...groupLayouts].map(([id, layout]) => [
      id,
      new Map([...layout].map(([key, p]) => [key, { ...p }])),
    ]),
  );
  const groupPreviewStates = new Map([...groupPreviews].map(([id, set]) => [id, new Set(set)]));
  const groupViewportStates = new Map([...groupViewports].map(([id, v]) => [id, { ...v }]));
  const root = editorState.rootState ? structuredClone(editorState.rootState) : null;
  if (editorState.activeGroupId) {
    const layout = new Map([...positions].map(([id, p]) => [id, { ...p }]));
    layouts.set(editorState.activeGroupId, layout);
    groupPreviewStates.set(editorState.activeGroupId, new Set(previews));
    groupViewportStates.set(editorState.activeGroupId, { ...editorState.viewport });
  }
  return structuredClone({
    graph: editorState.graph,
    groups: editorState.groups,
    counter: editorState.counter,
    activeGroupId: editorState.activeGroupId,
    navigationStack: [...navigationStack],
    rootState: editorState.activeGroupId ? root : snapshotWorkspace(),
    groupLayouts: layouts,
    groupPreviews: groupPreviewStates,
    groupViewports: groupViewportStates,
    boundaryPositions,
    workspace: snapshotWorkspace(),
    selected: editorState.selected,
    selection: [...selection],
  });
}

export function updateHistoryButtons() {
  $("undo-action").disabled = !history.canUndo;
  $("redo-action").disabled = !history.canRedo;
}

let historyBatch = null;

/** Combine existing editor operations into a single undoable action. */
export function beginHistoryBatch(projectSwitch = false) {
  if (historyBatch) throw new Error('A history batch is already active.');
  historyBatch = captureHistory();
  if (projectSwitch) captureContext(historyBatch);
}

export function endHistoryBatch() {
  if (!historyBatch) return;
  const before = historyBatch;
  historyBatch = null;
  commitHistory(before);
}

export function commitHistory(before) {
  if (historyBatch) return;
  history.push(before, captureHistory());
  document.dispatchEvent(new Event("hannes:edited"));
  updateHistoryButtons();
}

function restoreHistory(snapshot) {
  editorState.selectedFrame = null;
  editorState.graph = snapshot.graph;
  editorState.groups = snapshot.groups;
  editorState.counter = snapshot.counter;
  editorState.activeGroupId = snapshot.activeGroupId;
  navigationStack.splice(0, navigationStack.length, ...snapshot.navigationStack);
  editorState.rootState = snapshot.rootState;
  groupLayouts.clear();
  for (const [k, v] of snapshot.groupLayouts) groupLayouts.set(k, v);
  groupPreviews.clear();
  for (const [k, v] of snapshot.groupPreviews) groupPreviews.set(k, v);
  groupViewports.clear();
  for (const [k, v] of snapshot.groupViewports) groupViewports.set(k, v);
  boundaryPositions.clear();
  for (const [k, v] of snapshot.boundaryPositions) boundaryPositions.set(k, v);
  restoreWorkspace(snapshot.workspace);
  selection.clear();
  for (const id of snapshot.selection)
    if (visibleGraph().nodes.some((n) => n.id === id)) selection.add(id);
  editorState.selected = visibleGraph().nodes.some((n) => n.id === snapshot.selected)
    ? snapshot.selected
    : null;
  editorState.pending = null;
  updateNavigation();
  render();
  showProperties(editorState.selected);
  evaluate();
  updateHistoryButtons();
}

function captureContext(state) {
  document.dispatchEvent(new CustomEvent("hannes:capture-context",{detail:state}));
}

export function historyStep(direction) {
  const current = captureHistory();
  if (history.switchesProject(direction)) captureContext(current);
  const target = direction === "undo" ? history.undo(current) : history.redo(current);
  if (!target) return;
  if (target.projectContext) {
    document.dispatchEvent(new Event("hannes:project-switch"));
    document.dispatchEvent(new CustomEvent("hannes:restore-context",{detail:target.projectContext}));
  }
  restoreHistory(target);
  document.dispatchEvent(new Event("hannes:edited"));
  setMessage(direction === "undo" ? "Undo complete." : "Redo complete.");
}
