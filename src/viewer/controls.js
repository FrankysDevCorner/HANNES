/** Event bindings of the 3D view controls (material, sun, amplitude, camera reset). */
import { syncTerrainCutaway } from "./meshes/terrain-cutaway.js";
import { syncTerrainWater } from "./meshes/terrain-water.js";
import { $ } from "../shared/dom.js";
import { resetCamera, topTerrainView } from "./camera.js";
import { view } from "./state.js";
import { applyTerrainMaterial } from "./materials/terrain-material.js";
import { buildTerrain } from "./meshes/terrain-mesh.js";
import { buildPlanet } from "./meshes/planet-mesh.js";
import { populatePreviewModeSelect } from "../shared/preview-modes.js";

export function bindViewerControls() {
  populatePreviewModeSelect($("terrain-material"));
  $("terrain-material").addEventListener("change", () => {
    view.materialModeManuallySelected = true;
    if (view.heightmap && !view.heightmap.metadata?.spherical) applyTerrainMaterial(view.heightmap);
  });
  $("terrain-water").addEventListener("change",()=>syncTerrainWater($("terrain-water"),view.heightmap,view.mesh,Number($("amplitude").value)));
  $("terrain-cutaway").addEventListener("change", () => syncTerrainCutaway($("terrain-cutaway")));
  $("terrain-reset").addEventListener("click", () => {
    resetCamera();
    if (view.mesh) view.mesh.rotation.y = 0;
  });
  $("terrain-top-view").addEventListener("click",topTerrainView);
  $("terrain-sun").addEventListener(
    "input",
    () => (view.sun.intensity = Number($("terrain-sun").value)),
  );
  $("amplitude").addEventListener("input", () => {
    if (view.heightmap) {
      if (view.heightmap.metadata?.spherical) buildPlanet(view.heightmap);
      else buildTerrain(view.heightmap, Number($("amplitude").value));
    }
  });
}
