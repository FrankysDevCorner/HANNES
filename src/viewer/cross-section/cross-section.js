/** Interactive heightmap transect. Reads the active preview, never mutates terrain. */
import { view } from '../state.js';

import { sampleCrossSection } from "./cross-section-sampling.js";

let start = [0.1, 0.5], end = [0.9, 0.5], pending = false;
const $ = (id) => document.getElementById(id);
function draw() {
  const map = view.heightmap, overview = $('cross-section-map'), profile = $('cross-section-profile');
  if (!overview || !profile) return;
  const oc = overview.getContext('2d'), pc = profile.getContext('2d');
  oc.clearRect(0, 0, overview.width, overview.height);
  pc.clearRect(0, 0, profile.width, profile.height);
  if (!map?.data || map.data.length !== map.width * map.height) {
    $('cross-section-status').textContent = 'Select a terrain output to inspect.';
    return;
  }
  const w = overview.width, h = overview.height;
  const image = oc.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ix = Math.min(map.width - 1, Math.floor(x / w * map.width));
    const iy = Math.min(map.height - 1, Math.floor(y / h * map.height));
    const v = Math.max(0, Math.min(255, Math.round((map.data[iy * map.width + ix] || 0) * 255)));
    const p = (y * w + x) * 4;
    image.data[p] = image.data[p + 1] = image.data[p + 2] = v;
    image.data[p + 3] = 255;
  }
  oc.putImageData(image, 0, 0);
  oc.strokeStyle = '#ffb66e'; oc.lineWidth = 2;
  oc.beginPath(); oc.moveTo(start[0] * w, start[1] * h); oc.lineTo(end[0] * w, end[1] * h); oc.stroke();
  for (const point of [start, end]) {
    oc.beginPath(); oc.arc(point[0] * w, point[1] * h, 4, 0, Math.PI * 2);
    oc.fillStyle = '#ffb66e'; oc.fill();
  }
  const values = sampleCrossSection(map, start, end, profile.width);
  const min = Math.min(...values), max = Math.max(...values), span = Math.max(max - min, 1e-9);
  pc.strokeStyle = '#8dc7a3'; pc.lineWidth = 2; pc.beginPath();
  values.forEach((value, i) => {
    const y = 10 + (1 - (value - min) / span) * (profile.height - 20);
    if (i === 0) pc.moveTo(i, y); else pc.lineTo(i, y);
  });
  pc.stroke();
  $('cross-section-status').textContent = `Range ${min.toFixed(3)} – ${max.toFixed(3)} · ${map.width} × ${map.height} · normalized height`;
}
export function refreshCrossSection() { draw(); }
export function initializeCrossSection() {
  const canvas = $('cross-section-map');
  if (!canvas) return;
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const point = [Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
                   Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))];
    if (!pending) start = point; else end = point;
    pending = !pending;
    $('cross-section-instruction').textContent = pending ? 'Click the end point' : 'Click the start point';
    draw();
  });
  $('cross-section-reset').addEventListener('click', () => {
    start = [0.1, 0.5]; end = [0.9, 0.5]; pending = false;
    $('cross-section-instruction').textContent = 'Click the start point'; draw();
  });
  draw();
}
