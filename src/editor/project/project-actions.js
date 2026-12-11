import { downloadBlob } from "../export/shared/download.js";
import { bindSettingsDialog } from "./dialogs/settings/settings.js";
import { bindSnapshotsDialog } from "./dialogs/snapshots/snapshots-dialog.js";
import { openAssetStore } from "../assets/asset-store.js";
import { exportPortableProject, importPortableProject, projectAssetIds } from "./portable-project.js";
import { normalizeSettings } from "./project-settings.js";
import { resetScriptExecutionPermission } from "../evaluation/script-execution-permission.js";
/** Project save/load and snapshots. */
import { evaluate } from "../evaluation/evaluate.js";
import { setMessage } from "../graph/model.js";
import { render } from "../graph/node-view.js";
import { select } from "../graph/selection.js";
import { applyViewport } from "../graph/view-transform.js";
import { reconcileGroupLayouts } from "../groups/group-layouts.js";
import {
  saveWorkspace,
  snapshotWorkspace,
  updateNavigation,
} from "../groups/group-navigation.js";
import {
  updateHistoryButtons,
} from "./history-controller.js";
import { projectSaveState } from "./project-save-state.js";
import { migrateTerrainOutputs, serializeProject } from "./project.js";
import {
  MAX_PROJECT_BYTES,
  decodeSnapshotProject,
  encodeSnapshotProject,
} from "./snapshots.js";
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

let currentSettings = null;
export function getProjectSettings() {
  return normalizeSettings(currentSettings ?? {});
}
function applyPreviewDefault() {
  const control = $("terrain-material");
  if (control && currentSettings) {
    control.value = currentSettings.preview;
    control.dispatchEvent(new Event("change", { bubbles: true }));
  }
}
export function bindProject() {
  currentSettings = normalizeSettings();
  $("terrain-material").addEventListener("change", event => {
    if (currentSettings) currentSettings = normalizeSettings({ ...currentSettings, preview: event.currentTarget.value });
  });
  applyPreviewDefault();
  bindSettingsDialog();
  bindSnapshotsDialog(currentProject, applyLoadedProject);

  let portableBusy = false;
  $("save-project").onclick = async () => {
    if (portableBusy) return;
    portableBusy = true;
    let db;
    try {
      const content = encodeSnapshotProject(currentProject(), editorState.snapshots);
      if (projectAssetIds(JSON.parse(content)).size) {
        db = await openAssetStore();
        const blob = await exportPortableProject(content, db);
        downloadBlob(blob, "hannes-project.zip");
        setMessage("Project saved with library assets.");
      } else {
        downloadBlob(new Blob([content], { type: "application/json" }), "hannes-project.json");
        setMessage("Project saved as JSON.");
      }
      document.dispatchEvent(new CustomEvent("terraforge:mascot-action", { detail: { action: "save" } }));
    } catch (error) {
      setMessage(`Save failed: ${error.message}`, true);
    } finally {
      db?.close();
      portableBusy = false;
    }
  };
  $("export-portable-project").onclick = async () => {
    if (portableBusy) return;
    portableBusy = true;
    let db;
    try {
      const text = encodeSnapshotProject(currentProject(), editorState.snapshots);
      db = await openAssetStore();
      const blob = await exportPortableProject(text, db);
      downloadBlob(blob, "hannes-portable.zip");
      setMessage('Portable project exported.');
    } catch (e) {
      setMessage(`Export failed: ${e.message}`, true);
    } finally {
      db?.close();
      portableBusy = false;
    }
  };
  $("import-portable-project").onclick = () => {
    if (!portableBusy) $("portable-project-file").click();
  };
  $("portable-project-file").addEventListener('change', async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || portableBusy) return;
    portableBusy = true;
    let db;
    try {
      if (file.size > 512 * 1024 * 1024) throw Error('Portable project exceeds 512 MiB.');
      db = await openAssetStore();
      const { loaded, added, reused } = await importPortableProject(new Uint8Array(await file.arrayBuffer()), db);
      applyLoadedProject(loaded);
      editorState.snapshots = loaded.snapshots;
      history.reset();
      updateHistoryButtons();
      setMessage(`Portable project loaded: ${added} assets imported, ${reused} reused.`);
    } catch (e) {
      setMessage(`Import failed: ${e.message}`, true);
    } finally {
      db?.close();
      portableBusy = false;
    }
  });
  $("load-project").onclick = () => $("project-file").click();
  $("project-file").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || portableBusy) return;
    portableBusy = true;
    let db;
    try {
      const signature = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      if (signature[0] === 80 && signature[1] === 75 && signature[2] === 3 && signature[3] === 4) {
        if (file.size > 512 * 1024 * 1024) throw Error('Portable project exceeds 512 MiB.');
        db = await openAssetStore();
        const { loaded, added, reused } = await importPortableProject(new Uint8Array(await file.arrayBuffer()), db);
        applyLoadedProject(loaded);
        editorState.snapshots = loaded.snapshots;
        history.reset();
        updateHistoryButtons();
        setMessage(`Project loaded: ${added} assets imported, ${reused} reused.`);
        return;
      }
      if (file.size > MAX_PROJECT_BYTES) throw new Error("Project file exceeds 32 MB.");
      const loaded = decodeSnapshotProject(await file.text());
      applyLoadedProject(loaded);
      editorState.snapshots = loaded.snapshots;
      history.reset();
      updateHistoryButtons();
      setMessage(`Project loaded: ${file.name} · ${editorState.graph.nodes.length} nodes.`);
    } catch (error) {
      setMessage(`Load failed: ${error.message}`, true);
    } finally {
      db?.close();
      portableBusy = false;
    }
  });
}

function currentProject() {
  if (editorState.activeGroupId) saveWorkspace();
  const saved = projectSaveState({
    activeGroupId: editorState.activeGroupId,
    rootState: editorState.rootState,
    currentWorkspace: snapshotWorkspace(),
  });
  const layouts = reconcileGroupLayouts(
    editorState.groups,
    Object.fromEntries([...groupLayouts].map(([id, layout]) => [id, Object.fromEntries(layout)])),
  );
  return serializeProject(
    editorState.graph,
    saved.positions,
    saved.previews,
    saved.viewport,
    editorState.groups,
    layouts,
    undefined,
    currentSettings,
  );
}

function applyLoadedProject(loaded) {
  resetScriptExecutionPermission();
  currentSettings = normalizeSettings(loaded.settings ?? {});
  applyPreviewDefault();
  editorState.activeGroupId = null;
  navigationStack.length = 0;
  editorState.rootState = null;
  groupLayouts.clear();
  groupPreviews.clear();
  groupViewports.clear();
  boundaryPositions.clear();
  editorState.graph = migrateTerrainOutputs(loaded.graph, loaded.positions);
  editorState.groups = loaded.groups;
  for (const [id, layout] of Object.entries(loaded.groupLayouts))
    groupLayouts.set(id, new Map(Object.entries(layout)));
  positions.clear();
  previews.clear();
  for (const id of loaded.previews) previews.add(id);
  for (const [id, pos] of loaded.positions) positions.set(id, pos);
  editorState.counter = [
    ...editorState.graph.nodes,
    ...editorState.groups.flatMap((g) => g.nodes),
  ].reduce(
    (max, node) => Math.max(max, /^node-\d+$/.test(node.id) ? Number(node.id.slice(5)) : 0),
    0,
  );
  editorState.viewport = loaded.viewport ?? { x: 0, y: 0, zoom: 1 };
  applyViewport();
  editorState.selectedFrame = null;
  editorState.selectedMainOutputId = null;
  editorState.selected = null;
  editorState.pending = null;
  selection.clear();
  updateNavigation();
  render();
  select(null);
  evaluate();
}
