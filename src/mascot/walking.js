import { readSetting } from "../shared/storage-migration.js";
export const WALK_KEY = 'hannes-walking-v1';
export function walkingEnabled(storage) {
  try { return readSetting(storage ?? globalThis.localStorage, WALK_KEY) === 'true'; } catch { return false; }
}
export function walkingPlan(x, y, returning = false) {
  return { duration: Math.max(250, Math.min(2400, Math.hypot(x,y) / (returning ? .32 : .58))), facing: x < 0 ? 'left' : 'right' };
}
