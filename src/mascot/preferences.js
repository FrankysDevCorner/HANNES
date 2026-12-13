import { readSetting } from "../shared/storage-migration.js";
// Device-local preference; shared by the mascot and Settings.
export const MASCOT_KEY = 'hannes-mascot-enabled-v1';
export function mascotEnabled(storage) {
  try { return readSetting(storage ?? globalThis.localStorage, MASCOT_KEY) !== 'false'; } catch { return true; }
}
