import { addWindowClose } from '../../shared/dialogs/window-close.js';
import { openGodotExportDialog } from "../godot/export.js";
import { rasterColorTexture, bakeSurfaceLighting } from "../materials/color-texture.js";
import { exportField } from "./export-field.js";
import { dispatchEvaluation } from "../../evaluation/evaluate.js";
import { setMessage } from "../../graph/model.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { heightmapToPng16, heightmapToRaw16 } from "../heightmaps/heightmap-16bit.js";
import { heightmapToRgba } from "../heightmaps/heightmap-export.js";
import { zipFiles } from "../shared/zip-export.js";
import { downloadBytes } from "../shared/download.js";
import { exportHeightmap16 } from "../heightmaps/heightmap16.js";
import { decodeMaterialTexture } from "../materials/texture-encoding.js";
import { createExportManifest, exportManifestFile } from "../shared/export-manifest.js";

/** Simple Output: export the terrain color map with optional baked directional lighting. */
export function openSimpleTextureExportDialog(nodeId) {
  const graph = visibleGraph();
  const edge = graph.connections.find(e => e.to?.node === nodeId && e.to?.input === "heightmap");
  if (!edge) return setMessage("Connect a Heightmap to Terrain Output (Simple) first.", true);
  const overlay = document.createElement("div");
  overlay.className = "hannes-export-overlay";
  const panel = document.createElement("section");
  panel.className = "hannes-export-dialog hannes-simple-export-dialog";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "Terrain Texture Export");
  const title = document.createElement("h2");
  title.textContent = "Terrain Export (Simple)";
  const description = document.createElement("p");
  description.textContent = "Export the Heightmap and/or a top-down color texture with optional baked surface lighting.";
  const previewGrid = document.createElement("div");
  previewGrid.className = "hannes-simple-preview-grid";
  function previewCard(label) {
    const card = document.createElement("div");
    card.className = "hannes-simple-preview-card";
    const heading = document.createElement("span");
    heading.textContent = label;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 160;
    canvas.setAttribute("aria-label", `${label} preview`);
    card.append(heading, canvas);
    previewGrid.append(card);
    return { card, canvas, context: canvas.getContext("2d") };
  }
  const heightPreview = previewCard("Heightmap");
  const texturePreview = previewCard("Texture / Colormap");
  const textureHint = document.createElement("p");
  textureHint.className = "hannes-simple-texture-hint";
  textureHint.textContent = "Connect a Material node to enable texture / colormap export.";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.textContent = "Evaluating incoming terrain";
  const format = document.createElement("select");
  for (const [value, label] of [["png", "PNG"], ["webp", "WebP"]]) {
    const option = document.createElement("option"); option.value = value; option.textContent = label; format.append(option);
  }
  const channels = document.createElement("div");
  channels.className = "hannes-export-channels";
  const heightCheck = document.createElement("input"); heightCheck.type = "checkbox"; heightCheck.checked = true;
  const textureCheck = document.createElement("input"); textureCheck.type = "checkbox"; textureCheck.checked = true;
  for (const [check, label] of [[heightCheck, "Heightmap"], [textureCheck, "Color Texture"]]) {
    const row = document.createElement("label"); row.className = "hannes-export-check";
    row.append(check, document.createTextNode(` ${label}`)); channels.append(row);
  }
  const heightFormat = document.createElement("select");
  for (const [value, label] of [["png16", "PNG"], ["raw16", "RAW"]]) {
    const option = document.createElement("option"); option.value = value; option.textContent = label; heightFormat.append(option);
  }
  const lighting = document.createElement("select");
  for (const [value, label] of [["lit", "Baked lighting (top-down)"], ["unlit", "Unlit material colors (albedo)"]]) {
    const option = document.createElement("option"); option.value = value; option.textContent = label; lighting.append(option);
  }
  const lightingField = exportField("Texture Lighting", lighting);
  const advanced = document.createElement("details");
  const advancedTitle = document.createElement("summary"); advancedTitle.textContent = "Advanced lighting";
  const intensity = document.createElement("input"); intensity.type = "range"; intensity.min = "0"; intensity.max = "200"; intensity.value = "75"; intensity.step = "5";
  const ambient = document.createElement("input"); ambient.type = "range"; ambient.min = "0"; ambient.max = "100"; ambient.value = "35"; ambient.step = "5";
  advanced.append(advancedTitle, exportField("Directional intensity (%)", intensity), exportField("Ambient light (%)", ambient));
  const lightingNote = document.createElement("p");
  lightingNote.textContent = "Baked lighting uses a fixed sun direction and terrain slope; cast shadows are not included.";
  const heightFormatField = exportField("Heightmap Format", heightFormat);
  const textureFormatField = exportField("Texture Format", format);
  let terrain = null;
  let hasTexture = false;
  const syncFields = () => {
    heightFormatField.hidden = !heightCheck.checked;
    textureCheck.disabled = !hasTexture;
    if (!hasTexture) textureCheck.checked = false;
    textureFormatField.hidden = !textureCheck.checked;
    lightingField.hidden = !textureCheck.checked;
    advanced.hidden = !textureCheck.checked || lighting.value !== "lit";
    lightingNote.hidden = !textureCheck.checked || lighting.value !== "lit";
    save.disabled = !terrain || (!heightCheck.checked && !textureCheck.checked);
  };
  heightCheck.addEventListener("change", syncFields);
  textureCheck.addEventListener("change", syncFields);
  lighting.addEventListener("change", () => { syncFields(); refreshPreview(); });
  intensity.addEventListener("input", () => refreshPreview());
  ambient.addEventListener("input", () => refreshPreview());
  const actions = document.createElement("footer");
  const cancel = document.createElement("button"); cancel.type = "button"; cancel.textContent = "Cancel";
  const save = document.createElement("button"); save.type = "button"; save.textContent = "Export"; save.disabled = true;
  const close = () => overlay.remove();
  cancel.onclick = close;
  addWindowClose(title, cancel);

  overlay.addEventListener("click", event => { if (event.target === overlay) close(); });
  actions.className = "hannes-export-buttons";
  save.classList.add("hannes-action-primary"); actions.append(cancel, save);
  const godot = document.createElement("button"); godot.type = "button"; godot.textContent = "Export for Godot"; godot.onclick = () => { close(); openGodotExportDialog(nodeId); }; actions.prepend(godot);
  syncFields();
  const content = document.createElement("div");
  content.className = "hannes-export-body";
  content.append(description, previewGrid, textureHint, status, heightFormatField, textureFormatField, lightingField, advanced, lightingNote, channels);
  panel.append(title, content, actions);
  overlay.append(panel);
  document.body.append(overlay);

  let textures = null;
  function colorPixels(width, height) {
    const pixels = rasterColorTexture(terrain, textures, width, height);
    if (lighting.value !== "lit") return pixels;
    return bakeSurfaceLighting(terrain, pixels, width, height,
      Number(intensity.value) / 100, Number(ambient.value) / 100);
  }
  function drawPreview(target, pixels, width, height) {
    const image = target.context.createImageData(width, height);
    image.data.set(pixels);
    target.canvas.width = width;
    target.canvas.height = height;
    target.context.putImageData(image, 0, 0);
  }
  function drawHeightPreview() {
    const size = 160;
    const pixels = new Uint8ClampedArray(size * size * 4);
    const rgba = heightmapToRgba(terrain);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const sx = Math.min(terrain.width - 1, Math.floor((x + 0.5) * terrain.width / size));
      const sy = Math.min(terrain.height - 1, Math.floor((y + 0.5) * terrain.height / size));
      const src = (sy * terrain.width + sx) * 4;
      const dst = (y * size + x) * 4;
      pixels.set(rgba.subarray(src, src + 4), dst);
    }
    drawPreview(heightPreview, pixels, size, size);
  }
  let previewGeneration = 0;
  async function refreshPreview() {
    if (!terrain || !hasTexture || !overlay.isConnected) return;
    const generation = ++previewGeneration;
    try {
      const pixels = await colorPixels(160, 160);
      if (generation !== previewGeneration || !overlay.isConnected) return;
      drawPreview(texturePreview, pixels, 160, 160);
    } catch (error) {
      if (generation !== previewGeneration || !overlay.isConnected) return;
      hasTexture = false;
      textureHint.hidden = false;
      texturePreview.card.classList.add("hannes-simple-preview-unavailable");
      syncFields();
    }
  }
  save.onclick = async () => {
    if (!terrain || (!heightCheck.checked && !textureCheck.checked)) return;
    save.disabled = true;
    status.classList.add("hannes-local-busy"); status.textContent = "Preparing export";
    try {
      await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
      if (!overlay.isConnected) return;
      if (heightCheck.checked && !textureCheck.checked) {
        const source = edge.from;
        if (heightFormat.value === "png16") exportHeightmap16(source.node, source.output, "png");
        else if (heightFormat.value === "raw16") exportHeightmap16(source.node, source.output, "raw");
        close();
        return;
      }
      const width = terrain.width, height = terrain.height;
      const pixels = await colorPixels(width, height);
      const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext("2d");
      const image = ctx.createImageData(width, height); image.data.set(pixels); ctx.putImageData(image, 0, 0);
      const mime = format.value === "webp" ? "image/webp" : "image/png";
      const blob = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("Texture encoding failed")), mime, 0.95));
      if (blob.type !== mime) throw new Error(`${format.value.toUpperCase()} encoding is not supported by this browser`);
      const color = new Uint8Array(await blob.arrayBuffer());
      const stem = `hannes-${nodeId}`;
      const outputFiles=[{name:`color-texture.${format.value}`,data:color}];
      if (heightCheck.checked) {
        let heightBytes, heightName;
        if (heightFormat.value === "png16") {
          heightBytes = heightmapToPng16(terrain);
          heightName = "heightmap-16bit.png";
        } else {
          heightBytes = heightmapToRaw16(terrain);
          heightName = "heightmap-16bit.raw";
        }
        outputFiles.push({name:heightName,data:heightBytes});
      }
      const sourceNode=graph.nodes.find(node=>node.id===edge.from.node);
      const manifest=createExportManifest({
        category:"terrain-exports",assetType:"simple-terrain-output",name:stem,
        source:{nodeId, nodeType:"terrain-output-simple",heightNodeId:edge.from.node,heightNodeType:sourceNode?.type,heightPort:edge.from.output},
        files:outputFiles.map(file=>({path:file.name,encoding:file.name.endsWith(".raw")?"RAW 16-bit":file.name.includes("heightmap")?"PNG 16-bit":format.value.toUpperCase()})),
        details:{width,height,textureLighting:lighting.value,includesHeightmap:heightCheck.checked},
      });
      const archiveName=`${stem}-${heightCheck.checked?"height-and-color":"color"}.zip`;
      downloadBytes(zipFiles([...outputFiles,exportManifestFile(manifest)]),archiveName,"application/zip");
      setMessage(`Exported ${archiveName} · ${width} × ${height}`);
      close();
    } catch (error) {
      status.textContent = `Export failed: ${error.message}`;
      setMessage(status.textContent, true);
      save.disabled = false;
    } finally { status.classList.remove("hannes-local-busy"); }
  };
  status.classList.add("hannes-local-busy");
  dispatchEvaluation([{ key: "simple-texture", phase: "Texture preview", graph, outputNodeId: nodeId }], async results => {
    if (!overlay.isConnected) return;
    const entry = results.find(r => r.key === "simple-texture");
    if (!entry?.result) { status.classList.remove("hannes-local-busy"); status.textContent = `Evaluation failed: ${entry?.error ?? "No terrain"}`; return; }
    terrain = entry.result;
    try {
      const stops = terrain.metadata?.materialLayers;
      textures = stops?.length ? await Promise.all(stops.map(decodeMaterialTexture)) : [];
      if (!overlay.isConnected) return;
      drawHeightPreview();
      hasTexture = Boolean(stops?.length || terrain.metadata?.sourceColorImage);
      textureHint.hidden = hasTexture;
      texturePreview.card.classList.toggle("hannes-simple-preview-unavailable", !hasTexture);
      if (hasTexture) {
        textureCheck.checked = true;
        await refreshPreview();
      }
      status.textContent = `Source terrain ${terrain.width} × ${terrain.height}`;
      syncFields();
    } catch (error) { status.textContent = error.message; syncFields(); } finally { status.classList.remove("hannes-local-busy"); }
  });
}
