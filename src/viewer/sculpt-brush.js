import { refreshVegetationControls } from "../editor/properties/terrain/vegetation-controls.js";
import { instanceKey, terrainScope, localTerrainNode } from "../editor/app/terrain-scope.js";
import { hasTerrainInput, terrainTools } from "./tool-context.js";
import { cancelCraterPlacement } from "../editor/app/crater-placement.js";
/** 3D sculpt brush: pointer-to-terrain picking, brush cursor and the sculpt toolbar. */
import { get3DSculptAvailability, craterPlacementRadius, craterPlacementTarget } from "../editor/editor.js";
import { refreshGraphView, restoreMainPreview } from "../editor/evaluation/evaluate.js";
import { $ } from "../shared/dom.js";
import { editorState } from "../editor/app/state.js";
import { sculptPointer, sculptRaycaster, view } from "./state.js";
import * as THREE from "../../vendor/three-0.160.0/three.module.js";

export function terrainPoint(event) {
  if (!view.mesh || !view.heightmap) return null;
  const rect = view.renderer.domElement.getBoundingClientRect();
  sculptPointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  sculptRaycaster.setFromCamera(sculptPointer, view.camera);
  const hit = sculptRaycaster.intersectObject(view.mesh, false)[0];
  if (!hit) return null;
  if (view.mesh.userData.planetMaterial && hit.uv) {
    return { x: ((hit.uv.x % 1) + 1) % 1, y: 1 - hit.uv.y, world: hit.point };
  }
  const local = view.mesh.worldToLocal(hit.point.clone());
  return {
    x: Math.max(0, Math.min(1, (local.x + 1) / 2)),
    y: Math.max(0, Math.min(1, (local.z + 1) / 2)),
    world: hit.point,
  };
}

// Keep the 3D toolbar contextual; the Library and node properties remain unchanged.
export function syncCraterToolbar() {
  const node = localTerrainNode();
  const visible = node?.type === "crater-stamp";
  const scope = visible && terrainScope();
  const key = visible && instanceKey(node.id);
  const compiled = visible && scope.byId.get(key);
  const available = Boolean(compiled && !scope.locked.has(key) && hasTerrainInput(scope.graph,compiled) &&
    terrainTools(scope.graph,key,editorState.selectedMainOutputId).includes(compiled));
  if (!available && craterPlacementTarget()) cancelCraterPlacement();
  $("terrain-crater-controls").hidden = !visible;
  $("terrain-crater-enable").disabled = !available;
  $("terrain-crater-controls").dataset.nodeId = available ? node.id : "";
  $("terrain-crater-enable").checked = available && craterPlacementTarget() === node.id;
  $("terrain-crater-enable").title = $("terrain-crater-enable").closest("label").dataset.toolLabel || "Click terrain repeatedly to reposition the crater; uncheck or press Escape to finish.";
}

export function syncSculptToolbar(state = get3DSculptAvailability()) {
  syncCraterToolbar();
  const controls = $("terrain-sculpt-controls");
  const toggle = $("terrain-sculpt-enable");
  if (toggle.checked && toggle.dataset.layer !== state.selectedId) {
    toggle.checked = false;
    updateBrushCursor(null);
  }
  toggle.dataset.layer = state.selectedId ?? "";
  const mode = $("terrain-sculpt-mode");
  const target = state.available ? state.painter : null;
  if (editorState.brushEdit && (editorState.brushEdit !== target || editorState.brushMask !== state.mask)) {
    stopPainting();
  }
  if (target && editorState.brushEdit !== target) toggle.checked = false;
  const mask = !!target && state.mask;
  const vegetation=target?.type==="vegetation";
  const modeKey=vegetation?"vegetation":String(mask);
  if (mode.dataset.mask !== modeKey) {
    const options = vegetation ? ["paint","erase"] : mask ? ["paint","erase","smooth"] : ["raise","lower","flatten","smooth"];
    mode.replaceChildren(...options.map(v => new Option(v[0].toUpperCase()+v.slice(1),v)));
    mode.dataset.mask = modeKey;
    $("terrain-sculpt-strength").value = vegetation ? "1" : mask ? "0.5" : "0.045";
  }
  const label = vegetation ? "Paint vegetation in 3D" : state.painter ? state.mask ? "Paint mask in 3D" : "Paint field in 3D" : "Sculpt in 3D";
  toggle.setAttribute("aria-label",label);
  toggle.closest("label").title = label;
  const selectedBrush = state.painter || localTerrainNode()?.type === "sculpt-layer";
  $("view-brush").hidden = !selectedBrush;
  toggle.disabled = !state.available;
  controls.hidden = !state.available;
  if (!state.available) {
    $("terrain-sculpt-enable").checked = false;
    if (view.brushCursor) view.brushCursor.visible = false;
  }
  if (view.renderer) {
    view.renderer.domElement.style.cursor =
      state.available && $("terrain-sculpt-enable").checked ? "crosshair" : "grab";
  }
  if(state.painter?.type==="vegetation")refreshVegetationControls(state.painter,state.available);
  const checkbox = $("terrain-sculpt-enable");
  checkbox.title = state.painter ? label :
    state.count > 1 && !state.selectedId
      ? "Select a Sculpt Layer node to choose which layer to paint."
      : "Paint directly onto the terrain using the active Sculpt Layer.";
}

export function sculptSettings() {
  return {
    mode: $("terrain-sculpt-mode").value,
    radius: Number($("terrain-sculpt-radius").value),
    strength: Number($("terrain-sculpt-strength").value),
  };
}

export function updateBrushCursor(point) {
  if (!point || !$("terrain-sculpt-enable").checked || !view.mesh) {
    if (view.brushCursor) view.brushCursor.visible = false;
    return;
  }
  const r = Math.max(0.005, Math.min(0.5, sculptSettings().radius || 0.055));
  if (view.mesh.userData.planetMaterial) {
    const verts = [];
    const count = 64;
    // Use the actual raycast hit for the cursor orientation. Reconstructing the
    // center from UV coordinates can drift on displaced spherical geometry.
    const center = view.mesh.worldToLocal(point.world.clone()).normalize();
    const reference = Math.abs(center.y) > 0.95
      ? new THREE.Vector3(1, 0, 0)
      : new THREE.Vector3(0, 1, 0);
    const east = new THREE.Vector3().crossVectors(reference, center).normalize();
    const north = new THREE.Vector3().crossVectors(center, east).normalize();
    const angleRadius = Math.min(Math.PI / 2, r * Math.PI);
    const { width, height, data } = view.heightmap;
    for (let i = 0; i <= count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const tangent = east.clone().multiplyScalar(Math.cos(angle))
        .addScaledVector(north, Math.sin(angle));
      const direction = center.clone().multiplyScalar(Math.cos(angleRadius))
        .addScaledVector(tangent, Math.sin(angleRadius)).normalize();
      const u = ((Math.atan2(-direction.x, direction.z) / (2 * Math.PI)) + 1) % 1;
      const v = Math.acos(Math.max(-1, Math.min(1, direction.y))) / Math.PI;
      const ix = Math.min(width - 1, Math.round(u * (width - 1)));
      const iy = Math.min(height - 1, Math.round(v * (height - 1)));
      const z = data[iy * width + ix];
      const { relief = 0.16, seaLevel = 0.45, ocean = true } = view.mesh.userData.planetSettings || {};
      const surface = 1 + ((ocean ? Math.max(z, seaLevel) : z) - 0.5) * relief + 0.012;
      verts.push(direction.multiplyScalar(surface));
    }
    replaceBrushCursor(verts);
    return;
  }
  const verts = [];
  const count = 48;
  for (let i = 0; i <= count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const x = Math.max(0, Math.min(1, point.x + Math.cos(angle) * r));
    const y = Math.max(0, Math.min(1, point.y + Math.sin(angle) * r));
    const px = x * (view.heightmap.width - 1),
      py = y * (view.heightmap.height - 1);
    const ix = Math.round(px),
      iy = Math.round(py);
    const h = view.heightmap.data[iy * view.heightmap.width + ix];
    verts.push(
      new THREE.Vector3(
        x * 2 - 1,
        (h - 0.5) * Number($("amplitude").value) * 0.8 + 0.012,
        y * 2 - 1,
      ),
    );
  }
  replaceBrushCursor(verts);

}


function replaceBrushCursor(verts) {
  if (view.brushCursor) {
    view.scene.remove(view.brushCursor);
    view.brushCursor.geometry.dispose();
    view.brushCursor.material.dispose();
  }
  view.brushCursor = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(verts),
    new THREE.LineBasicMaterial({ color: 0xffd27b, depthTest: false }),
  );
  view.brushCursor.renderOrder = 5;
  view.brushCursor.rotation.copy(view.mesh.rotation);
  view.brushCursor.visible = true;
  view.scene.add(view.brushCursor);
}

function stopPainting() {
  $("terrain-sculpt-enable").checked = false;
  updateBrushCursor(null);
  if (!editorState.brushEdit) return;
  editorState.brushEdit = null;
  editorState.fieldSample = null;
  const node=localTerrainNode();
  if(node?.type==="vegetation")refreshVegetationControls(node,get3DSculptAvailability().available);
  restoreMainPreview();
}

export function bindSculptBrush() {
  const toggle = $("terrain-sculpt-enable");
  toggle.addEventListener("change", () => {
    if (!toggle.checked) {
      const editing = !!editorState.brushEdit;
      stopPainting();
      if (editing) refreshGraphView("local");
      return;
    }
    const { painter, mask, available } = get3DSculptAvailability();
    if (!painter || !available) return;
    editorState.brushEdit = painter;
    editorState.brushMask = mask;
    if(painter.type==="vegetation")refreshVegetationControls(painter,true);
    refreshGraphView("local");
  });
  $("terrain-sculpt-mode").addEventListener("change",()=>{const n=localTerrainNode();if(n?.type==="vegetation")refreshVegetationControls(n,get3DSculptAvailability().available);});
  window.addEventListener("keydown", e => {
    if (e.key === "Escape" && editorState.brushEdit) { stopPainting(); refreshGraphView("local"); }
  });
  window.addEventListener("hannes:sculpt-availability", (event) =>
    syncSculptToolbar(event.detail),
  );
  window.addEventListener("hannes:crater-placement", syncCraterToolbar);
}

/** Independent crater placement ring; no heightmap mutation. */
export function updateCraterCursor(point) {
  if (view.craterCursor) {
    view.scene.remove(view.craterCursor);
    view.craterCursor.geometry.dispose();
    view.craterCursor.material.dispose();
    view.craterCursor = null;
  }
  if (!point || !view.mesh || !view.heightmap) return;
  const radius = Math.max(0.01, Math.min(1, Number(craterPlacementRadius())));
  const verts = [];
  for (let i = 0; i <= 64; i++) {
    const angle = (i / 64) * Math.PI * 2;
    const x = point.x + Math.cos(angle) * radius;
    const y = point.y + Math.sin(angle) * radius;
    const cx = Math.max(0, Math.min(view.heightmap.width - 1, Math.round(x * (view.heightmap.width - 1))));
    const cy = Math.max(0, Math.min(view.heightmap.height - 1, Math.round(y * (view.heightmap.height - 1))));
    const h = view.heightmap.data[cy * view.heightmap.width + cx];
    verts.push(new THREE.Vector3(x * 2 - 1, (h - 0.5) * Number($("amplitude").value) * 0.8 + 0.014, y * 2 - 1));
  }
  view.craterCursor = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(verts),
    new THREE.LineBasicMaterial({ color: 0x66e0ff, depthTest: false }),
  );
  view.craterCursor.renderOrder = 6;
  view.craterCursor.rotation.copy(view.mesh.rotation);
  view.scene.add(view.craterCursor);
}
