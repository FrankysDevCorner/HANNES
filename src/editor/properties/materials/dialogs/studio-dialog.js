import { registerWindow, draftDismiss } from '../../../shared/dialogs/window-stack.js';
import { restoreChoiceListScroll } from '../../../shared/dialogs/choice-list-scroll.js';
import { confirmAssetOverwrite } from '../../../assets/dialogs/confirm-asset-overwrite.js';
import { createNamedSaveForm } from "../../../shared/dialogs/named-save-form.js";
import { clientToLayout } from "../../../../shared/ui-scale.js";
import { renderMaterialPreviews } from "../studio-previews.js";
import { DEFAULT_MATERIAL_LAYERS, materialLayers } from "../layer-values.js";
import { resolvePbrLayer } from "../../../assets/pbr-studio.js";
import { biomeImageKeys, replaceBiomeSurface } from "../../../../engine/materials/biome-surface.js";
import { resolveAsset } from "../../../assets/asset-resolver.js";
import { renderAssets } from "../../../assets/asset-ui.js";
import { openAssetStore } from "../../../assets/asset-store.js";
import { $ } from "../../../app/state.js";
import { evaluate } from "../../../evaluation/evaluate.js";
import { evaluateNormalGenerator, normalMapCanvas } from "../../../shared/normal-map-preview.js";
import { setMessage } from "../../../graph/model.js";
import { visibleGraph } from "../../../groups/group-navigation.js";
import { captureHistory, commitHistory } from "../../../project/history-controller.js";
import { setMaterialAsset, materialAssetLabel } from "../material-asset-name.js";
import { editMaterialLayerList } from "../material-layer-edit.js";
import { refreshInspector } from "../../inspector-refresh.js";
import { openMaterialAssets } from "../../../library/dialogs/library-dialog.js";

export function openMaterialStudio(node) {
  const launcher = document.activeElement;
  const initialLayers = structuredClone(materialLayers(node));
  let draftLayers = structuredClone(initialLayers.length ? initialLayers : DEFAULT_MATERIAL_LAYERS);
  const current = () => draftLayers;
  const baseline = JSON.stringify(draftLayers);
  const dirty = () => JSON.stringify(draftLayers) !== baseline;
  let selected = 0;
  let inspectorTab = "surface", previewMode = "sphere";
  let assetPanel = null, assetPanelMode = null;
  const channelSpecs = [
    ["surface", "Texture / PBR Set"], ["texture", "Albedo only"], ["normalMap", "Normal"],
    ["roughnessMap", "Roughness"], ["metallicMap", "Metallic"],
    ["bumpMap", "Height / bump"], ["aoMap", "Ambient occlusion"]
  ];
  const assets = { key: "surface", revision: 0 };
  const captureTarget = (key = assets.key) => {
    const index = selected, revision = ++assets.revision;
    return async (record, stillCurrent = () => true) => {
      if (!stillCurrent()) return;
      if (record?.kind === 'preset') {
        const presetLayers = record.layers || (record.layer ? [record.layer] : null);
        if (!Array.isArray(presetLayers) || !presetLayers.length || !overlay.isConnected || index !== selected || revision !== assets.revision || !stillCurrent()) return;
        selected = 0;
        setupForm.setValues({ name: record.name });
        setupForm.setStatus(`Loaded “${record.name}”.`);
        saveLayers(structuredClone(presetLayers));
        setMessage(`Applied material preset “${record.name}” · ${presetLayers.length} layers.`);
        return;
      }
      if (!current()[index]) throw Error("Load a material preset or add a layer first.");
      if (record?.kind === 'pbr') {
        if (key !== "surface") throw Error("Choose an individual texture for this map.");
        const channels = await resolvePbrLayer(record);
        if (!overlay.isConnected || index !== selected || revision !== assets.revision || !stillCurrent()) return;
        const layers = structuredClone(current());
        const target = layers[index];
        replaceBiomeSurface(target, channels);
        saveLayers(layers);
        setMessage(`Applied PBR Set “${record.name}” to ${target.name || "material layer"}.`);
        return;
      }
      if (record?.kind !== "texture") throw Error("Choose a texture.");
      const data = await resolveAsset(record, "data-url");
      if (!overlay.isConnected || index !== selected || revision !== assets.revision || !stillCurrent()) return;
      changeAsset(key, data, record.name, record.id);
    };
  };
  const overlay = document.createElement("div");
  overlay.className = "material-studio-overlay";
  overlay.setAttribute("role", "presentation");
  const dialog = document.createElement("section");
  dialog.className = "material-studio-dialog with-assets layer-studio-dialog";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", "Material Studio");
  const sizeKey = "hannes.materialStudio.size";
  try {
    const size = JSON.parse(localStorage.getItem(sizeKey));
    if (Number.isFinite(size?.width) && Number.isFinite(size?.height)) {
      dialog.style.width = `${size.width}px`;
      dialog.style.height = `${size.height}px`;
    }
  } catch { }
  overlay.append(dialog);
  document.body.append(overlay);
  const close = () => {
    try {
      localStorage.setItem(sizeKey, JSON.stringify({ width: dialog.offsetWidth, height: dialog.offsetHeight }));
    } catch { }
    releaseWindow();
    overlay.remove();
    launcher?.focus?.();
  };
  const dismissWindow = draftDismiss(dirty, close);
  const releaseWindow = registerWindow(overlay, dismissWindow, {launcher, dirty});
  const saveLayers = (layers) => {
    draftLayers = layers;
    render();
  };
  const applyChanges = () => {
    if (draftLayers.length && JSON.stringify(draftLayers) !== JSON.stringify(initialLayers)) {
      const before = captureHistory();
      node.parameters.layers = structuredClone(draftLayers);
      commitHistory(before);
      evaluate();
      refreshInspector(node.id, $("node-properties"));
    }
    close();
  };
  const openLibraryForChannel = (key = assets.key, initialKind = '') => {
    openMaterialAssets({ commit: captureTarget(key), initialKind, onlyKind: initialKind === "preset" ? "preset" : "" });
  };
  const setupForm = createNamedSaveForm({ name: 'Material Setup', label: 'Setup name', accessibleLabel: 'Material setup name',
    allowOverwrite:true,
    onLoad: () => openLibraryForChannel('surface', 'preset'),
    onSave: async ({name}) => {
      const layers = structuredClone(current());
      let db;
      try {
        db = await openAssetStore();
        const decision = await confirmAssetOverwrite(db, 'preset', name);
        if (decision.cancelled) return 'Overwrite cancelled.';
        const result = await db.saveMaterialPreset(name, layers, decision.previous);
        if (result.error) throw Error(result.error);
        setMessage(`Saved material setup “${result.asset.name}” · ${result.asset.layers.length} layers.`);
        return `${decision.previous ? "Overwritten" : "Saved"} “${result.asset.name}”.`;
      } finally { db?.close(); }
    }
  });
  setupForm.form.classList.add('layer-setup-actions');
  const changeAsset = (key, data, name, assetId) => {
    const layers = structuredClone(current());
    if (key === "surface") {
      replaceBiomeSurface(layers[selected]);
      if (data) setMaterialAsset(layers[selected], "texture", data, name, assetId);
    } else setMaterialAsset(layers[selected], key, data, name, assetId);
    saveLayers(layers);
  };
  const editList = (action) => {
    const old = current();
    const next = editMaterialLayerList(old, selected, action);
    if (next.layers === old) return;
    selected = next.selected;
    saveLayers(next.layers);
  };
  function render() {
    assets.revision++;
    const listScroll = dialog.querySelector(".biome-choice-list")?.scrollTop ?? 0;
    const oldScroll = dialog.querySelector(".layer-studio-inspector > .biome-inspector-settings:not([hidden])")?.scrollTop ?? 0;
    const libraryScroll = assetPanel?.querySelector(".asset-grid")?.scrollTop ?? 0;
    dialog.replaceChildren();
    const grip = document.createElement("div");
    grip.className = "material-studio-resize-grip";
    grip.title = "Drag to resize";
    grip.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      event.preventDefault();
      const x = event.clientX, y = event.clientY;
      const width = dialog.offsetWidth, height = dialog.offsetHeight;
      grip.setPointerCapture(event.pointerId);
      const move = e => {
        dialog.style.width = `${Math.max(940, width + 2 * clientToLayout(e.clientX - x))}px`;
        dialog.style.height = `${Math.max(520, height + 2 * clientToLayout(e.clientY - y))}px`;
      };
      const finish = () => {
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("lostpointercapture", finish);
        dialog.style.width = `${dialog.offsetWidth}px`;
        dialog.style.height = `${dialog.offsetHeight}px`;
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("lostpointercapture", finish);
    });
    dialog.append(grip);
    const header = document.createElement("header");
    header.className = "material-studio-header";
    const title = document.createElement("strong");
    title.textContent = "Material Studio";
    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = "material-studio-close";
    dismiss.textContent = "×";
    dismiss.setAttribute("aria-label", "Close Material Studio");
    dismiss.title = "Close";
    dismiss.onclick = dismissWindow;
    header.append(title, dismiss);
    dialog.append(header);
    const layout = document.createElement("div");
    layout.className = "material-studio-layout";
    dialog.append(layout);
    const footer = document.createElement("footer");
    footer.className = "hannes-dialog-actions studio-dialog-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    cancel.onclick = dismissWindow;
    const applyButton = document.createElement("button");
    applyButton.type = "button";
    applyButton.className = "hannes-action-primary";
    applyButton.textContent = "Apply";
    applyButton.onclick = applyChanges;
    applyButton.disabled = !current().length;
    footer.append(cancel, applyButton);
    dialog.append(footer);
    setupForm.setAvailable(current().length > 0);
    if (!current().length) {
      layout.classList.add('is-empty');
      const empty = document.createElement('div');
      empty.className = 'material-studio-empty';
      const heading = document.createElement('strong');
      heading.textContent = 'No material setup loaded';
      const copy = document.createElement('p');
      copy.textContent = 'Add a layer to build a setup, or load one from the Library. The terrain stays unchanged until you Apply.';
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'hannes-action-primary';
      add.textContent = 'Add first layer';
      add.onclick = () => editList('add');
      const actions = document.createElement('div');
      actions.className = 'material-studio-empty-actions';
      actions.append(add);
      empty.append(heading, copy, setupForm.form, actions);
      layout.append(empty);
      return;
    }
    const sidebar = document.createElement("div");
    sidebar.className = "material-studio-list layer-studio-layers";
    const sidebarHeading = document.createElement("strong");
    sidebarHeading.className = "material-studio-section-title";
    sidebarHeading.textContent = "Material Layers";
    sidebar.append(setupForm.form);
    sidebar.append(sidebarHeading);
    const list = document.createElement("div");
    list.className = "biome-choice-list";
    current().forEach((layer, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = i === selected ? "biome-choice active" : "biome-choice";
      btn.setAttribute("aria-pressed", String(i === selected));
      const chip = document.createElement("span");
      chip.className = "material-studio-chip";
      chip.style.background = layer.color;
      const copy = document.createElement("span");
      const layerName = document.createElement("strong");
      layerName.textContent = layer.name ?? `Layer ${i + 1}`;
      const kind = document.createElement("small");
      kind.textContent = layer.pbrSetName ? "PBR Set" : layer.texture ? "Texture" : "Color";
      copy.append(layerName, kind);
      btn.append(chip, copy);
      btn.onclick = () => {
        selected = i;
        render();
      };
      list.append(btn);
    });
    sidebar.append(list);
    const actions = document.createElement("div");
    actions.className = "biome-list-actions";
    for (const [action, label, disabled] of [
      ["add", "Add", current().length >= 64],
      ["remove", "Remove", current().length <= 1],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-label", `${label} layer`);
      button.disabled = disabled;
      button.onclick = () => editList(action);
      actions.append(button);
    }
    sidebar.append(actions);
    layout.append(sidebar);
    const layer = current()[selected];
    const panel = document.createElement("div");
    panel.className = "material-studio-fields layer-studio-inspector";
    const parameterHeading = document.createElement("strong");
    parameterHeading.textContent = "Layer settings";
    const head = document.createElement("div");
    head.className = "biome-inspector-heading";
    head.append(parameterHeading);
    const field = (parent, name, input) => {
      const label = document.createElement("label");
      label.className = "biome-field";
      const caption = document.createElement("span");
      caption.textContent = name;
      label.append(caption, input);
      parent.append(label);
      return input;
    };
    const name = document.createElement("input");
    name.value = layer.name ?? "";
    name.maxLength = 64;
    name.onchange = () => {
      if (!name.value.trim()) { name.value = layer.name ?? ""; return; }
      // Rename in place: do not discard the focused inspector or restart previews.
      draftLayers[selected].name = name.value;
      list.children[selected].querySelector("strong").textContent = name.value;
    };
    field(head, "Name", name);
    const tabs = document.createElement("div");
    tabs.className = "biome-inspector-tabs";
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Layer settings");
    for (const [key,label] of [["surface","Surface"],["assets","Assets"]]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.classList.toggle("active", inspectorTab === key);
      btn.setAttribute("aria-pressed", String(inspectorTab === key));
      btn.onclick = () => {
        if (inspectorTab === key) return;
        inspectorTab = key;
        render();
        dialog.querySelector(`.biome-inspector-tabs button[aria-pressed="true"]`)?.focus();
        dialog.querySelector(".layer-studio-inspector > .biome-inspector-settings:not([hidden])").scrollTop = 0;
      };
      tabs.append(btn);
    }
    head.append(tabs);
    panel.append(head);
    const previews = document.createElement("div");
    previews.className = "material-studio-previews layer-studio-preview";
    const previewHeader = document.createElement("div");
    previewHeader.className = "biome-preview-header";
    const previewHeading = document.createElement("strong");
    previewHeading.className = "material-studio-section-title";
    previewHeading.textContent = "Preview";
    const previewToggle = document.createElement("div");
    previewToggle.className = "biome-preview-toggle";
    previewToggle.setAttribute("role", "group");
    previewToggle.setAttribute("aria-label", "Material preview");
    const previewBody = document.createElement("div");
    previewBody.className = "layer-preview-body";
    previews.append(previewHeader,previewBody);
    previewHeader.append(previewHeading,previewToggle);
    layout.append(previews,panel);
    const updatePreviewMode = () => {
      [...previewBody.querySelectorAll("canvas")].forEach((canvas,i) => canvas.hidden = (i === 0 ? "texture" : "sphere") !== previewMode);
      previewBody.querySelector(".hint").hidden = previewMode !== "sphere";
      for (const button of previewToggle.children) {
        const active = button.dataset.mode === previewMode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
      }
    };
    for (const [mode,label] of [["sphere","Sphere"],["texture","Texture"]]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.dataset.mode = mode;
      btn.onclick = () => { previewMode = mode; updatePreviewMode(); };
      previewToggle.append(btn);
    }
    const updateSurfacePreview = () => {
      previewBody.replaceChildren();
      renderMaterialPreviews(previewBody, layer);
      updatePreviewMode();
    };
    updateSurfacePreview();
    const updateField = (field,value) => {
      layer[field] = value;
      if(field === "color") list.children[selected].querySelector(".material-studio-chip").style.background = value;
      updateSurfacePreview();
    };
    const surface = document.createElement("div");
    surface.className = "biome-inspector-settings";
    surface.hidden = inspectorTab !== "surface";
    panel.append(surface);
    const color = document.createElement("input");
    color.type = "color";
    color.value = layer.color;
    color.onchange = () => updateField("color", color.value);
    field(surface, "Fallback color", color);
    const mapSettings = document.createElement("div");
    mapSettings.className = "biome-inspector-settings layer-map-settings";
    mapSettings.hidden = inspectorTab !== "assets";
    panel.append(mapSettings);
    const channel = document.createElement("select");
    for (const [key,label] of channelSpecs) {
      const option = new Option(label + ((key === "surface" ? biomeImageKeys.some(map => !!layer[map]) : !!layer[key]) ? " ✓" : ""),key);
      channel.append(option);
    }
    channel.value = assets.key;
    channel.onchange = () => {
      assets.key = channel.value;
      render();
      dialog.querySelector(".layer-map-settings select")?.focus();
    };
    field(mapSettings, "Assign to", channel);
    const key = assets.key;
    const label = channelSpecs.find(spec => spec[0] === key)[1];
    const row = document.createElement("div");
    row.className = "biome-material-sample layer-material-sample";
    const slot = document.createElement("button");
    slot.type = "button";
    slot.className = "material-texture-slot";
    const isSurface = key === "surface";
    const isPbr = isSurface && Boolean(layer.pbrSetId || layer.pbrSetName);
    const mapKey = isSurface ? "texture" : key;
    const assigned = isSurface ? biomeImageKeys.some(map => !!layer[map]) : Boolean(layer[key]);
    const swatch = document.createElement("span");
    swatch.className = "biome-material-swatch";
    swatch.setAttribute("aria-label", "Assigned material sample");
    swatch.setAttribute("role", "img");
    swatch.style.backgroundColor = isSurface ? layer.color : "transparent";
    if (layer[mapKey]) swatch.style.backgroundImage = `url("${layer[mapKey]}")`;
    const assignment = isPbr ? layer.pbrSetName || "PBR Set" : materialAssetLabel(layer,mapKey);
    const slotLabel = isSurface ? (isPbr ? "PBR Set" : "Texture") : label;
    slot.textContent = `${slotLabel} · ${assignment || (assigned ? "Individual maps" : "Not assigned")}`;

    slot.title = "Choose from the Library below or drop a texture here";
    slot.onclick = () => assetPanel?.querySelector('input[type="search"]')?.focus();
    const accepts = e => Array.from(e.dataTransfer?.types || []).includes("application/x-hannes-asset");
    slot.ondragover = e => {
      if (accepts(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }
    };
    slot.ondrop = async e => {
      if (!accepts(e)) return;
      e.preventDefault();
      const commit = captureTarget(key);
      const id = e.dataTransfer.getData("application/x-hannes-asset");
      let db;
      try {
        db = await openAssetStore();
        const record = await db.get(id);
        if (key !== "surface" && record?.kind !== "texture") throw Error("Choose an individual texture for this map.");
        await commit(record);
      } catch (error) { setMessage(error.message,true); }
      finally { db?.close(); }
    };
    row.append(swatch, slot);
    if (assigned) {
      const clear = document.createElement("button");
      clear.type = "button";
      clear.textContent = "×";
      clear.title = isSurface ? (isPbr ? "Remove PBR Set" : "Remove surface assignment") : `Remove ${label}`;
      clear.setAttribute("aria-label",clear.title);
      clear.onclick = () => changeAsset(key,null);
      row.append(clear);
    }
    mapSettings.append(row);
    if (isSurface) {
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = isPbr ? `${biomeImageKeys.filter(map=>layer[map]).length} maps assigned. Select a map above to override it individually.` : "Choose a texture or PBR Set below. A new surface replaces the previous assignment.";
      mapSettings.append(hint);
    }
    const generators = visibleGraph().nodes.filter((n) => n.type === "normal-map-generator");
    if (generators.length && key === "normalMap") {
      const chooser = document.createElement("select");
      for (const generator of generators) {
        const option = document.createElement("option");
        option.value = generator.id;
        option.textContent = `Normal Map Generator · ${generator.id}`;
        chooser.append(option);
      }
      field(mapSettings,"Generated normal source", chooser);
      const apply = document.createElement("button");
      apply.type = "button";
      apply.textContent = "Apply generated normal map";
      apply.onclick = () => {
        try {
          const normal = evaluateNormalGenerator(chooser.value);
          const canvas = normalMapCanvas(normal);
          changeAsset("normalMap", canvas.toDataURL("image/png"), `Generated normal map · ${chooser.value}`);
          setMessage(`Applied generated normal map to ${layer.name ?? "material"}`);
        } catch (error) {
          setMessage(`Normal map import failed: ${error.message}`, true);
        }
      };
      mapSettings.append(apply);
    }
    const browserMode = assets.key === "surface" ? "surface" : "map";
    const selectedAssetId = () => {
      const target = current()[selected];
      return assets.key === "surface"
        ? target?.pbrSetId || target?.texturePbrAssetId || target?.textureAssetId
        : target?.[`${assets.key}AssetId`] || target?.[`${assets.key}PbrAssetId`];
    };
    if (inspectorTab === "assets" && (!assetPanel || assetPanelMode !== browserMode)) {
      assetPanel = document.createElement("aside");
      assetPanel.className = "studio-asset-browser material-permanent-assets";
      assetPanelMode = browserMode;
      const title = document.createElement("strong");
      title.className = "material-studio-section-title";
      title.textContent = "Material Library";
      assetPanel.append(title);
      mapSettings.append(assetPanel);
      void renderAssets(assetPanel,"",{
        compact:true,selectionOnly:true,includePbr:browserMode === "surface",
        captureSelection:()=>captureTarget(), selectedId:selectedAssetId
      });
    } else if (assetPanel) {
      mapSettings.append(assetPanel);
      for (const card of assetPanel.querySelectorAll("[data-asset-id]")) {
        card.classList.toggle("assigned",card.dataset.assetId === selectedAssetId());
      }
      const grid=assetPanel.querySelector(".asset-grid");
      if(grid)grid.scrollTop=libraryScroll;
    }

    for (const [key, label, min, max, step, initial] of [
      ["textureScale", "Texture scale", 0.05, 128, 0.05, 1],
      ["textureVariation", "Variation (%)", 0, 100, 1, 0],
      ["macroVariation", "Macro variation (%)", 0, 100, 1, 0],
      ["textureRotation", "Rotation (°)", -360, 360, 1, 0],
      ["roughness", "Roughness", 0.04, 1, 0.01, 1],
      ["normalStrength", "Normal strength", 0, 2, 0.05, 1],
    ]) {
      const line = document.createElement("div");
      line.className = "material-studio-number";
      const caption = document.createElement("label");
      caption.textContent = label;
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = String(min);
      slider.max = String(max);
      slider.step = String(step);
      slider.value = String(layer[key] ?? initial);
      const number = document.createElement("input");
      number.type = "number";
      number.min = String(min);
      number.max = String(max);
      number.step = "any";
      number.value = String(layer[key] ?? initial);
      slider.setAttribute("aria-label",label);
      number.setAttribute("aria-label",`${label} value`);
      slider.title = number.title = `${label}: ${min}–${max}`;
      slider.oninput = () => { number.value = slider.value; };
      slider.onchange = () => {
        number.value = slider.value;
        updateField(key, Number(slider.value));
      };
      number.onchange = () => {
        const value = Number(number.value);
        if (number.value.trim() && Number.isFinite(value) && value >= min && value <= max) { slider.value = String(value); updateField(key, value); }
        else number.value = String(layer[key] ?? initial);
      };
      const reset = document.createElement("button");
      reset.textContent = "↺";
      reset.title = `Reset ${label} to ${initial}`;
      reset.setAttribute("aria-label", reset.title);
      reset.type = "button";
      reset.onclick = () => { slider.value = number.value = String(initial); updateField(key, initial); };
      line.append(caption, slider, number, reset);
      surface.append(line);
    }
    const note = document.createElement("p");
    note.className = "hint";
    note.textContent = "Changes remain a draft until Apply. Preview lighting is approximate.";
    surface.append(note);
    restoreChoiceListScroll(list, listScroll);
    (inspectorTab === "assets" ? mapSettings : surface).scrollTop = oldScroll;
  }
  render();
  dialog.querySelector(".material-studio-close")?.focus();
}
