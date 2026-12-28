import { renderWorldFields } from "../../../export/world/world-fields.js";
import { gameNodePreferences, GAME_NODES_CHANGED } from "../../../graph/palette/game-node-preferences.js";
import { cancelSupersededEvaluations, setCancelSupersededEvaluations } from "../../../evaluation/evaluation-preferences.js";
import { readSetting } from "../../../../shared/storage-migration.js";
import { MAX_SNAPSHOTS } from "../../project-settings.js";
import { UPDATE_KEY, updatesEnabled } from "../../../../shared/update-check.js";
import { TERRAIN_RESOLUTIONS, readTerrainResolution } from "../../terrain-resolution.js";
import { applyUiScale, readUiScale } from "../../../../shared/ui-scale.js";
import { MASCOT_KEY as mascotKey, mascotEnabled } from "../../../../mascot/preferences.js";
import { bindPersonalitySettings } from '../../../../mascot/personality.js';
import { bindVoiceSettings } from '../../../../mascot/voice.js';
import { $ } from "../../../../shared/dom.js";

export function bindSettingsDialog(readSettings, updateSettings) {
  const dialog = $("project-settings-modal");
  let focusBeforeOpen = null;
  dialog.addEventListener("close", () => {
    const target = focusBeforeOpen;
    focusBeforeOpen = null;
    queueMicrotask(() => { if (target?.isConnected) target.focus(); });
  });
  const updateToggle = $("app-update-check");
  if (updateToggle) {
    updateToggle.checked = updatesEnabled();
    updateToggle.addEventListener("change", () => { try { localStorage.setItem(UPDATE_KEY, String(updateToggle.checked)); } catch {} document.dispatchEvent(new Event("hannes:update-preference-changed")); });
  }
  const cancelOutdated = $("cancel-outdated-calculations");
  if (cancelOutdated) {
    cancelOutdated.checked = cancelSupersededEvaluations();
    cancelOutdated.addEventListener("change", () => setCancelSupersededEvaluations(cancelOutdated.checked));
  }
  const gameNodesToggle = $("show-game-nodes");
  const worldFields = $("game-world-fields");
  const worldGroup = $("game-world-settings");
  const worldStatus = $("game-world-settings-status");
  const heightInput = document.createElement("input");
  Object.assign(heightInput,{type:"number",min:"20",max:"200",step:"10",required:true,
    id:"game-terrain-height",title:"20–200% in steps of 10%. Also updates the 3D View and Godot Terrain export."});
  const worldEditor = renderWorldFields(worldFields,readSettings().gameWorld,{settings:true,heightInput});
  function commitWorldSettings() {
    if (worldGroup.disabled) return;
    const {gameWorld:previous,terrainHeightPercent:previousHeight}=readSettings();
    const next=worldEditor.read({report:false});
    if (!heightInput.checkValidity()) {
      heightInput.value=String(previousHeight);
      worldStatus.textContent="Terrain height must be 20–200% in steps of 10%. Previous height restored.";
      return;
    }
    const terrainHeightPercent=Number(heightInput.value);
    if (!next) {
      worldEditor.reset(previous);
      heightInput.value=String(previousHeight);
      worldStatus.textContent="Invalid value. Previous World Settings restored.";
      return;
    }
    if(JSON.stringify(previous)!==JSON.stringify(next)||terrainHeightPercent!==previousHeight) {
      updateSettings({gameWorld:next,terrainHeightPercent});
      worldStatus.textContent=next.size!==previous.size || terrainHeightPercent!==previousHeight
        ? "New dimensions applied. Game may use different local settings for this terrain."
        : "World Settings applied.";

    }
  }
  // A deferred change event from a field losing focus must not restore stale
  // dialog values after the dialog has closed and the 3D View was edited.
  worldFields.addEventListener("change", () => {
    if (dialog.open) commitWorldSettings();
  });
  // Commit before closing. The native close event is queued and may run
  // after a subsequent 3D View height edit, overwriting the newer value.
  dialog.addEventListener("cancel",commitWorldSettings);
  function syncGameSettings() {
    if (!gameNodesToggle) return;
    gameNodesToggle.checked = readSettings().gameEnabled;
    gameNodesToggle.disabled = !gameNodePreferences.installed();
    worldGroup.disabled = !gameNodePreferences.visible();
    $("game-nodes-note").textContent=gameNodePreferences.installed()
      ? "Game module installed. Controls Play World and Game-only nodes; existing nodes stay in the graph."
      : "Game module missing or incompatible. Download HANNES Game from GitHub and extract its ZIP into the Studio folder. Reload Studio.";
  }
  if (gameNodesToggle) {
    syncGameSettings();
    gameNodesToggle.addEventListener("change", () => updateSettings({gameEnabled:gameNodesToggle.checked}));
    document.addEventListener(GAME_NODES_CHANGED,syncGameSettings);
  }
  bindVoiceSettings();
  bindPersonalitySettings();
  const uiScale = $("app-ui-scale");
  if (uiScale) {
    uiScale.value = readUiScale();
    uiScale.addEventListener("change", () => applyUiScale(uiScale.value));
  }
  const terrainResolution = $("project-terrain-resolution");
  if (terrainResolution) {
    terrainResolution.replaceChildren(...TERRAIN_RESOLUTIONS.map(n => new Option(`${n} × ${n}`, String(n))));
    terrainResolution.value = String(readTerrainResolution());
    terrainResolution.addEventListener("change", () => {
      updateSettings({terrainResolution:Number(terrainResolution.value)});
    });
  }
  const fields = {
    snapshotLimit: $("snapshot-limit"), snapshotPolicy: $("snapshot-policy"),
    snapshotWarning: $("snapshot-warning"), snapshotImages: $("snapshot-images")
  };
  fields.snapshotLimit.replaceChildren(...Array.from({length:MAX_SNAPSHOTS},(_,i)=>new Option(String(i+1),String(i+1))));
  function policyNote() {
    $("policy-note").textContent = {
      ask:"Confirm before replacing the oldest unprotected snapshot.",
      replace:"At the limit, each new snapshot automatically replaces the oldest unprotected one.",
      stop:"At the limit, free a slot before creating another snapshot."
    }[fields.snapshotPolicy.value];
  }
  for (const [key,field] of Object.entries(fields)) field.onchange = () => {
    updateSettings({[key]:key === "snapshotImages" ? field.checked :
      key === "snapshotPolicy" ? field.value : Number(field.value)});
    policyNote();
  };
  const tabs = [...dialog.querySelectorAll('[role="tab"]')];
  const panels = [...dialog.querySelectorAll('[role="tabpanel"]')];
  function activateTab(tab) {
    for (const item of tabs) {
      const active = item === tab;
      item.setAttribute('aria-selected', String(active));
      item.tabIndex = active ? 0 : -1;
    }
    for (const panel of panels) panel.hidden = panel.id !== tab.getAttribute('aria-controls');
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
      tabs[next].focus();
      activateTab(tabs[next]);
    });
  });
  const previewSelect = $('project-settings-preview');
  const previewControl = $('terrain-material');
  if (previewSelect && previewControl) {
    previewSelect.replaceChildren(...[...previewControl.options].map(option => option.cloneNode(true)));
    previewSelect.value = previewControl.value;
    previewSelect.addEventListener('change', () => {
      previewControl.value = previewSelect.value;
      previewControl.dispatchEvent(new Event('change', { bubbles: true }));
    });
    previewControl.addEventListener('change', () => { previewSelect.value = previewControl.value; });
  }
  const helpMode = $('hannes-help-mode');
  const helpModeKey = 'hannes-node-help-mode-v1';
  function readHelpMode() {
    try { return readSetting(localStorage, helpModeKey) === 'auto' ? 'auto' : 'manual'; } catch { return 'manual'; }
  }
  if (helpMode) {
    helpMode.value = readHelpMode();
    helpMode.addEventListener('change', () => {
      try { localStorage.setItem(helpModeKey, helpMode.value); } catch {}
      document.dispatchEvent(new CustomEvent('hannes-node-help-mode-changed', { detail: { mode: helpMode.value } }));
    });
  }
  // Mascot is a device-wide UI preference, deliberately excluded from project serialization.
  const mascotToggle = $("project-settings-mascot-enabled");
  const readMascotPreference = () => mascotEnabled();
  if (mascotToggle) {
    mascotToggle.checked = readMascotPreference();
    mascotToggle.addEventListener("change", () => {
      document.dispatchEvent(new CustomEvent("hannes-mascot-set-enabled", { detail: { enabled: mascotToggle.checked } }));
      try { localStorage.setItem(mascotKey, String(mascotToggle.checked)); } catch {}
    });
    document.addEventListener("hannes-mascot-visibility-changed", event => {
      mascotToggle.checked = Boolean(event.detail?.enabled);
    });
  }
  $("project-settings-action").onclick = () => {
    syncGameSettings();
    worldEditor.reset(readSettings().gameWorld);
    heightInput.value=String(readSettings().terrainHeightPercent);
    worldStatus.textContent="";
    if (terrainResolution) terrainResolution.value = String(readTerrainResolution());
    if (mascotToggle) mascotToggle.checked = readMascotPreference();
    if (helpMode) helpMode.value = readHelpMode();
    if (previewSelect && previewControl) previewSelect.value = previewControl.value;
    const settings = readSettings();
    for (const [key,field] of Object.entries(fields)) {
      if (key === "snapshotImages") field.checked = settings[key];
      else field.value = String(settings[key]);
    }
    policyNote();
    activateTab(tabs[0]);
    $("settings-panel-project").scrollTop = 0;
    document.dispatchEvent(new Event("hannes:settings-open"));
    if (!dialog.open) {
      focusBeforeOpen = $("project-actions-menu")?.querySelector("summary") ?? $("project-settings-action");
      dialog.showModal();
    }
  };
  function closeSettings() {
    if (!dialog.open) return;
    commitWorldSettings();
    dialog.close();
  }
  $("project-settings-close").onclick = closeSettings;
  $("project-settings-cancel").onclick = closeSettings;
  // Settings contain editable controls; backdrop clicks never dismiss them.
}
