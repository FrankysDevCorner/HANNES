import { libraryConfirm } from '../shared/dialogs/form-dialog.js';
import { hasWindowDraft, hasPendingField } from '../shared/dialogs/window-stack.js';
import { setProjectResolution } from "./terrain-resolution.js";
import { bindRecovery } from "./recovery.js";
import { downloadBlob } from "../export/shared/download.js";
import { bindSettingsDialog } from "./dialogs/settings/settings.js";
import { bindSnapshotsDialog, setProjectSnapshots } from "./dialogs/snapshots/snapshots-dialog.js";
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
function applyResolution() {
  setProjectResolution(currentSettings.terrainResolution);
  document.dispatchEvent(new Event("hannes:terrain-resolution-changed"));
}
function applyPreviewDefault() {
  const control = $("terrain-material");
  if (control && currentSettings) {
    control.value = currentSettings.preview;
    control.dispatchEvent(new Event("change", { bubbles: true }));
  }
}
export function bindProject() {
  function configure(settings) {
    currentSettings = normalizeSettings(settings);
    applyResolution();
    applyPreviewDefault();
  }
  document.addEventListener("hannes:capture-context", e => {
    e.detail.projectContext = {settings:getProjectSettings(), snapshots:editorState.snapshots};
  });
  document.addEventListener("hannes:restore-context", e => {
    setProjectSnapshots(e.detail.snapshots);
    configure(e.detail.settings);
  });
  currentSettings = normalizeSettings();
  applyResolution();
  $("terrain-material").addEventListener("change", event => {
    if (currentSettings) currentSettings = normalizeSettings({ ...currentSettings, preview: event.currentTarget.value });
  });
  applyPreviewDefault();
  bindSettingsDialog(getProjectSettings, changes => {
    currentSettings = normalizeSettings({...currentSettings,...changes});
    if ("terrainResolution" in changes) applyResolution();
    document.dispatchEvent(new Event("hannes:edited"));
  });
  bindSnapshotsDialog(currentProject, applyLoadedProject, getProjectSettings, downloadProject);
  bindRecovery(currentProject, applyLoadedProject);

  let portableBusy = false, revision = 0, savedRevision = 0;
  const edited = () => { revision++; };
  document.addEventListener("hannes:edited", edited);
  document.addEventListener("hannes:project-switch", edited);
  $("project-settings-preview")?.addEventListener("change", edited);
  $("terrain-material").addEventListener("change", event => { if (event.isTrusted) edited(); });
  const dirty = () => revision !== savedRevision;
  window.addEventListener("beforeunload", event => {
    if (!dirty() && !hasWindowDraft() && !hasPendingField($("node-properties"))) return;
    event.preventDefault();
    event.returnValue = "";
  });
  const confirmOpen = () => {
    if (!dirty() && !editorState.graph.nodes.length && !editorState.groups.length &&
        !editorState.graph.frames?.length && !editorState.snapshots.length) return Promise.resolve(true);
    return libraryConfirm("Replace project", "Opening this file replaces the current project and its undo history. Save first to keep your work.", "Replace");
  };
  $("save-project").onclick = async () => {
    if (portableBusy) return;
    portableBusy = true;
    try {
      const savingRevision = revision;
      const content = encodeSnapshotProject(currentProject(), editorState.snapshots);
      await downloadProject(content,"hannes-project");
      savedRevision = savingRevision;
      setMessage("Project saved.");
      document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: "save" } }));
    } catch (error) {
      setMessage(`Save failed: ${error.message}`, true);
    } finally {
      portableBusy = false;
    }
  };
  $("export-portable-project").onclick = async () => {
    if (portableBusy) return;
    portableBusy = true;
    let db;
    try {
      const savingRevision = revision;
      const text = encodeSnapshotProject(currentProject(), editorState.snapshots);
      db = await openAssetStore();
      const blob = await exportPortableProject(text, db);
      downloadBlob(blob, "hannes-portable.zip");
      savedRevision = savingRevision;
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
      if (!await confirmOpen()) return;
      db = await openAssetStore();
      const { loaded, added, reused } = await importPortableProject(new Uint8Array(await file.arrayBuffer()), db);
      document.dispatchEvent(new Event("hannes:project-switch"));
      applyLoadedProject(loaded);
      setProjectSnapshots(loaded.snapshots);
      history.reset();
      savedRevision = revision;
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
        if (!await confirmOpen()) return;
        db = await openAssetStore();
        const { loaded, added, reused } = await importPortableProject(new Uint8Array(await file.arrayBuffer()), db);
        document.dispatchEvent(new Event("hannes:project-switch"));
        applyLoadedProject(loaded);
        setProjectSnapshots(loaded.snapshots);
        history.reset();
        savedRevision = revision;
        updateHistoryButtons();
        setMessage(`Project loaded: ${added} assets imported, ${reused} reused.`);
        return;
      }
      if (file.size > MAX_PROJECT_BYTES) throw new Error("Project file exceeds 32 MB.");
      const loaded = decodeSnapshotProject(await file.text());
      if (!await confirmOpen()) return;
      document.dispatchEvent(new Event("hannes:project-switch"));
      applyLoadedProject(loaded);
      setProjectSnapshots(loaded.snapshots);
      history.reset();
      savedRevision = revision;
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
  applyResolution();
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

async function downloadProject(content, name) {
  if (!projectAssetIds(JSON.parse(content)).size) {
    downloadBlob(new Blob([content], {type:"application/json"}), name+".json");
    return;
  }
  const db = await openAssetStore();
  try { downloadBlob(await exportPortableProject(content,db), name+".zip"); }
  finally { db.close(); }
}
