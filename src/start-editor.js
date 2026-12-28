import { bindConnectedTools } from "./viewer/connected-tools.js";
import { initializeGraphAnchors } from "./editor/app/state.js";
import { initializeParameterLinkEvents } from "./editor/groups/visual-parameter-links.js";
import { initializeWireEvents } from "./editor/graph/wires.js";
import { initializeParameterRowEvents } from "./editor/properties/parameters/parameter-row.js";
import { initializeMaterialChannelEvents } from "./editor/properties/terrain/material-channels.js";
import { initializeControlPolish, initializePortPriority } from "./shared/control-polish.js";
import { initializeUpdateNotification } from "./shared/update-notification.js";
import { checkForUpdate } from "./shared/update-check.js";
import { initializeTaskMonitor } from "./editor/evaluation/performance/task-monitor.js";
/** HANNES application entry point: wires the 3D viewer and the node editor together. */
import { initializeMascot } from "./mascot/mascot.js";
import { initializeAcademy } from "./academy/academy.js";
import { initializeNodeHandbook } from "./mascot/handbook/node-handbook.js";
import { initializePerformanceDiagnostics } from "./viewer/performance-diagnostics.js";
import { initializeTerrainTimeline } from "./viewer/terrain-timeline.js";
import { initializeCrossSection } from "./viewer/cross-section/cross-section.js";
import { initializeWorkspace } from "./editor/app/workspace/workspace.js";
import { initializeEditor } from "./editor/editor.js";
import { bindViewerControls } from "./viewer/controls.js";
import { bindPlayWorld } from "./editor/export/world/play-world.js";
import { showComparison, showResult } from "./viewer/results.js";
import { init3D, resize } from "./viewer/scene.js";
import { bindSculptBrush, syncSculptToolbar } from "./viewer/sculpt-brush.js";

import { initializePanelTabs } from "./editor/app/panels/panel-tabs.js";

export async function startEditor(panels, startupStep) {
  initializeGraphAnchors();
  initializeParameterLinkEvents();
  initializeWireEvents();
  initializeParameterRowEvents();
  initializeMaterialChannelEvents();
  bindSculptBrush();
  bindViewerControls();
  bindPlayWorld();
  initializeCrossSection();
  initializeTerrainTimeline();
  init3D();
  initializePerformanceDiagnostics();
  initializeTaskMonitor();
  syncSculptToolbar();
  bindConnectedTools();
  await startupStep(2, "3D viewer initialized");
  initializeWorkspace(panels, { onResize: resize });
  initializePanelTabs(panels, { onResize: resize });
  await startupStep(3, "Workspace initialized");
  initializeEditor(showResult, showComparison);
  initializeNodeHandbook();
  initializeAcademy();
  try { initializeMascot(); } catch (error) { console.warn("Optional mascot unavailable:", error); }
  initializeControlPolish();
  initializePortPriority();
  initializeUpdateNotification();
  setTimeout(() => { void checkForUpdate().then(release => { if (release) document.dispatchEvent(new CustomEvent("hannes:update-available", {detail:release})); }).catch(() => {}); }, 0);
}
