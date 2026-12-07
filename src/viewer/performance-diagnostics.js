import { monitorOpen, recordViewer } from "../editor/evaluation/performance/task-monitor.js";
// Sample viewer statistics only while the task monitor is open.
import { materialImageCache, view } from './state.js';
let lastUpdate = 0, frames = 0, elapsed = 0, lastFrame = 0;
export function initializePerformanceDiagnostics() {
  lastUpdate = frames = elapsed = lastFrame = 0;
}
export function samplePerformanceFrame(now) {
  if (!monitorOpen()) { lastFrame = 0; frames = 0; elapsed = 0; lastUpdate = 0; return; }
  if (lastFrame) { elapsed += Math.min(1000, now - lastFrame); frames++; }
  lastFrame = now;
  if (now - lastUpdate < 1000) return;
  let decoded = 0, pending = 0, decodedBytes = 0;
  for (const entry of materialImageCache.values()) {
    if (entry?.pixels) { decoded++; decodedBytes += entry.pixels.byteLength ?? entry.pixels.length; }
    else pending++;
  }
  const info = view.renderer?.info;
  recordViewer({fps: elapsed > 0 ? frames * 1000 / elapsed : null, calls:info?.render?.calls, textures:info?.memory?.textures, geometries:info?.memory?.geometries, decoded, decodedBytes, pending, time:Date.now()});
  lastUpdate = now; frames = 0; elapsed = 0;
}
