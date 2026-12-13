// Only migrate known settings. Never interpret project data or rewrite user strings.
const previousKeys = new Map([
  ["hannes-academy-progress-v1", "terraforge-academy-progress-v1"],
  ["hannes-benchmark-history-v1", "terraforge-benchmark-history-v1"],
  ["hannes-default-terrain-resolution-v1", "terraforge-default-terrain-resolution-v1"],
  ["hannes-dock-tree-v1", "terraforge-dock-tree-v1"],
  ["hannes-evaluation-cache-mib-v1", "terraforge-evaluation-cache-mib-v1"],
  ["hannes-mascot-enabled-v1", "terraforge-hannes-mascot-enabled-v1"],
  ["hannes-mascot-position-v1", "terraforge-hannes-mascot-position-v1"],
  ["hannes-mascot-workspace-visible-v1", "terraforge-hannes-mascot-workspace-visible-v1"],
  ["hannes-node-help-mode-v1", "terraforge-hannes-node-help-mode-v1"],
  ["hannes-personality-v1", "terraforge-hannes-personality-v1"],
  ["hannes-voice-v1", "terraforge-hannes-voice-v1"],
  ["hannes-walking-v1", "terraforge-hannes-walking-v1"],
  ["hannes-library-rail-collapsed", "terraforge-library-rail-collapsed"],
  ["hannes-node-favorites-v1", "terraforge-node-favorites-v1"],
  ["hannes-node-handbook-geometry-v1", "terraforge-node-handbook-geometry-v1"],
  ["hannes-node-library-v1", "terraforge-node-library-v1"],
  ["hannes-performance-button-v1", "terraforge-performance-button-v1"],
  ["hannes-templates-v1", "terraforge-templates-v1"],
  ["hannes-ui-scale-v1", "terraforge-ui-scale-v1"],
  ["hannes-workspace-v1", "terraforge-workspace-v1"],
  ["hannes.script-library.v1", "terraforge.script-library.v1"],
]);

function previousKey(key) {
  return previousKeys.get(key) ??
    (key.startsWith("hannes-panel-tab-v1:") ? key.replace(/^hannes-/, "terraforge-") : null);
}

// Reads remain side-effect free, including when a migration failed at quota.
export function readSetting(storage, key) {
  const current = storage?.getItem(key);
  if (current != null || !storage) return current;
  const previous = previousKey(key);
  return previous ? storage.getItem(previous) : current;
}

export function migrateSettings(storage) {
  const keys = [...previousKeys.keys()];
  try {
    storage ??= globalThis.localStorage;
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith("terraforge-panel-tab-v1:")) keys.push(key.replace(/^terraforge-/, "hannes-"));
    }
  } catch {
    return; // Local storage is disabled.
  }
  for (const key of keys) {
    try {
      if (storage.getItem(key) != null) continue;
      const previous = previousKey(key);
      const saved = storage.getItem(previous);
      if (saved == null) continue;
      storage.setItem(key, saved);
      if (storage.getItem(key) === saved) storage.removeItem(previous);
    } catch {
      // Preserve the original and continue migrating the remaining keys.
    }
  }
}
