import { readSetting } from "../../../shared/storage-migration.js";
import { normalizeFloatingPanels } from "./floating-layout.js";
import { DEFAULT_DOCK_TREE, normalizeDockTree, withAnalysisPanels, ANALYSIS_PANELS } from "./dock-layout.js";

const WORKSPACE_KEY = "hannes-workspace-v1";
const DOCK_KEY = "hannes-dock-tree-v1";

export const PANEL_WIDTHS = {
  propsWidth: { min: 240, max: 520, initial: 290 },
  previewWidth: { min: 300, max: 750, initial: 390 },
};

function readLayout(key) {
  try { return JSON.parse(readSetting(localStorage, key)); }
  catch { return null; }
}

function writeLayout(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* The workspace still works when storage is unavailable. */ }
}

export function workspaceLayout(preferences, dockTree = DEFAULT_DOCK_TREE) {
  const value = preferences ?? {};
  const width = key => {
    const { min, max, initial } = PANEL_WIDTHS[key];
    return Number.isFinite(value[key]) ? Math.max(min, Math.min(max, value[key])) : initial;
  };
  const tree = normalizeDockTree(dockTree);
  const contains = (node, id) => node.panel ? node.panel === id : contains(node.first, id) || contains(node.second, id);
  return {
    floatingPanels: normalizeFloatingPanels(value.floatingPanels),
    analysisVisible: Object.fromEntries(ANALYSIS_PANELS.map(id => [id, typeof value.analysisVisible?.[id] === "boolean" ? value.analysisVisible[id] : preferences != null && value.analysisVisible == null])),
    propsWidth: width("propsWidth"),
    previewWidth: width("previewWidth"),
    propsVisible: value.propsVisible !== false,
    previewsVisible: value.previewsVisible !== false,
    expanded: value.maximized === true ? "editor" : null,
    dockOrder: value.dockOrder === "props-first" ? "props-first" : "previews-first",
    dockTree: contains(tree, "cross-section") ? tree : withAnalysisPanels(tree),
  };
}

export function loadWorkspaceLayout() {
  return workspaceLayout(readLayout(WORKSPACE_KEY), readLayout(DOCK_KEY));
}

export function saveWorkspaceLayout({ expanded, dockTree, ...preferences }) {
  // Preserve the existing browser storage formats. Preview expansion is temporary.
  writeLayout(WORKSPACE_KEY, { ...preferences, maximized: expanded === "editor" });
  writeLayout(DOCK_KEY, dockTree);
}
