/** Builds the terrain mesh from a heightmap. */
import { $ } from "../../shared/dom.js";
import { disposeTerrainCutaway, syncTerrainCutaway } from "./terrain-cutaway.js";
import { disposeTerrainWater, syncTerrainWater } from "./terrain-water.js";
import { view } from "../state.js";
import { previewElevation } from "../field-preview.js";
import { applyTerrainMaterial } from "../materials/terrain-material.js";
import * as THREE from "../../../vendor/three-0.160.0/three.module.js";

export function buildTerrain(heightmapData, amplitude) {
  const n = heightmapData.width;
  if (view.brushCursor) view.brushCursor.visible = false;
  if (view.mesh) {
    disposeTerrainCutaway();
    disposeTerrainWater();
    view.scene.remove(view.mesh);
    view.geometry.dispose();
    if (view.mesh.userData.planetMaterial) view.mesh.material.dispose();
  }

  const cells = heightmapData.metadata?.lowPolyCells;
  const lowPoly = Number.isInteger(cells) && cells >= 4 && cells <= 64;
  view.geometry = new THREE.PlaneGeometry(
    2,
    2,
    Math.max(1, Math.min(n - 1, lowPoly ? cells : 1024)),
    Math.max(1, Math.min(heightmapData.height - 1, lowPoly ? cells : 1024)),
  );
  view.geometry.rotateX(-Math.PI / 2);
  const positions = view.geometry.attributes.position;

  for (let i = 0; i < positions.count; i++) {
    const x = Math.min(n - 1, Math.floor((positions.getX(i) + 1) * 0.5 * n));
    const z = Math.min(
      heightmapData.height - 1,
      Math.floor((positions.getZ(i) + 1) * 0.5 * heightmapData.height),
    );
    const sample = heightmapData.data[z * heightmapData.width + x];
    positions.setY(i, previewElevation(sample, amplitude, heightmapData));
  }

  // applyTerrainMaterial computes normals after geometry updates.
  // Avoid doing the same expensive pass twice per mesh rebuild.
  applyTerrainMaterial(heightmapData);
  view.mesh = new THREE.Mesh(view.geometry, view.material);
  view.scene.add(view.mesh);
  syncTerrainCutaway($("terrain-cutaway"), heightmapData);
  syncTerrainWater($("terrain-water"),heightmapData,view.mesh,amplitude);
}
