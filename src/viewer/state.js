/** Shared state of the 3D viewer. */
import * as THREE from "../../vendor/three-0.160.0/three.module.js";

export const orbit = {
  azimuth: 0.738,
  elevation: 0.54,
  radius: 3.4,
  target: new THREE.Vector3(0, 0, 0),
};
export const pointerState = { active: false, x: 0, y: 0, button: 0, sculpt: false, last: null };
export const sculptRaycaster = new THREE.Raycaster();
export const sculptPointer = new THREE.Vector2();
export const materialImageCache = new Map();
// Baked PBR textures preserve the exact material-weight model and allow the
// standard Three.js lighting shader to evaluate normal/roughness PER PIXEL.
// No terrain vertex normals are overwritten; mesh resolution controls geometry
// only, while texture resolution controls surface detail.
export const terrainPbrTextures = [];

/** Mutable 3D-view state shared across the viewer modules (was module-level `let` variables). */
export const view = {
  renderer: undefined,
  scene: undefined,
  camera: undefined,
  mesh: undefined,
  geometry: undefined,
  material: undefined,
  sun: undefined,
  brushCursor: null,
  heightmap: null,
  // An explicit user selection takes precedence until the active material workflow changes.
  materialWorkflowActive: false,
  materialModeManuallySelected: false,
};
