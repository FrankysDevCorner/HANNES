/** Persistent 3D crater placement; the engine remains the sole heightmap writer. */
import { editorState } from './state.js';
import { captureHistory, commitHistory } from '../project/history-controller.js';
import { showProperties } from '../graph/selection.js';
import { evaluate } from '../evaluation/evaluate.js';
import { setMessage } from '../graph/model.js';

let targetId = null;
export function craterPlacementTarget() { return targetId; }
export function craterPlacementRadius() {
  return editorState.graph.nodes.find(n => n.id === targetId)?.parameters?.radius ?? 0.18;
}
export function cancelCraterPlacement() {
  if (!targetId) return;
  targetId = null;
  window.dispatchEvent(new Event('terraforge:crater-placement'));
}
export function beginCraterPlacement(id) {
  const node = editorState.graph.nodes.find(n => n.id === id && n.type === 'crater-stamp');
  if (!node || editorState.activeGroupId) {
    setMessage('Open the root graph and select a Crater Stamp node.', true);
    return false;
  }
  targetId = id;
  window.dispatchEvent(new Event('terraforge:crater-placement'));
  setMessage('Click terrain to place crater. Uncheck Place Crater in 3D or press Escape to finish.');
  return true;
}
export function placeCraterAt(point) {
  if (!targetId || !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  const node = editorState.graph.nodes.find(n => n.id === targetId && n.type === 'crater-stamp');
  if (!node || editorState.activeGroupId) { cancelCraterPlacement(); return false; }
  const before = captureHistory();
  node.parameters.x = Math.max(0, Math.min(1, point.x));
  node.parameters.y = Math.max(0, Math.min(1, point.y));
  commitHistory(before);
  showProperties(editorState.selected);
  evaluate();
  setMessage('Crater position updated. Click again to reposition, or uncheck Place Crater in 3D.');
  return true;
}
