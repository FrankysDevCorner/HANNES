/** Three.js scene setup, resizing and the render loop. */
import { $ } from "../shared/dom.js";
import { craterPlacementTarget } from "../editor/editor.js";
import { initCameraControls, resetCamera, syncCameraPanProjection } from "./camera.js";
import { view } from "./state.js";
import { samplePerformanceFrame } from "./performance-diagnostics.js";
import * as THREE from "../../vendor/three-0.160.0/three.module.js";

export function init3D() {
  view.scene = new THREE.Scene();
  view.scene.background = new THREE.Color(0x101820);
  view.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  resetCamera();
  view.renderer = new THREE.WebGLRenderer({ antialias: true });
  view.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  $("three").appendChild(view.renderer.domElement);
  view.scene.add(new THREE.HemisphereLight(0xddeeff, 0x34402f, 2));
  view.sun = new THREE.DirectionalLight(0xffffff, 2.2);
  view.sun.position.set(-2, 5, 3);
  view.scene.add(view.sun);
  view.material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
    flatShading: false,
  });
  // PBR material properties are now sampled by the GPU per fragment.
  // Generated color, normal and roughness maps share the same material weights.
  view.material.vertexColors = false;
  view.material.normalScale = new THREE.Vector2(1, 1);
  initCameraControls();
  new ResizeObserver(resize).observe($("three"));
  resize();
  // Render only while the preview is actually on screen and the tab is active.
  // IntersectionObserver also catches dock panels hidden via CSS.
  const preview = $("three");
  const observer = new IntersectionObserver(entries => {
    previewVisible = entries[0]?.isIntersecting ?? false;
    syncRenderLoop();
  });
  observer.observe(preview);
  document.addEventListener("visibilitychange", syncRenderLoop);
}

export function resize() {
  if (!view.renderer) return;
  const w = $("three").clientWidth;
  const h = $("three").clientHeight;
  if (w < 1 || h < 1) return;
  view.renderer.setSize(w, h, false);
  view.camera.aspect = w / h;
  view.camera.updateProjectionMatrix();
  syncCameraPanProjection();
}

let previewVisible = false;
let renderFrame = 0;

function syncRenderLoop() {
  const active = previewVisible && !document.hidden;
  if (!active) {
    if (renderFrame) cancelAnimationFrame(renderFrame);
    renderFrame = 0;
  } else if (!renderFrame) {
    renderFrame = requestAnimationFrame(animate);
  }
}

function animate() {
  renderFrame = 0;
  if (!previewVisible || document.hidden) return;
  if (view.mesh && $("terrain-spin").checked && !$("terrain-sculpt-enable").checked && !craterPlacementTarget())
    view.mesh.rotation.y += 0.0015;
  view.renderer.render(view.scene, view.camera);
  try { samplePerformanceFrame(performance.now()); }
  catch (error) { console.warn("Viewer telemetry unavailable", error); }
  renderFrame = requestAnimationFrame(animate);
}
