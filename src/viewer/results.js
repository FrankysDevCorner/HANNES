/** Receives evaluation results and shows them in the 3D view and the comparison view. */
import { disposeTerrainCutaway, syncTerrainCutaway } from "./meshes/terrain-cutaway.js";
import { disposeTerrainWater, syncTerrainWater } from "./meshes/terrain-water.js";
import { refreshCrossSection } from "./cross-section/cross-section.js";
import { previewPixels } from "../editor/evaluation/previews/preview.js";
import { $ } from "../shared/dom.js";
import { view } from "./state.js";
import { resize } from "./scene.js";
import { buildTerrain } from "./meshes/terrain-mesh.js";
import { buildPlanet } from "./meshes/planet-mesh.js";

export function showResult(result, emptyMessage = "No terrain to preview.") {
  const guidance = $("preview-guidance");
  guidance.hidden = Boolean(result);
  guidance.textContent = result ? "" : emptyMessage;
  view.heightmap = result;
  const channelStatus = $("terrain-channel-status");
  if(channelStatus) channelStatus.hidden = true;
  refreshCrossSection();
  if (!result) {
    view.materialWorkflowActive = false;
    view.materialModeManuallySelected = false;
    $("terrain-material").value = "terrain";
    if (view.brushCursor) view.brushCursor.visible = false;
    if (view.mesh) {
      disposeTerrainCutaway();
      disposeTerrainWater();
      view.scene.remove(view.mesh);
      view.geometry.dispose();
      if (view.mesh.userData.planetMaterial) view.mesh.material.dispose();
      view.mesh = null;
    }
    syncTerrainCutaway($("terrain-cutaway"));
    syncTerrainWater($("terrain-water"));
    return;
  }
  // Switch automatically when a material workflow enters or leaves the active output path.
  // Preserve the user's manual view choice during subsequent parameter changes.
  const hasMaterialLayers = Boolean(result.metadata?.materialLayers);
  const hasSourceImage = Boolean(result.metadata?.sourceColorImage?.data);
  const hasMaterialWorkflow = hasMaterialLayers || hasSourceImage;
  if (hasMaterialWorkflow !== view.materialWorkflowActive) {
    view.materialWorkflowActive = hasMaterialWorkflow;
    if (!view.materialModeManuallySelected)
      $("terrain-material").value = hasMaterialLayers ? "layers" : hasSourceImage ? "pbr" : "terrain";
  } else if (hasMaterialWorkflow && !view.materialModeManuallySelected) {
    $("terrain-material").value = hasMaterialLayers ? "layers" : "pbr";
  }
  if (result.metadata?.spherical === true) buildPlanet(result, {});
  else buildTerrain(result, Number($("amplitude").value));
  resize();
}

export function showComparison({ before, after }) {
  for (const [side, value] of [
    ["before", before],
    ["after", after],
  ]) {
    const canvas = $(`compare-${side}-map`),
      context = canvas.getContext("2d");
    const status = $(`compare-${side}-status`);
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!value?.result && !value?.pixels) {
      status.textContent = value?.error ?? "Select a node";
      continue;
    }
    const pixels = value.pixels ?? previewPixels(value.result, 256);
    const image = context.createImageData(256, 256);
    image.data.set(pixels);
    context.putImageData(image, 0, 0);
    status.textContent = `${value.result?.width ?? value.width} × ${value.result?.height ?? value.height}`;
  }
}
