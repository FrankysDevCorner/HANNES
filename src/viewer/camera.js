/** Orbit camera and its pointer/wheel controls. */
import { append3DSculpt, begin3DSculpt, end3DSculpt, beginCraterPlacement, craterPlacementTarget, cancelCraterPlacement, placeCraterAt } from "../editor/editor.js";
import { $ } from "../shared/dom.js";
import { sculptSettings, terrainPoint, updateBrushCursor, updateCraterCursor, syncCraterToolbar } from "./sculpt-brush.js";
import { bindTerrainPlacementControls } from "./terrain-placement.js";
import { orbit, pointerState, view } from "./state.js";

// Screen-space pan keeps the world-space orbit pivot fixed at the terrain center.
// Unlike changing orbit.target, a projection offset does not move the rotation axis.
const panPixels = { x: 0, y: 0 };

export function syncCameraPanProjection() {
  if (!view.camera || !view.renderer) return;
  const canvas = view.renderer.domElement;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  if (panPixels.x === 0 && panPixels.y === 0) {
    view.camera.clearViewOffset();
  } else {
    // Positive pan moves the terrain right/down in the canvas.
    view.camera.setViewOffset(width, height, -panPixels.x, -panPixels.y, width, height);
  }
}

function updateCamera() {
  const horizontal = orbit.radius * Math.cos(orbit.elevation);
  view.camera.position.set(
    orbit.target.x + horizontal * Math.sin(orbit.azimuth),
    orbit.target.y + orbit.radius * Math.sin(orbit.elevation),
    orbit.target.z + horizontal * Math.cos(orbit.azimuth),
  );
  view.camera.lookAt(orbit.target);
}

export function resetCamera() {
  orbit.azimuth = 0.738;
  orbit.elevation = 0.54;
  orbit.radius = 3.4;
  orbit.target.set(0, 0, 0);
  panPixels.x = 0;
  panPixels.y = 0;
  updateCamera();
  syncCameraPanProjection();
}

// Optional plan-like view for drawing selection polygons on steep terrain.
export function topTerrainView() {
  if(!view.camera || !view.renderer)return;
  orbit.azimuth=0;
  orbit.elevation=Math.PI/2-.001;
  orbit.radius=3.8*Math.max(1,1/view.camera.aspect);
  orbit.target.set(0,0,0);
  panPixels.x=0;
  panPixels.y=0;
  updateCamera();
  syncCameraPanProjection();
}
let globalControlsBound = false;
export function initCameraControls() {
  const canvas = view.renderer.domElement;
  bindTerrainPlacementControls(canvas);
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  canvas.addEventListener("pointerdown", (event) => {
    if (view.mesh?.userData.planetMaterial && craterPlacementTarget()) return;
    if (event.button === 0 && craterPlacementTarget()) {
      event.preventDefault();
      placeCraterAt(terrainPoint(event));
      updateBrushCursor(null);
      return;
    }
    if (event.button !== 0 && event.button !== 2) return;
    if (event.button === 0 && $("terrain-sculpt-enable").checked) {
      const point = terrainPoint(event);
      if (!point || !begin3DSculpt()) return;
      event.preventDefault();
      pointerState.active = true;
      pointerState.sculpt = true;
      pointerState.last = point;
      canvas.setPointerCapture(event.pointerId);
      append3DSculpt(point, sculptSettings());
      updateBrushCursor(point);
      return;
    }
    pointerState.active = true;
    pointerState.sculpt = false;
    pointerState.button = event.button;
    pointerState.x = event.clientX;
    pointerState.y = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (pointerState.sculpt) {
      const point = terrainPoint(event);
      if (!point) return;
      const previous = pointerState.last ?? point;
      const spacing = Math.max(0.003, Math.min(0.5, sculptSettings().radius || 0.055) * 0.35);
      const dx = view.mesh?.userData.planetMaterial
        ? Math.min(Math.abs(point.x - previous.x), 1 - Math.abs(point.x - previous.x))
        : point.x - previous.x;
      const distance = Math.hypot(dx, point.y - previous.y);
      const steps = Math.min(200, Math.max(1, Math.ceil(distance / spacing)));
      for (let i = 1; i <= steps; i++)
        append3DSculpt(
          {
            x: view.mesh?.userData.planetMaterial
              ? ((previous.x + (point.x - previous.x > 0.5 ? point.x - previous.x - 1 : point.x - previous.x < -0.5 ? point.x - previous.x + 1 : point.x - previous.x) * i / steps) + 1) % 1
              : previous.x + ((point.x - previous.x) * i) / steps,
            y: previous.y + ((point.y - previous.y) * i) / steps,
          },
          sculptSettings(),
        );
      pointerState.last = point;
      updateBrushCursor(point);
      return;
    }
    if (!pointerState.active) {
      if (craterPlacementTarget()) updateCraterCursor(terrainPoint(event));
      else updateBrushCursor(terrainPoint(event));
      return;
    }
    const dx = event.clientX - pointerState.x,
      dy = event.clientY - pointerState.y;
    pointerState.x = event.clientX;
    pointerState.y = event.clientY;
    if (pointerState.button === 2) {
      panPixels.x += dx;
      panPixels.y += dy;
      syncCameraPanProjection();
    } else {
      orbit.azimuth -= dx * 0.008;
      orbit.elevation = Math.max(-1.4, Math.min(1.4, orbit.elevation + dy * 0.008));
    }
    updateCamera();
  });
  const stop = () => {
    if (pointerState.sculpt) end3DSculpt();
    pointerState.active = false;
    pointerState.sculpt = false;
    pointerState.last = null;
  };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
  canvas.addEventListener("lostpointercapture", stop);
  canvas.addEventListener("pointerleave", () => {
    if (!pointerState.sculpt) { updateBrushCursor(null); updateCraterCursor(null); }
  });
  if (!globalControlsBound) {
  globalControlsBound = true;
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && craterPlacementTarget()) { cancelCraterPlacement(); updateCraterCursor(null); }
  });
  window.addEventListener("hannes:crater-placement", () => {
    if (craterPlacementTarget()) { $("terrain-sculpt-enable").checked = false; updateBrushCursor(null); }
    else updateCraterCursor(null);
    syncCraterToolbar();
    if (view.renderer) view.renderer.domElement.style.cursor = craterPlacementTarget() ? "crosshair" : "grab";
  });
  $("terrain-crater-enable").addEventListener("change", () => {
    if ($("terrain-crater-enable").checked) {
      const nodeId = $("terrain-crater-controls").dataset.nodeId;
      if (!nodeId || !beginCraterPlacement(nodeId)) $("terrain-crater-enable").checked = false;
    } else cancelCraterPlacement();
    updateCraterCursor(null);
  });
  $("terrain-sculpt-enable").addEventListener("change", () => {
    if ($("terrain-sculpt-enable").checked && craterPlacementTarget()) cancelCraterPlacement();
    if (!$("terrain-sculpt-enable").checked) updateBrushCursor(null);
    if (view.renderer) view.renderer.domElement.style.cursor = $("terrain-sculpt-enable").checked ? "crosshair" : "grab";
  });
  }
  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      orbit.radius = Math.max(0.22, Math.min(20, orbit.radius * Math.exp(event.deltaY * 0.001)));
      updateCamera();
    },
    { passive: false },
  );
}
