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
  $("terrain-recover").addEventListener("click", () => { recoveryAttempts = 0; recoverRenderer(true); });
  recoverRenderer(false);
  new ResizeObserver(resize).observe($("three"));
  setInterval(() => {
    if (!panelVisible()) return;
    if ((!view.renderer || contextLost || view.renderer.getContext().isContextLost() || failed) && recoveryAttempts < 2 && performance.now() - lastRecovery > 3000) recoverRenderer(false);
    else syncRenderLoop();
  }, 1000);
  resize();
  // Render only while the preview is actually on screen and the tab is active.
  // IntersectionObserver also catches dock panels hidden via CSS.
  const preview = $("three");
  const observer = new IntersectionObserver(entries => {
    previewVisible = entries[0]?.isIntersecting ?? false;
    syncRenderLoop();
  });
  observer.observe(preview);
  document.addEventListener("visibilitychange", () => { resize(); syncRenderLoop(); });
  window.addEventListener("pageshow", resize);
  syncRenderLoop();
}

export function resize() {
  if (!view.renderer || contextLost) return;
  const w = $("three").clientWidth;
  const h = $("three").clientHeight;
  if (w < 1 || h < 1) { syncRenderLoop(); return; }
  view.renderer.setSize(w, h, false);
  view.camera.aspect = w / h;
  view.camera.updateProjectionMatrix();
  syncCameraPanProjection();
  syncRenderLoop();
}

let previewVisible = true;
let failed = false, recoveryAttempts = 0, lastRecovery = -Infinity;
function recoverRenderer(manual) {
  lastRecovery = performance.now(); recoveryAttempts++;
  if (renderFrame) cancelAnimationFrame(renderFrame);
  renderFrame = 0;
  const old = view.renderer;
  view.renderer = undefined;
  if (old) {
    old.domElement.remove();
    try { old.dispose(); old.forceContextLoss(); } catch (error) { console.warn("Renderer disposal", error); }
  }
  try {
    const renderer = new THREE.WebGLRenderer({antialias:true});
    view.renderer = renderer;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const canvas = renderer.domElement;
    $("three").appendChild(canvas);
    canvas.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      if (view.renderer !== renderer) return;
      contextLost = true; report("WebGL context lost. Recovering preview…"); syncRenderLoop();
    });
    canvas.addEventListener("webglcontextrestored", () => {
      if (view.renderer !== renderer) return;
      contextLost = false; failed = false; resize();
    });
    contextLost = false; failed = false;
    initCameraControls();
    if (manual) resetCamera();
    resize(); syncRenderLoop();
  } catch (error) {
    failed = true; report(`3D Preview unavailable: ${error.message || error}. Use Restart preview to retry.`);
  }
}
function panelVisible() {
  const panel = $("three");
  const r = panel.getBoundingClientRect();
  return !document.hidden && r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
}
let contextLost = false;
let lastError = "";
function report(message) {
  const preview = $("three");
  let status = document.getElementById("viewer-render-status");
  if (!status) {
    status = document.createElement("p");
    status.id = "viewer-render-status";
    status.className = "preview-guidance";
    status.style.zIndex = "5";
    status.setAttribute("role", "status");
    preview.appendChild(status);
  }
  status.textContent = message;
  status.hidden = !message;
  if (message && message !== lastError) console.warn("3D Preview:", message);
  lastError = message;
}
function canRender() {
  const panel = $("three");
  return !!view.renderer && !contextLost && !failed && panelVisible() && panel.clientWidth > 0 && panel.clientHeight > 0;
}
let renderFrame = 0;

function syncRenderLoop() {
  const active = canRender();
  if (!active) {
    if (renderFrame) cancelAnimationFrame(renderFrame);
    renderFrame = 0;
  } else if (!renderFrame) {
    renderFrame = requestAnimationFrame(animate);
  }
}

function animate() {
  renderFrame = 0;
  if (!canRender()) return;
  try {
  if (view.mesh && $("terrain-spin").checked && !$("terrain-sculpt-enable").checked && !craterPlacementTarget())
    view.mesh.rotation.y += 0.0015;
  view.renderer.render(view.scene, view.camera);
  if (lastError) report("");
  recoveryAttempts = 0;
  } catch (error) {
    report(`3D Preview rendering failed: ${error.message || error}`);
    failed = true;
    console.error("3D Preview render failure", error);
    return;
  }
  try { samplePerformanceFrame(performance.now()); }
  catch (error) { console.warn("Viewer telemetry unavailable", error); }
  renderFrame = requestAnimationFrame(animate);
}
