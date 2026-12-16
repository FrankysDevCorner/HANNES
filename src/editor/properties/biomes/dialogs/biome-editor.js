import { libraryDialog } from '../../../shared/dialogs/form-dialog.js';
import { addWindowClose } from '../../../shared/dialogs/window-close.js';
import { renderAssets } from "../../../assets/asset-ui.js";
import { openAssetStore } from "../../../assets/asset-store.js";
import { resolveAsset } from "../../../assets/asset-resolver.js";
import { setMaterialAsset } from "../../materials/material-asset-name.js";
import { appendBiomeNumericField } from '../biome-numeric-field.js';
/** Biome Studio: the Material Studio layout, with instance-local biome editing. */
import { evaluateGraph } from "../../../../engine/core/graph.js";
import { expandGroups } from "../../../../engine/groups/groups.js";
import { editorState } from "../../../app/state.js";
import { captureHistory, commitHistory } from "../../../project/history-controller.js";
import { evaluate } from "../../../evaluation/evaluate.js";
import { render } from "../../../graph/node-view.js";
import { showProperties } from "../../../graph/selection.js";
import { visibleGraph } from "../../../groups/group-navigation.js";
import { execute as calculateBiomes, biomeConfig, MAX_BIOMES } from "../../../../engine/nodes/masks/biome-designer/implementation.js";

export function openBiomeEditor(node) {
  let biomes = biomeConfig(node.parameters).map((b, i) => ({ ...b, textureAssetId: node.parameters.biomes?.[i]?.textureAssetId, texturePbrAssetId: node.parameters.biomes?.[i]?.texturePbrAssetId, textureName: node.parameters.biomes?.[i]?.textureName }));
  let selected = 0, baseOpen = false;
  const connectedPorts = new Set(visibleGraph().connections.filter(c => c.to.node === node.id).map(c => c.to.input));
  const maskConnected = i => connectedPorts.has(`mask${i + 1}`);
  const distributionLabel = (b, i) => ({ height: "By height", slope: "By slope", everywhere: "Everywhere", mask: maskConnected(i) ? "Mask connected" : "No mask connected" })[b.distribution.mode];
  const assets = { key: "texture", revision: 0 };
  const assetPanel = document.createElement("aside");
  assetPanel.className = "studio-asset-browser material-permanent-assets";
  const assetHeading = document.createElement("strong"), assetStatus = document.createElement("p");
  assetStatus.setAttribute("role", "status");
  assetPanel.append(assetHeading, assetStatus);
  const selectedId = () => assets.key === "base" ? backgroundTextureAssetId : biomes[selected]?.textureAssetId;
  function captureTarget(key = assets.key) {
    const biome = biomes[selected], revision = ++assets.revision;
    return async record => {
      if (record?.kind !== 'texture') throw Error('Biome Studio supports individual color textures only.');
      const data = await resolveAsset(record, "data-url");
      if (!overlay.isConnected || revision !== assets.revision || biome !== biomes[selected]) return;
      if (key === "base") {
        backgroundTexture = data;
        backgroundTextureAssetId = record.id;
        backgroundTexturePbrAssetId = undefined;
      }
      else setMaterialAsset(biome, "texture", data, record.name, record.id);
      previewMode = "surface";
      draw();
    };
  }
  function slot(key, label, assigned) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "material-texture-slot" + (assets.key === key ? " active" : "");
    button.setAttribute("aria-pressed", String(assets.key === key));
    button.textContent = `${label} · ${assigned || "Not assigned"}`;
    button.onclick = () => {
      assets.key = key;
      if (key === "base") baseOpen = true;
      draw();
    };
    const accepts = e => Array.from(e.dataTransfer?.types || []).includes("application/x-hannes-asset");
    button.ondragover = e => {
      if (accepts(e)) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }
    };
    button.ondrop = async e => {
      if (!accepts(e)) return;
      e.preventDefault();
      assets.key = key;
      const commit = captureTarget(key);
      const id = e.dataTransfer.getData("application/x-hannes-asset");
      let db;
      try {
        db = await openAssetStore();
        await commit(await db.get(id));
      } catch (error) {
        assetStatus.textContent = error.message;
      } finally {
        db?.close();
      }
    };
    return button;
  }
  let backgroundTexturePbrAssetId = node.parameters.backgroundTexturePbrAssetId;
  let backgroundTextureAssetId = node.parameters.backgroundTextureAssetId;
  let softness = Number(node.parameters.softness ?? .12);
  let backgroundColor = node.parameters.backgroundColor ?? "#53614b";
  let backgroundTexture = node.parameters.backgroundTexture ?? null;
  let backgroundTextureScale = Number(node.parameters.backgroundTextureScale ?? 1);
  // Resolve actual connected terrain fields once. Edits recompute only a small preview.
  let previewInputs = null;
  let previewProblem = null;
  try {
    const graph = expandGroups(visibleGraph(), editorState.groups);
    if (!graph.connections.some(c => c.to.node === node.id && c.to.input === "heightmap")) {
      previewProblem = "Connect a heightmap to the Biome Designer’s Height input.";
    } else {
      const outputId = "__biome_studio_preview__";
      const isolated = {
        ...graph, nodes: [...graph.nodes, { id: outputId, type: "terrain-output-simple", parameters: {} }],
        connections: [...graph.connections, { from: { node: node.id, output: "terrain" }, to: { node: outputId, input: "heightmap" } }]
      };
      const result = evaluateGraph(isolated, { outputNodeId: outputId });
      const fields = {};
      for (const connection of graph.connections.filter(c => c.to.node === node.id)) {
        fields[connection.to.input] = result.nodeOutputs.get(connection.from.node)?.get(connection.from.output);
      }
      if (fields.heightmap) previewInputs = fields;
      else previewProblem = "Connect a heightmap to the Biome Designer’s Height input.";
    }
  } catch (error) {
    previewProblem = `Preview unavailable: ${error.message}`;
  }
  const textureCache = new Map();
  function textureImage(uri) {
    if (!uri) return null;
    if (!textureCache.has(uri)) {
      const img = new Image();
      textureCache.set(uri, img);
      img.onload = () => {
        if (overlay.isConnected) updatePreview();
      };
      img.src = uri;
    }
    const image = textureCache.get(uri);
    return image.complete && image.naturalWidth ? image : null;
  }
  let previewCanvas = null, previewCaption = null, previewMode = "surface";
  let swatch = null;
  function sampleField(field, size = 128, includeMaterials = false) {
    if (!field) return undefined;
    const sample = values => {
      const data = new Float32Array(size * size);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const sx = Math.min(field.width - 1, Math.floor((x + .5) * field.width / size));
        const sy = Math.min(field.height - 1, Math.floor((y + .5) * field.height / size));
        data[y * size + x] = values[sy * field.width + sx];
      }
      return data;
    };
    const sampled = { width: size, height: size, data: sample(field.data) };
    // Preserve incoming materials on uncovered terrain in the live preview.
    if (includeMaterials && Array.isArray(field.metadata?.materialLayers) && field.metadata.materialLayers.length) {
      sampled.metadata = { materialLayers: field.metadata.materialLayers };
      if (Array.isArray(field.metadata.materialWeightMaps))
        sampled.metadata.materialWeightMaps = field.metadata.materialWeightMaps.map(sample);
    }
    return sampled;
  }
  function updatePreview() {
    if (swatch) {
      const b = biomes[selected];
      swatch.style.backgroundColor = b.color;
      swatch.style.backgroundImage = b.texture ? `url("${b.texture}")` : "none";
    }
    if (!previewCanvas) return;
    const source = previewInputs;
    if (!source) return;
    const size = 128, inputs = Object.fromEntries(Object.entries(source).filter(([k, v]) => v?.data && v.width && v.height).map(([k, v]) => [k, sampleField(v, size, k === "heightmap")]));
    let result;
    try {
      result = calculateBiomes(inputs, { biomes, softness, backgroundColor, backgroundTexture, backgroundTextureScale });
    }
    catch (error) {
      previewCaption.textContent = `Preview: ${error.message}`;
      return;
    }
    const context = previewCanvas.getContext("2d");
    if (!context) return;
    const pixels = context.createImageData(size, size);
    const layers = result.terrain.metadata.materialLayers;
    const maps = result.terrain.metadata.materialWeightMaps;
    const colors = layers.map(layer => {
      const hex = layer.color ?? "#53614b";
      return [1, 3, 5].map(pos => parseInt(hex.slice(pos, pos + 2), 16));
    });
    const textures = layers.map(layer => {
      const image = textureImage(layer.texture);
      if (!image) return null;
      let c = document.createElement("canvas");
      c.width = Math.min(512, image.naturalWidth);
      c.height = Math.min(512, image.naturalHeight);
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0, c.width, c.height);
      return { pixels: ctx.getImageData(0, 0, c.width, c.height).data, width: c.width, height: c.height, scale: layer.textureScale ?? 1 };
    });
    for (let i = 0; i < size * size; i++) {
      const x = i % size, y = Math.floor(i / size), out = i * 4;
      if (previewMode === "regions") {
        let winner = 0, highest = 0;
        for (let k = 0; k < maps.length; k++)if (maps[k][i] > highest) {
          highest = maps[k][i];
          winner = k;
        }
        const color = colors[winner];
        for (let channel = 0; channel < 3; channel++)pixels.data[out + channel] = color[channel];
      } else {
        for (let channel = 0; channel < 3; channel++) {
          let sum = 0, total = 0;
          for (let k = 0; k < maps.length; k++) {
            const w = maps[k][i];
            if (w <= 0) continue;
            let value = colors[k][channel], tex = textures[k];
            if (tex) {
              const tx = Math.floor(((x / size * tex.scale) % 1) * tex.width), ty = Math.floor(((y / size * tex.scale) % 1) * tex.height);
              value = tex.pixels[(ty * tex.width + tx) * 4 + channel];
            }
            sum += w * value;
            total += w;
          }
          pixels.data[out + channel] = total ? sum / total : 0;
        }
      }
      pixels.data[out + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    const waiting = biomes.filter((b, i) => b.distribution.mode === "mask" && !maskConnected(i)).length;
    previewCaption.textContent = waiting
      ? `${waiting} of ${biomes.length} biomes need a mask or another distribution mode.`
      : "Preview updates as you edit. Apply saves your changes.";
  }

  const overlay = document.createElement("div");
  overlay.className = "material-studio-overlay";
  const dialog = document.createElement("section");
  dialog.className = "material-studio-dialog with-assets biome-studio-dialog";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", "Biome Studio");
  overlay.append(dialog);
  const close = () => {
    document.removeEventListener("keydown", onKey);
    overlay.remove();
  };
  const onKey = e => {
    if (e.key === "Escape" && !document.querySelector("dialog[open]")) close();
  };
  document.addEventListener("keydown", onKey);
  overlay.addEventListener("pointerdown", e => {
    if (e.target === overlay) close();
  });
  const save = async () => {
    try {
      biomeConfig({ biomes });
    }
    catch (e) {
      await libraryDialog("Biome Studio", [], "OK", e.message);
      return;
    }
    if (!Number.isFinite(softness) || softness <= 0 || softness > 1) {
      await libraryDialog("Biome Studio", [], "OK", "Transition softness must be between 0 and 1.");
      return;
    }
    const before = captureHistory();
    node.parameters.biomes = biomes.map(b => ({ ...b }));
    node.parameters.softness = softness;
    node.parameters.backgroundColor = backgroundColor;
    node.parameters.backgroundTexture = backgroundTexture;
    if (backgroundTextureAssetId) node.parameters.backgroundTextureAssetId = backgroundTextureAssetId; else delete node.parameters.backgroundTextureAssetId;
    if (backgroundTexturePbrAssetId) node.parameters.backgroundTexturePbrAssetId = backgroundTexturePbrAssetId; else delete node.parameters.backgroundTexturePbrAssetId;
    node.parameters.backgroundTextureScale = backgroundTextureScale;
    // Connections to removed biome outputs must not survive invisibly.
    const graph = visibleGraph();
    graph.connections = graph.connections.filter(c =>
      (c.from.node !== node.id || !/^biome[1-8]$/.test(c.from.output) || Number(c.from.output.slice(5)) <= biomes.length) &&
      (c.to.node !== node.id || !/^mask[1-8]$/.test(c.to.input) || Number(c.to.input.slice(4)) <= biomes.length));
    commitHistory(before);
    render();
    showProperties(node.id);
    evaluate();
    close();
  };
  function draw(resetFields = false) {
    assets.revision++;
    const scroll = assetPanel.scrollTop;
    const fieldScroll = dialog.querySelector(".material-studio-fields")?.scrollTop ?? 0;
    dialog.replaceChildren();
    const header = document.createElement("header");
    header.className = "material-studio-header";
    const title = document.createElement("strong");
    title.textContent = "Biome Studio";
    const subtitle = document.createElement("span");
    subtitle.textContent = "Choose a biome, where it appears, and its surface";
    header.append(title, subtitle);
    dialog.append(header);
    const layout = document.createElement("div");
    layout.className = "material-studio-layout";
    dialog.append(layout);
    const sidebar = document.createElement("div");
    sidebar.className = "material-studio-list biome-studio-biomes";
    const listHeading = document.createElement("strong");
    listHeading.className = "material-studio-section-title";
    listHeading.textContent = "Biomes";
    sidebar.append(listHeading);
    biomes.forEach((b, i) => {
      const button = document.createElement("button");
      button.className = "biome-choice" + (i === selected ? " active" : "");
      button.setAttribute("aria-pressed", String(i === selected));
      const chip = document.createElement("span");
      chip.className = "material-studio-chip";
      chip.style.background = b.color;
      const text = document.createElement("span"), name = document.createElement("strong"), status = document.createElement("small");
      name.textContent = b.name;
      status.textContent = distributionLabel(b, i);
      status.className = b.distribution.mode === "mask" && !maskConnected(i) ? "biome-needs-mask" : "";
      text.append(name, status);
      button.append(chip, text);
      button.onclick = () => {
        selected = i;
        assets.key = "texture";
        baseOpen = false;
        draw(true);
      };
      sidebar.append(button);
    });
    const actions = document.createElement("div");
    actions.className = "material-studio-layer-actions";
    const add = document.createElement("button");
    add.textContent = "Add biome";
    add.disabled = biomes.length >= MAX_BIOMES;
    add.onclick = () => {
      biomes.push({ name: `Biome ${biomes.length + 1}`, color: "#809080", height: .5, temp: .5, moist: .5, distribution: { mode: "height", min: .3, max: .7, transition: .1 }, region: { source: "mask", x: .5, y: .5, size: .3, softness: .2, shape: "natural", irregularity: .65 } });
      selected = biomes.length - 1;
      assets.key = "texture";
      baseOpen = false;
      draw(true);
    };
    const remove = document.createElement("button");
    remove.textContent = "Remove biome";
    remove.disabled = biomes.length <= 1;
    remove.onclick = () => {
      biomes.splice(selected, 1);
      selected = Math.min(selected, biomes.length - 1);
      assets.key = "texture";
      baseOpen = false;
      draw(true);
    };
    actions.append(add, remove);
    sidebar.append(actions);
    const priority = document.createElement("p");
    priority.className = "hint biome-priority";
    priority.textContent = "Lower biomes in the list take priority where regions overlap.";
    sidebar.append(priority);
    layout.append(sidebar);
    const preview = document.createElement("div");
    preview.className = "material-studio-previews biome-studio-preview";
    const previewHeading = document.createElement("strong");
    previewHeading.className = "material-studio-section-title";
    previewHeading.textContent = "Connected terrain";
    preview.append(previewHeading);
    const previewToggle = document.createElement("div");
    previewToggle.className = "biome-preview-toggle";
    for (const [mode, label] of [["surface", "Surface"], ["regions", "Regions"]]) {
      const button = document.createElement("button");
      button.textContent = label;
      button.title = mode === "surface" ? "Show surface colors and textures" : "Show biome regions by color";
      button.className = previewMode === mode ? "active" : "";
      button.setAttribute("aria-pressed", String(previewMode === mode));
      button.disabled = !previewInputs;
      button.onclick = () => {
        previewMode = mode;
        draw();
      };
      previewToggle.append(button);
    }
    preview.append(previewToggle);
    const map = document.createElement("div");
    map.className = "biome-preview-map";
    if (previewInputs) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Connected terrain preview");
      previewCanvas = canvas;
      map.append(canvas);
    } else {
      previewCanvas = null;
      const empty = document.createElement("p");
      empty.className = "biome-preview-empty";
      empty.textContent = previewProblem;
      empty.setAttribute("role", "status");
      map.append(empty);
    }
    preview.append(map);
    const hint = document.createElement("p");
    hint.className = "hint biome-preview-caption";
    hint.setAttribute("role", "status");
    previewCaption = hint;
    if (previewInputs) preview.append(hint);
    const fields = document.createElement("div");
    fields.className = "material-studio-fields";
    const biomeHeading = document.createElement("h3");
    biomeHeading.textContent = "Selected biome";
    fields.append(biomeHeading);
    const b = biomes[selected];
    function field(key, label, type) {
      const wrapper = document.createElement("label");
      wrapper.textContent = label;
      const input = document.createElement("input");
      input.type = type;
      input.value = b[key];
      if (type === "number") {
        input.min = "0";
        input.max = "1";
        input.step = "0.01";
      }
      if (type === "text") input.maxLength = 64;
      input.addEventListener("change", () => {
        const value = type === "number" ? input.valueAsNumber : input.value;
        if (type === "number" && (!Number.isFinite(value) || value < 0 || value > 1)) {
          input.value = b[key];
          return;
        }
        if (key === "name" && !value.trim()) {
          input.value = b[key];
          return;
        }
        b[key] = value;
        draw();
      });
      if (type === "color") input.addEventListener("input", () => {
        b[key] = input.value;
        updatePreview();
      });
      wrapper.append(input);
      fields.append(wrapper);
    }
    field("name", "Biome name", "text");
    field("color", "Biome color", "color");
    const distributionHeading = document.createElement("h3");
    distributionHeading.textContent = "Distribution · where it appears";
    fields.append(distributionHeading);
    const d = b.distribution ?? (b.distribution = { mode: "mask", min: 0, max: 1, transition: .1 });
    const mode = document.createElement("select");
    for (const [value, label] of [["height", "Height"], ["slope", "Slope"], ["everywhere", "Everywhere"], ["mask", "External Mask"]]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      mode.append(option);
    }
    mode.value = d.mode;
    mode.setAttribute("aria-label", "Distribution mode");
    mode.onchange = () => {
      d.mode = mode.value;
      draw();
    };
    fields.append(mode);
    if (d.mode === "height" || d.mode === "slope") {
      for (const [key, label, def] of [["min", "Minimum", 0], ["max", "Maximum", 1], ["transition", "Transition", .1]]) appendBiomeNumericField(fields, {        
label, value: d[key], defaultValue: def, onCommit: value => {
          d[key] = value;
          if (d.min > d.max) {
            if (key === "min") d.max = d.min; else d.min = d.max;
            draw();
          } else updatePreview();
        }      
});
    }
    const maskHint = document.createElement("p");
    maskHint.className = "hint biome-distribution-hint";
    const portLabel = `Biome ${selected + 1} mask`;
    maskHint.textContent = d.mode === "mask"
      ? maskConnected(selected)
        ? `${portLabel} connected. White applies this biome; black leaves it uncovered.`
        : `No mask connected. Choose Height or Slope for automatic placement, or connect a mask to ${portLabel}.`
      : d.mode === "slope" ? "0 = flat, 1 = vertical (normalized terrain)."
      : d.mode === "height" ? "0 = lowest terrain, 1 = highest terrain (normalized height)."
      : "Covers the whole terrain unless a later biome overlaps it.";
    fields.append(maskHint);
    const materialHeading = document.createElement("h3");
    materialHeading.textContent = "Surface";
    fields.append(materialHeading);
    swatch = document.createElement("div");
    swatch.style.cssText = "height:48px;border:1px solid #526b7e;border-radius:6px;background-size:cover;background-position:center";
    swatch.setAttribute("role", "img");
    swatch.setAttribute("aria-label", `Surface sample for ${b.name}`);
    fields.append(swatch);
    const textureStatus = document.createElement("p");
    textureStatus.className = "hint";
    textureStatus.textContent = b.texture ? "Texture overrides biome color." : "Uses biome color. Pick a texture to change the surface.";
    fields.append(textureStatus);
    fields.append(slot("texture", "Biome texture", b.texture ? (b.textureName || "Embedded texture") : null));
    if (b.texture) {
      const removeTexture = document.createElement("button");
      removeTexture.textContent = "Remove texture";
      removeTexture.onclick = () => {
        setMaterialAsset(b, "texture", null);
        draw();
      };
      fields.append(removeTexture);
    }
    appendBiomeNumericField(fields, {      
label: "Texture scale", value: b.textureScale ?? 1, min: .05, max: 128, defaultValue: 1, onCommit: value => {
        b.textureScale = value;
        updatePreview();
      }    
});

    const base = document.createElement("details");
    base.className = "biome-base-surface";
    base.open = baseOpen;
    const baseHeading = document.createElement("summary");
    baseHeading.textContent = "Base surface";
    const baseHint = document.createElement("p");
    baseHint.className = "hint";
    baseHint.textContent = previewInputs?.heightmap?.metadata?.materialLayers?.length
      ? "Incoming terrain materials are used outside biome regions."
      : "Color or texture for terrain not covered by a biome.";
    base.append(baseHeading, baseHint);
    base.ontoggle = () => {
      if (!base.isConnected) return;
      baseOpen = base.open;
      if (!baseOpen && assets.key === "base") {
        assets.key = "texture";
        draw();
      }
    };
    const baseColorLabel = document.createElement("label");
    baseColorLabel.textContent = "Base color";
    const baseColorInput = document.createElement("input");
    baseColorInput.type = "color";
    baseColorInput.value = backgroundColor;
    baseColorInput.oninput = () => {
      backgroundColor = baseColorInput.value;
      updatePreview();
    };
    baseColorLabel.append(baseColorInput);
    base.append(baseColorLabel);
    base.append(slot("base", "Base texture", backgroundTexture ? (backgroundTextureAssetId ? "Library asset" : "Embedded texture") : null));
    if (backgroundTexture) {
      const remove = document.createElement("button");
      remove.textContent = "Remove base texture";
      remove.onclick = () => {
        backgroundTexture = null;
        backgroundTextureAssetId = undefined;
        backgroundTexturePbrAssetId = undefined;
        draw();
      };
      base.append(remove);
    }
    appendBiomeNumericField(base, {      
label: "Base texture scale", value: backgroundTextureScale, min: .05, max: 128, defaultValue: 1, onCommit: value => {
        backgroundTextureScale = value;
        updatePreview();
      }    
});
    fields.append(base);
    const footer = document.createElement("div");
    footer.className = "hannes-dialog-actions studio-dialog-actions";
    const cancel = document.createElement("button");
    cancel.textContent = "Cancel";
    cancel.onclick = close;
    addWindowClose(header, cancel);

    const apply = document.createElement("button");
    apply.textContent = "Apply";
    apply.onclick = save;
    apply.classList.add("hannes-action-primary");
    footer.append(cancel, apply);
    layout.append(fields, assetPanel, preview);
    dialog.append(footer);
    assetHeading.className = "material-studio-section-title";
    assetHeading.textContent = `Texture Library · ${assets.key === "base" ? "Base surface" : b.name}`;
    fields.scrollTop = resetFields ? 0 : fieldScroll;
    assetPanel.scrollTop = scroll;
    for (const card of assetPanel.querySelectorAll("[data-asset-id]")) card.classList.toggle("assigned", card.dataset.assetId === selectedId());
    updatePreview();
  }
  document.body.append(overlay);
  draw();
  void renderAssets(assetPanel, "", { compact: true, selectionOnly: true, includePbr: false, captureSelection: () => captureTarget(), selectedId });
}
