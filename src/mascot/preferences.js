// Device-local preference; shared by the mascot and Settings.
export const MASCOT_KEY = 'terraforge-hannes-mascot-enabled-v1';
export function mascotEnabled(storage) {
  try { return (storage ?? globalThis.localStorage)?.getItem(MASCOT_KEY) !== 'false'; } catch { return true; }
}
