/** Loads the default starter graph. */
import { evaluate } from "../evaluation/evaluate.js";
import { render } from "../graph/node-view.js";
import { select } from "../graph/selection.js";
import { fitGraph } from "../graph/view-transform.js";
import { updateNavigation } from "../groups/group-navigation.js";
import { resetScriptExecutionPermission } from "../evaluation/script-execution-permission.js";
import {
  boundaryPositions,
  groupLayouts,
  groupPreviews,
  groupViewports,
  navigationStack,
  positions,
  previews,
  selection,
  editorState,
} from "./state.js";

export function loadDefault() {
  resetScriptExecutionPermission();
  editorState.counter = 0;
  editorState.selected = null;
  editorState.pending = null;
  selection.clear();
  editorState.groups = [];
  editorState.activeGroupId = null;
  navigationStack.length = 0;
  editorState.rootState = null;
  groupLayouts.clear();
  groupPreviews.clear();
  groupViewports.clear();
  boundaryPositions.clear();
  positions.clear();
  previews.clear();
  updateNavigation();
  editorState.graph = { nodes: [], connections: [] };
  render();
  select(null);
  evaluate();
  fitGraph();
}
