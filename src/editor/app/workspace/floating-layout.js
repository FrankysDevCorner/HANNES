import { DOCK_PANELS } from './dock-layout.js';

const clampFloat = (n, min, max) => Math.max(min, Math.min(max, n));
export const FLOAT_MIN_WIDTH = 300;
export const FLOAT_MIN_HEIGHT = 220;

// Coordinates are unscaled workspace CSS pixels, never screen pixels.
export function normalizeFloatingPanels(value) {
  const result = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const [id, rect] of Object.entries(value)) {
    if (!DOCK_PANELS.includes(id) || !rect || !['x','y','width','height'].every(k => Number.isFinite(rect[k]))) continue;
    if (rect.width <= 0 || rect.height <= 0) continue;
    result[id] = { x: Math.max(0, rect.x), y: Math.max(0, rect.y), width: Math.max(FLOAT_MIN_WIDTH, rect.width), height: Math.max(FLOAT_MIN_HEIGHT, rect.height) };
  }
  return result;
}

export function clampFloatingRect(rect, bounds) {
  const width = clampFloat(rect.width, Math.min(FLOAT_MIN_WIDTH, bounds.width), bounds.width);
  const height = clampFloat(rect.height, Math.min(FLOAT_MIN_HEIGHT, bounds.height), bounds.height);
  return { x: clampFloat(rect.x, bounds.x, bounds.x + bounds.width - width), y: clampFloat(rect.y, bounds.y, bounds.y + bounds.height - height), width, height };
}

export function initialFloatingRect(rect, bounds) {
  const width = clampFloat(rect.width, 420, 800), height = clampFloat(rect.height, 320, 620);
  return clampFloatingRect({ x: rect.x + (rect.width - width) / 2, y: rect.y + (rect.height - height) / 2, width, height }, bounds);
}

export function moveFloatingRect(rect, dx, dy, bounds, edges = '') {
  if (!edges) return clampFloatingRect({ ...rect, x: rect.x + dx, y: rect.y + dy }, bounds);
  let { x, y, width, height } = rect;
  const right = x + width, bottom = y + height;
  const minW = Math.min(FLOAT_MIN_WIDTH, bounds.width), minH = Math.min(FLOAT_MIN_HEIGHT, bounds.height);
  if (edges.includes('e')) width = clampFloat(width + dx, minW, bounds.x + bounds.width - x);
  if (edges.includes('s')) height = clampFloat(height + dy, minH, bounds.y + bounds.height - y);
  if (edges.includes('w')) { x = clampFloat(x + dx, bounds.x, right - minW); width = right - x; }
  if (edges.includes('n')) { y = clampFloat(y + dy, bounds.y, bottom - minH); height = bottom - y; }
  return clampFloatingRect({ x, y, width, height }, bounds);
}
