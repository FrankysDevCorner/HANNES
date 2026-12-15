/** Persistent 3D crater placement; the engine remains the sole heightmap writer. */
import { localTerrainNode } from './terrain-scope.js';
import { commitGroupEdit } from '../groups/boundary.js';
import { showProperties } from '../graph/selection.js';
import { evaluate } from '../evaluation/evaluate.js';
import { setMessage } from '../graph/model.js';

let targetId = null;
export function craterPlacementTarget() { return targetId; }
export function craterPlacementRadius() {
  return localTerrainNode(targetId)?.parameters?.radius ?? 0.18;
}
export function cancelCraterPlacement() {
  if (!targetId) return;
  targetId = null;
  window.dispatchEvent(new Event('hannes:crater-placement'));
}
export function beginCraterPlacement(id) {
  const node = localTerrainNode(id);
  if (node?.type !== "crater-stamp") {
    setMessage('Select a Crater Stamp node.', true);
    return false;
  }
  targetId = id;
  window.dispatchEvent(new Event('hannes:crater-placement'));
  setMessage('Click terrain to place crater. Uncheck Place Crater in 3D or press Escape to finish.');
  return true;
}
export function placeCraterAt(point) {
  if (!targetId || !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  const node = localTerrainNode(targetId);
  if (node?.type !== "crater-stamp") { cancelCraterPlacement(); return false; }
  if (commitGroupEdit(()=>{
    node.parameters.x = Math.max(0, Math.min(1, point.x));
    node.parameters.y = Math.max(0, Math.min(1, point.y));
  })===false) return false;
  showProperties(targetId);
  evaluate();
  setMessage('Crater position updated. Click again to reposition, or uncheck Place Crater in 3D.');
  return true;
}
