import { clientToLayout } from "../../../../shared/ui-scale.js";
import { renderMaterialPreviews } from "../studio-previews.js";
import { DEFAULT_MATERIAL_LAYERS, materialLayers } from "../layer-values.js";
import { resolvePbrLayer } from "../../../assets/pbr-studio.js";
import { resolveAsset } from "../../../assets/asset-resolver.js";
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
  const legacyLayers = materialLayers(node);
  const hasCustomLegacyLayers = legacyLayers.some((layer, i) => {
    const base = DEFAULT_MATERIAL_LAYERS[i];
    const legacyHeight = node.parameters?.[`height${i + 1}`];
    return (legacyHeight != null && Number(legacyHeight) !== base.height) ||
      (node.parameters?.[`color${i + 1}`] && node.parameters[`color${i + 1}`] !== base.color) ||
      !!node.parameters?.[`texture${i + 1}`];
  });
  const initialLayers = structuredClone(Array.isArray(node.parameters?.layers) ? node.parameters.layers : (hasCustomLegacyLayers ? legacyLayers : []));
  let draftLayers = structuredClone(initialLayers);
  const current = () => draftLayers;
  let selected = 0;
  let saveSetupEditing = false;
  let saveSetupName = 'Material Setup';
  const assets = { key: "texture", revision: 0 };
  const captureTarget = (key = assets.key) => {
    const index = selected, revision = ++assets.revision;
    return async record => {
      if (record?.kind === 'preset') {
        const presetLayers = record.layers || (record.layer ? [record.layer] : null);
        if (!Array.isArray(presetLayers) || !presetLayers.length || !overlay.isConnected || index !== selected || revision !== assets.revision) return;
        selected = 0;
        saveLayers(structuredClone(presetLayers));
        setMessage(`Applied material preset “${record.name}” · ${presetLayers.length} layers.`);
        return;
      }
      if (record?.kind === 'pbr') {
        const channels = await resolvePbrLayer(record);
        if (!overlay.isConnected || index !== selected || revision !== assets.revision) return;
        const layers = structuredClone(current());
        const target = layers[index];
        for (const field of [
          "texture",
          "normalMap",
          "roughnessMap",
          "metallicMap",
          "bumpMap",
          "aoMap",
          "textureName",
          "normalMapName",
          "roughnessMapName",
          "metallicMapName",
          "bumpMapName",
          "aoMapName",
          "textureAssetId",
          "normalMapAssetId",
          "roughnessMapAssetId",
          "metallicMapAssetId",
          "bumpMapAssetId",
          "aoMapAssetId",
          "texturePbrAssetId",
          "normalMapPbrAssetId",
          "roughnessMapPbrAssetId",
          "metallicMapPbrAssetId",
          "bumpMapPbrAssetId",
          "aoMapPbrAssetId",
          "pbrSetId",
          "pbrSetName"
        ]) delete target[field];
        Object.assign(target, channels);
        saveLayers(layers);
        setMessage(`Applied PBR Set “${record.name}” to ${target.name || "material layer"}.`);
        return;
      }
      const data = await resolveAsset(record, "data-url");
      if (!overlay.isConnected || index !== selected || revision !== assets.revision) return;
      changeAsset(key, data, record.name, record.id);
    };
  };
  const overlay = document.createElement("div");
  overlay.className = "material-studio-overlay";
  overlay.setAttribute("role", "presentation");
  const dialog = document.createElement("section");
  dialog.className = "material-studio-dialog with-assets";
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
    document.removeEventListener("keydown", onKey, true);
    overlay.remove();
    launcher?.focus?.();
  };
  const onKey = (e) => {
    if (e.key === "Escape" && !document.querySelector("dialog[open]") && $("hannes-library-modal")?.hidden) close();
  };
  document.addEventListener("keydown", onKey, true);
  overlay.addEventListener("pointerdown", (e) => {
    if (e.target === overlay) close();
  });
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
    assets.key = key;
    openMaterialAssets({ commit: record => captureTarget(key)(record), initialKind });
  };
  const openSetupSaveForm = () => {
    saveSetupName = 'Material Setup';
    saveSetupEditing = true;
    render();
  };
  const saveMaterialSetup = async name => {
    let db;
    const layers = structuredClone(current());
    try {
      db = await openAssetStore();
      const result = await db.saveMaterialPreset(name, layers);
      if (result.error) throw Error(result.error);
      saveSetupEditing = false;
      saveSetupName = 'Material Setup';
      setMessage(`Saved material setup “${result.asset.name}” · ${result.asset.layers.length} layers.`);
      render();
    } catch (error) {
      setMessage(error.message, true);
    }
    finally {
      db?.close();
    }
  };
  const change = (field, value) => {
    const layers = structuredClone(current());
    layers[selected][field] = value;
    saveLayers(layers);
  };
  const changeAsset = (key, data, name, assetId) => {
    const layers = structuredClone(current());
    setMaterialAsset(layers[selected], key, data, name, assetId);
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
    const subtitle = document.createElement("span");
    subtitle.textContent = "Draft editing · Apply updates the terrain";
    const libraryButton = document.createElement("button");
    libraryButton.type = "button";
    libraryButton.className = "material-studio-library-button";
    libraryButton.textContent = "Library";
    libraryButton.hidden = !current().length;
    libraryButton.onclick = () => current().length ? openLibraryForChannel(assets.key, '') : openMaterialAssets({ initialKind: 'preset' });
    const savePresetButton = document.createElement("button");
    savePresetButton.type = "button";
    savePresetButton.className = "material-studio-save-preset";
    savePresetButton.textContent = "Save setup";
    savePresetButton.title = "Save the complete material setup to the Library";
    savePresetButton.hidden = !current().length;
    savePresetButton.onclick = openSetupSaveForm;
    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = "material-studio-close";
    dismiss.textContent = "×";
    dismiss.setAttribute("aria-label", "Close Material Studio");
    dismiss.title = "Close";
    dismiss.onclick = close;
    header.append(title, subtitle, savePresetButton, libraryButton, dismiss);
    dialog.append(header);
    if (saveSetupEditing && current().length) {
      const saveRow = document.createElement('form');
      saveRow.className = 'material-studio-save-row';
      const label = document.createElement('label');
      label.textContent = 'Save complete setup to the Library';
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.value = saveSetupName;
      nameInput.maxLength = 64;
      nameInput.required = true;
      nameInput.setAttribute('aria-label', 'Material setup name');
      nameInput.oninput = () => {
        saveSetupName = nameInput.value;
      };
      label.append(nameInput);
      const save = document.createElement('button');
      save.type = 'submit';
      save.className = 'hannes-action-primary';
      save.textContent = 'Save';
      const cancelSave = document.createElement('button');
      cancelSave.type = 'button';
      cancelSave.textContent = 'Cancel';
      cancelSave.onclick = () => {
        saveSetupEditing = false;
        render();
      };
      saveRow.onsubmit = e => {
        e.preventDefault();
        void saveMaterialSetup(nameInput.value.trim());
      };
      saveRow.append(label, save, cancelSave);
      dialog.append(saveRow);
      nameInput.focus();
    }
    const layout = document.createElement("div");
    layout.className = "material-studio-layout";
    dialog.append(layout);
    const footer = document.createElement("footer");
    footer.className = "hannes-dialog-actions studio-dialog-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    cancel.onclick = close;
    const applyButton = document.createElement("button");
    applyButton.type = "button";
    applyButton.className = "hannes-action-primary";
    applyButton.textContent = "Apply";
    applyButton.onclick = applyChanges;
    applyButton.disabled = !current().length;
    footer.append(cancel, applyButton);
    dialog.append(footer);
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
      const load = document.createElement('button');
      load.type = 'button';
      load.textContent = 'Load Material Setting';
      load.onclick = () => openLibraryForChannel('texture', 'preset');
      const actions = document.createElement('div');
      actions.className = 'material-studio-empty-actions';
      actions.append(add, load);
      empty.append(heading, copy, actions);
      layout.append(empty);
      return;
    }
    const sidebar = document.createElement("div");
    sidebar.className = "material-studio-list";
    const sidebarHeading = document.createElement("strong");
    sidebarHeading.className = "material-studio-section-title";
    sidebarHeading.textContent = "Material Layers";
    sidebar.append(sidebarHeading);
    current().forEach((layer, i) => {
      const btn = document.createElement("button");
      btn.className = i === selected ? "active" : "";
      const chip = document.createElement("span");
      chip.className = "material-studio-chip";
      chip.style.background = layer.color;
      btn.append(chip, document.createTextNode(layer.name ?? `Layer ${i + 1}`));
      btn.onclick = () => {
        selected = i;
        render();
      };
      sidebar.append(btn);
    });
    const actions = document.createElement("div");
    actions.className = "material-studio-layer-actions";
    for (const [action, label, disabled] of [
      ["add", "Add layer", current().length >= 64],
      ["remove", "− Remove layer", current().length <= 1],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.disabled = disabled;
      button.onclick = () => editList(action);
      actions.append(button);
    }
    sidebar.append(actions);
    layout.append(sidebar);
    const panel = document.createElement("div");
    panel.className = "material-studio-fields";
    const parameterHeading = document.createElement("strong");
    parameterHeading.className = "material-studio-section-title";
    parameterHeading.textContent = "Parameters";
    panel.append(parameterHeading);
    layout.append(panel);
    const previews = document.createElement("div");
    previews.className = "material-studio-previews";
    const previewHeading = document.createElement("strong");
    previewHeading.className = "material-studio-section-title";
    previewHeading.textContent = "Preview";
    previews.append(previewHeading);
    layout.append(previews);
    const layer = current()[selected];
    renderMaterialPreviews(previews, layer);
    const field = (name, input) => {
      const label = document.createElement("label");
      label.textContent = name;
      label.append(input);
      panel.append(label);
      return input;
    };
    const subsection = (text) => {
      const heading = document.createElement("strong");
      heading.className = "material-studio-subheading";
      heading.textContent = text;
      panel.append(heading);
    };
    subsection("Layer");
    const name = document.createElement("input");
    name.value = layer.name ?? "";
    name.maxLength = 64;
    name.onchange = () => change("name", name.value);
    field("Name", name);
    const color = document.createElement("input");
    color.type = "color";
    color.value = layer.color;
    color.onchange = () => change("color", color.value);
    field("Fallback color", color);
    subsection("Assets");
    const pbrRow = document.createElement("div");
    pbrRow.className = "material-studio-asset-row material-studio-pbr-row";
    const pbrLabel = document.createElement("span");
    pbrLabel.className = "material-texture-slot";
    pbrLabel.textContent = `PBR Set · ${layer.pbrSetName || "Not assigned"}`;
    const choosePbr = document.createElement("button");
    choosePbr.type = "button";
    choosePbr.textContent = layer.pbrSetName ? "Change" : "Choose PBR Set";
    choosePbr.onclick = () => openLibraryForChannel("pbrSet", "pbr");
    pbrRow.append(pbrLabel, choosePbr);
    if (layer.pbrSetName) {
      const clear = document.createElement("button");
      clear.type = "button";
      clear.textContent = "Clear";
      clear.title = "Remove the PBR Set from this layer";
      clear.onclick = () => {
        const layers = structuredClone(current());
        for (const key of [
          "texture",
          "normalMap",
          "roughnessMap",
          "metallicMap",
          "bumpMap",
          "aoMap",
          "textureName",
          "normalMapName",
          "roughnessMapName",
          "metallicMapName",
          "bumpMapName",
          "aoMapName",
          "textureAssetId",
          "normalMapAssetId",
          "roughnessMapAssetId",
          "metallicMapAssetId",
          "bumpMapAssetId",
          "aoMapAssetId",
          "texturePbrAssetId",
          "normalMapPbrAssetId",
          "roughnessMapPbrAssetId",
          "metallicMapPbrAssetId",
          "bumpMapPbrAssetId",
          "aoMapPbrAssetId",
          "pbrSetId",
          "pbrSetName"
        ]) delete layers[selected][key];
        saveLayers(layers);
      };
      pbrRow.append(clear);
    }
    panel.append(pbrRow);
    const assetHint = document.createElement("p");
    assetHint.className = "hint";
    assetHint.textContent = "A PBR Set fills its available channels. Replace individual channels below if needed.";
    panel.append(assetHint);
    for (const [key, label] of [
      ["texture", "Albedo / base color"],
      ["normalMap", "Normal"],
      ["roughnessMap", "Roughness"],
      ["metallicMap", "Metallic"],
      ["bumpMap", "Height / bump"],
      ["aoMap", "Ambient occlusion"],
    ]) {
      const row = document.createElement("div");
      row.className = "material-studio-asset-row";
      const slot = document.createElement("span");
      slot.className = "material-texture-slot";
      slot.textContent = `${label} · ${layer[key] ? materialAssetLabel(layer, key) : "Not assigned"}`;
      const choose = document.createElement("button");
      choose.type = "button";
      choose.textContent = "Choose";
      choose.onclick = () => openLibraryForChannel(key, "texture");
      const accepts = e => Array.from(e.dataTransfer?.types || []).includes("application/x-hannes-asset");
      slot.ondragover = e => {
        if (accepts(e)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }
      };
      slot.ondrop = async e => {
        if (!accepts(e)) return;
        e.preventDefault();
        assets.key = key;
        const id = e.dataTransfer.getData("application/x-hannes-asset");
        const commit = captureTarget(key);
        let db;
        try {
          db = await openAssetStore();
          await commit(await db.get(id));
        } catch (error) {
          setMessage(error.message, true);
        } finally {
          db?.close();
        }
      };
      row.append(slot, choose);
      if (layer[key]) {
        const clear = document.createElement("button");
        clear.type = "button";
        clear.textContent = "×";
        clear.title = `Remove ${label}`;
        clear.setAttribute("aria-label", `Remove ${label}`);
        clear.onclick = () => changeAsset(key, null);
        row.append(clear);
      }
      panel.append(row);
    }
    const generators = visibleGraph().nodes.filter((n) => n.type === "normal-map-generator");
    if (generators.length) {
      const chooser = document.createElement("select");
      for (const generator of generators) {
        const option = document.createElement("option");
        option.value = generator.id;
        option.textContent = `Normal Map Generator · ${generator.id}`;
        chooser.append(option);
      }
      field("Generated normal source", chooser);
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
      panel.append(apply);
    }
    subsection("Surface");
    for (const [key, label, min, max, step, initial] of [
      ["textureScale", "Texture scale (repeats)", 0.05, 128, 0.25, 1],
      ["textureVariation", "Texture Variation (%)", 0, 100, 1, 0],
      ["textureRotation", "Texture rotation (degrees)", -360, 360, 1, 0],
      ["roughness", "Surface roughness (matte ↔ glossy)", 0.04, 1, 0.01, 1],
      ["normalStrength", "Normal map strength", 0, 2, 0.05, 1],
    ]) {
      const line = document.createElement("div");
      line.className = "material-studio-number";
      const caption = document.createElement("label");
      caption.textContent = label;
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = String(min);
      slider.max = String(key === "textureScale" ? 32 : max);
      slider.step = String(step);
      slider.value = String(layer[key] ?? initial);
      const number = document.createElement("input");
      number.type = "number";
      number.min = String(min);
      number.max = String(max);
      number.step = "any";
      number.value = String(layer[key] ?? initial);
      slider.onchange = () => {
        number.value = slider.value;
        change(key, Number(slider.value));
      };
      number.onchange = () => {
        const value = Number(number.value);
        if (Number.isFinite(value) && value >= min && value <= max) change(key, value);
        else number.value = String(layer[key] ?? initial);
      };
      const reset = document.createElement("button");
      reset.textContent = "↺";
      reset.title = "Reset to default";
      reset.onclick = () => change(key, initial);
      line.append(caption, slider, number, reset);
      panel.append(line);
    }
    const note = document.createElement("p");
    note.className = "hint";
    note.textContent =
      "Use the previews to review this draft. Apply saves it to the terrain. Roughness is blended across the terrain using material weights; normal maps affect terrain lighting at mesh-vertex resolution.";
    panel.append(note);
  }
  render();
  dialog.querySelector(".material-studio-close")?.focus();
}
