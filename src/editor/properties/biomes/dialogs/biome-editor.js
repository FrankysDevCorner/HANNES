import { registerWindow, draftDismiss } from '../../../shared/dialogs/window-stack.js';
import { restoreChoiceListScroll } from '../../../shared/dialogs/choice-list-scroll.js';
import { confirmAssetOverwrite } from '../../../assets/dialogs/confirm-asset-overwrite.js';
import { createNamedSaveForm } from "../../../shared/dialogs/named-save-form.js";
import { openMaterialAssets } from '../../../library/dialogs/library-dialog.js';
import { setMessage } from '../../../graph/model.js';
import { libraryDialog } from '../../../shared/dialogs/form-dialog.js';
import { addWindowClose } from '../../../shared/dialogs/window-close.js';
import { renderAssets } from "../../../assets/asset-ui.js";
import { openAssetStore } from "../../../assets/asset-store.js";
import { resolveAsset } from "../../../assets/asset-resolver.js";
import { resolvePbrLayer } from "../../../assets/pbr-studio.js";
import { biomeImageKeys, readBackgroundSurface, writeBackgroundSurface, replaceBiomeSurface } from "../../../../engine/materials/biome-surface.js";
import { texturePixelOffset, sampleVariedPixels, textureVariation, macroColorFactor } from "../../../../engine/nodes/shared/algorithms/materials/material-uv.js";
import { appendBiomeNumericField } from '../biome-numeric-field.js';
/** Biome Studio: the Material Studio layout, with instance-local biome editing. */
import { evaluateGraph } from "../../../../engine/core/graph.js";
import { expandGroups } from "../../../../engine/groups/groups.js";
import { editorState } from "../../../app/state.js";
import { biomeSlots, remapBiomeConnections } from "../../../../engine/nodes/masks/biome-designer/connections.js";
import { changeProject } from "../../../project/change-project.js";
import { showProperties } from "../../../graph/selection.js";
import { visibleGraph } from "../../../groups/group-navigation.js";
import { execute as calculateBiomes, biomeConfig, MAX_BIOMES } from "../../../../engine/nodes/masks/biome-designer/implementation.js";

export function openBiomeEditor(node) {
  const launcher = document.activeElement;
  let biomes = biomeConfig(node.parameters).map((b, i) => ({ ...node.parameters.biomes?.[i], ...b }));
  const originalCount = biomes.length;
  /** @type {(number|null)[]} */
  let slots = biomeSlots(originalCount);
  let selected = 0, biomeTab = "distribution", editingBase = false;
  const connectedPorts = new Set(visibleGraph().connections.filter(c => c.to.node === node.id).map(c => c.to.input));
  const maskConnected = i => slots[i] != null && connectedPorts.has(`mask${slots[i]}`);
  const distributionLabel = (b, i) => ({ height: "By height", slope: "By slope", everywhere: "Everywhere", mask: maskConnected(i) ? "Mask connected" : "No mask connected" })[b.distribution.mode];
  const assets = { key: "texture", revision: 0 };
  const assetPanel = document.createElement("aside");
  assetPanel.className = "studio-asset-browser material-permanent-assets";
  const assetHeading = document.createElement("strong"), assetStatus = document.createElement("p");
  assetStatus.setAttribute("role", "status");
  assetPanel.append(assetHeading, assetStatus);
  const surfaceFor = key => key === 'base' ? background : biomes[selected];
  const selectedId = () => {
    const target = surfaceFor(assets.key);
    return target?.pbrSetId || target?.texturePbrAssetId || target?.textureAssetId;
  };
  function captureTarget(key = assets.key) {
    const target = surfaceFor(key), revision = ++assets.revision;
    return async record => {
      let fields;
      if (record?.kind === 'pbr') fields = await resolvePbrLayer(record);
      else if (record?.kind === 'texture') fields = {
        texture: await resolveAsset(record, "data-url"), textureAssetId: record.id, textureName: record.name
      };
      else throw Error('Choose a texture or PBR Set.');
      if (!overlay.isConnected || revision !== assets.revision || target !== surfaceFor(key)) return;
      replaceBiomeSurface(target, fields);
      previewMode = "surface";
      draw();
    };
  }
  function slot(key, label, assigned) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "material-texture-slot";
    button.textContent = `${label} · ${assigned || "Not assigned"}`;
    button.title = "Choose a texture or PBR Set from the library, or drop one here";
    button.onclick = () => {
      assetPanel.querySelector('input[type="search"]')?.focus();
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
  let softness = Number(node.parameters.softness ?? .12);
  let background = readBackgroundSurface(node.parameters);
  const setupForm = createNamedSaveForm({name:'Biome Setup', label:'Setup name', accessibleLabel:'Biome setup name',
    allowOverwrite:true, onLoad:loadSetup,
    onSave:async ({name}) => {
      biomeConfig({biomes});
      if (!Number.isFinite(softness) || softness <= 0 || softness > 1) throw Error('Transition softness must be between 0 and 1.');
      const setup=structuredClone({biomes,softness,background});
      let db;
      try {
        db = await openAssetStore();
        const decision = await confirmAssetOverwrite(db, 'biome-setup', name);
        if (decision.cancelled) return 'Overwrite cancelled.';
        const result = await db.saveBiomeSetup(name,setup, decision.previous);
        if (result.error) throw Error(result.error);
        setMessage(`Saved biome setup “${result.asset.name}”.`);
        return `${decision.previous ? "Overwritten" : "Saved"} “${result.asset.name}”.`;
      } finally { db?.close(); }
    }
  });
  setupForm.form.classList.add('layer-setup-actions');
  function loadSetup() {
    openMaterialAssets({initialKind:'biome-setup',includePbr:false,includePresets:false,includeBiomeSetups:true,onlyKind:'biome-setup',commit: record=>{
      if(!overlay.isConnected) return;
      if(record?.kind !== 'biome-setup') throw Error('Choose a Biome Setup.');
      const setup=structuredClone(record.setup);
      const next=biomeConfig({biomes:setup.biomes});
      if(!Number.isFinite(setup.softness)||setup.softness<=0||setup.softness>1) throw Error('Invalid setup transition softness.');
      if(!setup.background || !/^#[0-9a-f]{6}$/i.test(setup.background.color)) throw Error('Invalid setup base surface.');
      biomes=next.map((b,i)=>({...setup.biomes[i],...b}));
      // Presets replace the complete list and carry no project wires.
      slots=biomes.map((_,i)=>i<originalCount ? i+1 : null);
      softness=setup.softness; background=setup.background;
      setupForm.setValues({name:record.name}); setupForm.setStatus(`Loaded “${record.name}”.`);
      selectBiome(0); setMessage(`Loaded biome setup “${record.name}”.`);
    }});
  }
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
      const color = editingBase ? background.color : biomes[selected].color;
      const texture = editingBase ? background.texture : biomes[selected].texture;
      swatch.style.backgroundColor = color;
      swatch.style.backgroundImage = texture ? `url("${texture}")` : "none";
    }
    if (!previewCanvas) return;
    if (!previewInputs) return;
    const source = { ...previewInputs };
    for (let i=1; i<=MAX_BIOMES; i++) delete source[`mask${i}`];
    slots.forEach((slot, i) => {
      if (slot != null) source[`mask${i+1}`] = previewInputs[`mask${slot}`];
    });
    const size = 128, inputs = Object.fromEntries(Object.entries(source).filter(([k, v]) => v?.data && v.width && v.height).map(([k, v]) => [k, sampleField(v, size, k === "heightmap")]));
    let result;
    try {
      const parameters = { biomes, softness };
      writeBackgroundSurface(parameters, background);
      result = calculateBiomes(inputs, parameters);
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
      return { pixels: ctx.getImageData(0, 0, c.width, c.height).data, width: c.width, height: c.height };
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
        let total=0;
        const sum=[0,0,0],u=(x+.5)/size,v=(y+.5)/size;
        for(let k=0;k<maps.length;k++){
          const w=maps[k][i];
          if(w<=0)continue;
          const layer=layers[k],tex=textures[k];
          let rgb=colors[k];
          if(tex){
            const offset=texturePixelOffset(layer,u,v,tex.width,tex.height);
            rgb=textureVariation(layer)?sampleVariedPixels(layer,u,v,tex.pixels,tex.width,tex.height):tex.pixels.subarray(offset,offset+3);
          }
          const factor=macroColorFactor(layer,u,v);
          for(let c=0;c<3;c++)sum[c]+=w*Math.max(0,Math.min(255,rgb[c]*factor));
          total+=w;
        }
        for(let c=0;c<3;c++)pixels.data[out+c]=total?sum[c]/total:0;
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
  const baseline = JSON.stringify([biomes, slots, softness, background]);
  const dirty = () => JSON.stringify([biomes, slots, softness, background]) !== baseline;
  let releaseWindow;
  const close = () => {
    releaseWindow();
    overlay.remove();
  };
  const dismissWindow = draftDismiss(dirty, close);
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
    const saved = changeProject(() => {
      node.parameters.biomes = biomes.map(b => ({ ...b }));
      node.parameters.softness = softness;
      writeBackgroundSurface(node.parameters, background);
      remapBiomeConnections(visibleGraph(), node.id, slots);
    }, { redraw: true });
    if (!saved) {
      await libraryDialog("Biome Studio", [], "OK", "These biomes could not be applied. See the Graph status for details.");
      return;
    }
    showProperties(node.id);
    close();
  };
  function element(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function action(label, run, cls = "") {
    const button = element("button", cls, label);
    button.type = "button";
    button.onclick = run;
    return button;
  }
  function toggle(label, active, run) {
    const button = action(label, run, active ? "active" : "");
    button.setAttribute("aria-pressed", String(active));
    return button;
  }
  function selectBiome(index) {
    selected = index;
    editingBase = false;
    assets.key = "texture";
    draw(true);
  }
  function draw(resetFields = false) {
    assets.revision++;
    const listScroll = dialog.querySelector(".biome-choice-list")?.scrollTop ?? 0;
    const libraryScroll = assetPanel.querySelector(".asset-grid")?.scrollTop ?? 0;
    const fieldScroll = dialog.querySelector(".biome-studio-inspector")?.scrollTop ?? 0;
    const settingsScroll = dialog.querySelector(".biome-inspector-settings")?.scrollTop ?? 0;
    dialog.replaceChildren();
    swatch = null;
    const header = element("header", "material-studio-header");
    header.append(element("strong", "", "Biome Studio"));
    dialog.append(header);
    const layout = element("div", "material-studio-layout biome-studio-workspace");
    dialog.append(layout);

    // Left: choose which region or base surface to edit. List order is priority.
    const sidebar = element("div", "material-studio-list biome-studio-biomes");
    sidebar.append(setupForm.form,element("strong", "material-studio-section-title", "Biomes"));
    const list = element("div", "biome-choice-list");
    biomes.forEach((b, i) => {
      const button = toggle("", !editingBase && i === selected, () => selectBiome(i));
      button.classList.add("biome-choice");
      const chip = element("span", "material-studio-chip");
      chip.style.background = b.color;
      const text = element("span");
      text.append(element("strong", "", b.name), element("small",
        b.distribution.mode === "mask" && !maskConnected(i) ? "biome-needs-mask" : "",
        distributionLabel(b, i)));
      button.append(chip, text);
      list.append(button);
    });
    sidebar.append(list);
    const actions = element("div", "biome-list-actions");
    const add = action("Add", () => {
      slots.push(null);
      biomes.push({ name: `Biome ${biomes.length + 1}`, color: "#809080", height: .5, temp: .5, moist: .5, distribution: { mode: "height", min: .3, max: .7, transition: .1 }, region: { source: "mask", x: .5, y: .5, size: .3, softness: .2, shape: "natural", irregularity: .65 } });
      selectBiome(biomes.length - 1);
    });
    add.setAttribute("aria-label", "Add biome");
    add.disabled = biomes.length >= MAX_BIOMES;
    const remove = action("Remove", () => {
      slots.splice(selected, 1);
      biomes.splice(selected, 1);
      selectBiome(Math.min(selected, biomes.length - 1));
    });
    remove.setAttribute("aria-label", "Remove biome");
    remove.disabled = editingBase || biomes.length <= 1;
    actions.append(add, remove);
    sidebar.append(actions);
    const baseChoice = toggle("Base surface", editingBase, () => {
      editingBase = true;
      assets.key = "base";
      draw(true);
    });
    baseChoice.classList.add("biome-base-choice");
    baseChoice.title = "Edit terrain not covered by a biome";


    // Center: keep the actual terrain and its view switch available throughout.
    const preview = element("div", "material-studio-previews biome-studio-preview");
    const previewHeader = element("div", "biome-preview-header");
    previewHeader.append(element("strong", "material-studio-section-title", "Connected terrain"));
    const previewToggle = element("div", "biome-preview-toggle");
    const viewButtons = [];
    for (const [mode, label] of [["surface", "Surface"], ["regions", "Regions"]]) {
      const button = toggle(label, previewMode === mode, () => {
        previewMode = mode;
        for (const [key, control] of viewButtons) {
          control.classList.toggle("active", key === mode);
          control.setAttribute("aria-pressed", String(key === mode));
        }
        updatePreview();
      });
      button.title = mode === "surface" ? "Show surface colors and textures" : "Show biome regions by color";
      button.disabled = !previewInputs;
      viewButtons.push([mode, button]);
      previewToggle.append(button);
    }
    previewHeader.append(previewToggle);
    preview.append(previewHeader);
    const map = element("div", "biome-preview-map");
    if (previewInputs) {
      const canvas = element("canvas");
      canvas.width = canvas.height = 128;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Connected terrain preview");
      previewCanvas = canvas;
      map.append(canvas);
    } else {
      previewCanvas = null;
      const empty = element("p", "biome-preview-empty", previewProblem);
      empty.setAttribute("role", "status");
      map.append(empty);
    }
    preview.append(map);
    previewCaption = element("p", "hint biome-preview-caption");
    previewCaption.setAttribute("role", "status");
    if (previewInputs) preview.append(previewCaption);

    // Right: one editing task at a time; the Library belongs to Material only.
    const fields = element("div", "material-studio-fields biome-studio-inspector");
    const b = biomes[selected];
    const material = editingBase || biomeTab === "material";
    const inspectorHead = element("div", "biome-inspector-heading");
    const scope = element("div", "biome-inspector-tabs biome-inspector-scope");
    scope.setAttribute("role", "group");
    scope.setAttribute("aria-label", "Edit surface");
    scope.append(toggle("Biome settings", !editingBase, () => selectBiome(selected)), baseChoice);
    inspectorHead.append(scope);
    if (editingBase) inspectorHead.append(element("p", "hint", "Uncovered terrain"));
    if (!editingBase) {
      const name = element("input");
      name.type = "text";
      name.value = b.name;
      name.maxLength = 64;
      name.setAttribute("aria-label", "Biome name");
      name.title = "Rename biome";
      name.addEventListener("change", () => {
        if (!name.value.trim()) { name.value = b.name; return; }
        b.name = name.value;
        const caption = list.children[selected]?.querySelector("strong");
        if (caption) caption.textContent = b.name;
        assetPanel.setAttribute("aria-label", `Textures for ${b.name}`);
        if (swatch) swatch.setAttribute("aria-label", `Surface sample for ${b.name}`);
      });
      const nameRow = element("label", "biome-field");
      nameRow.append(element("span", "", "Name"), name);
      inspectorHead.append(nameRow);
      const tabs = element("div", "biome-inspector-tabs");
      tabs.setAttribute("role", "group");
      tabs.setAttribute("aria-label", "Biome settings");
      for (const [key, label] of [["distribution", "Distribution"], ["material", "Material"]]) {
        tabs.append(toggle(label, biomeTab === key, () => {
          biomeTab = key;
          draw(true);
        }));
      }
      inspectorHead.append(tabs);
    }
    fields.append(inspectorHead);
    const settings = element("div", "biome-inspector-settings");
    fields.append(settings);
    if (!material) {
      const d = b.distribution;
      const mode = element("select");
      for (const [value, label] of [["height", "Height"], ["slope", "Slope"], ["everywhere", "Everywhere"], ["mask", "External Mask"]]) {
        const option = element("option", "", label);
        option.value = value;
        mode.append(option);
      }
      mode.value = d.mode;
      mode.setAttribute("aria-label", "Distribution mode");
      mode.onchange = () => {
        d.mode = mode.value;
        draw();
      };
      const modeRow = element("label", "biome-field");
      modeRow.append(element("span", "", "Mode"), mode);
      settings.append(modeRow);
      if (d.mode === "height" || d.mode === "slope") {
        for (const [key, label, def] of [["min", "Minimum", 0], ["max", "Maximum", 1], ["transition", "Transition", .1]]) {
          appendBiomeNumericField(settings, { label, value: d[key], defaultValue: def, onCommit: value => {
            d[key] = value;
            if (d.min > d.max) {
              if (key === "min") d.max = d.min; else d.min = d.max;
              draw();
            } else updatePreview();
          } });
        }
      }
      const portLabel = `Biome ${selected + 1} mask`;
      const help = d.mode === "mask"
        ? maskConnected(selected)
          ? `${portLabel} connected. White applies this biome; black leaves it uncovered.`
          : `No mask connected. Choose Height or Slope for automatic placement, or connect a mask to ${portLabel}.`
        : d.mode === "slope" ? "0 = flat, 1 = vertical (normalized terrain)."
        : d.mode === "height" ? "0 = lowest terrain, 1 = highest terrain (normalized height)."
        : "Covers the whole terrain unless a later biome overlaps it.";
      settings.append(element("p", "hint biome-distribution-hint", help));
    } else {
      const colorInput = element("input");
      colorInput.type = "color";
      colorInput.value = editingBase ? background.color : b.color;
      colorInput.setAttribute("aria-label", editingBase ? "Base color" : "Biome color");
      colorInput.oninput = () => {
        if (editingBase) background.color = colorInput.value;
        else {
          b.color = colorInput.value;
          const chip = list.children[selected]?.querySelector(".material-studio-chip");
          if (chip) chip.style.background = b.color;
        }
        updatePreview();
      };
      const colorRow = element("label", "biome-field");
      colorRow.append(element("span", "", "Color"), colorInput);
      settings.append(colorRow);
      const surface = editingBase ? background : b;
      const texture = surface.texture, isPbr = Boolean(surface.pbrSetId || surface.texturePbrAssetId);
      const assigned = biomeImageKeys.some(key => Boolean(surface[key]));
      const textureName = isPbr ? (surface.pbrSetName || 'PBR Set') :
        editingBase ? (surface.textureAssetId ? "Library asset" : "Embedded texture") : (b.textureName || "Embedded texture");
      const sampleRow = element("div", "biome-material-sample");
      swatch = element("div", "biome-material-swatch");
      swatch.setAttribute("role", "img");
      swatch.setAttribute("aria-label", editingBase ? "Base surface sample" : `Surface sample for ${b.name}`);
      const label = editingBase ? (isPbr ? 'Base PBR Set' : 'Base texture') : (isPbr ? 'Biome PBR Set' : 'Biome texture');
      sampleRow.append(swatch, slot(editingBase ? "base" : "texture", label, assigned ? textureName : null));
      if (assigned) {
        const clear = action("×", () => {
          replaceBiomeSurface(surface);
          draw();
        });
        clear.setAttribute("aria-label", editingBase ? "Remove base texture" : "Remove texture");
        clear.title = isPbr ? 'Remove PBR Set' : clear.getAttribute('aria-label');
        sampleRow.append(clear);
      }
      settings.append(sampleRow);
      if (editingBase && previewInputs?.heightmap?.metadata?.materialLayers?.length) {
        settings.append(element("p", "hint", "Incoming terrain materials are used outside biome regions."));
      } else {
        settings.append(element("p", "hint", isPbr ? `PBR Set · ${biomeImageKeys.filter(key=>surface[key]).length} maps. Preview shows base color.` : texture ? "Texture overrides color." : "Choose a texture or PBR Set below, or keep the color."));
      }
      appendBiomeNumericField(settings, { label: editingBase ? "Base texture scale" : "Texture scale",
        value: editingBase ? background.textureScale : b.textureScale ?? 1, min: .05, max: 128, defaultValue: 1,
        onCommit: value => {
          if (editingBase) background.textureScale = value;
          else b.textureScale = value;
          updatePreview();
        } });
      for(const [key,label] of [["textureVariation","Variation (%)"],["macroVariation","Macro variation (%)"]]){
        appendBiomeNumericField(settings,{label:editingBase?"Base "+label.toLowerCase():label,
          value:surface[key]??0,min:0,max:100,step:1,defaultValue:0,
          onCommit:value=>{surface[key]=value;updatePreview();}});
      }
    }
    // Keep the Library mounted (and its search/filter state intact) while hidden.
    assetPanel.hidden = !material;
    assetHeading.className = "material-studio-section-title";
    assetHeading.textContent = "Material Library";
    assetPanel.setAttribute("aria-label", editingBase ? "Textures for base surface" : `Textures for ${b.name}`);
    fields.append(assetPanel);
    layout.append(sidebar, preview, fields);
    const footer = element("div", "hannes-dialog-actions studio-dialog-actions");
    const cancel = action("Cancel", dismissWindow);
    const apply = action("Apply", save, "hannes-action-primary");
    addWindowClose(header, cancel);
    footer.append(cancel, apply);
    dialog.append(footer);
    restoreChoiceListScroll(list, listScroll);
    fields.scrollTop = resetFields ? 0 : fieldScroll;
    settings.scrollTop = resetFields ? 0 : settingsScroll;
    const grid = assetPanel.querySelector(".asset-grid");
    if (grid) grid.scrollTop = libraryScroll;
    for (const card of assetPanel.querySelectorAll("[data-asset-id]")) card.classList.toggle("assigned", card.dataset.assetId === selectedId());
    updatePreview();
  }
  document.body.append(overlay);
  releaseWindow = registerWindow(overlay, dismissWindow, {launcher, dirty});
  draw();
  dialog.querySelector(".hannes-window-close")?.focus();
  void renderAssets(assetPanel, "", { compact: true, selectionOnly: true, includePbr: true, captureSelection: () => captureTarget(), selectedId });
}
