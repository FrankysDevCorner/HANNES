/** Editor entry point: wires all UI parts together. */
import { updateHistoryButtons } from "../project/history-controller.js";
import { bindHistoryAndShortcuts } from "./bindings/history-shortcuts.js";
import { bindLibrary } from "../library/dialogs/bind-library-dialogs.js";
import { bindNodePalette } from "../graph/palette/node-palette.js";
import { bindGraphContextMenu } from "../graph/context-menu/context-menu.js";
import { bindOutputAndCompare } from "./bindings/output-compare.js";
import { bindProject } from "../project/project-actions.js";
import { bindProjectMenu } from "../project/menu/project-menu.js";
import { bindToolbarDropdowns } from "../shared/menus/dropdown.js";
import { leaveGroup, makeGroup } from "../groups/group-navigation.js";
import { bindViewportControls } from "./bindings/viewport-controls.js";
import { bindPresentation } from "../../viewer/present.js";
import { bindQuickStart } from "../graph/quick-start.js";
import { loadDefault } from "./default-graph.js";
import { $, history, editorState } from "./state.js";
import { bindAssetIntake } from "../assets/asset-intake.js";

export function initializeEditor(onResult, onComparison = () => {}) {
  editorState.resultCallback = onResult;
  editorState.comparisonCallback = onComparison;
  bindOutputAndCompare();
  bindHistoryAndShortcuts();
  document.addEventListener("hannes:edited", () => {
    document.querySelector("#node-properties .parameter-presets[open]")
      ?.dispatchEvent(new Event("hannes:refresh-preset"));
  });
  bindLibrary();
  bindAssetIntake();
  const closeContextMenu = bindGraphContextMenu();
  bindNodePalette(closeContextMenu);
  bindProjectMenu();
  bindToolbarDropdowns(document.querySelector(".graph-tools"));
  $("back-to-graph").onclick = leaveGroup;
  $("create-group").onclick = makeGroup;
  bindProject();
  bindViewportControls();
  bindPresentation();
  bindQuickStart();
  loadDefault();
  history.reset();
  updateHistoryButtons();
}
