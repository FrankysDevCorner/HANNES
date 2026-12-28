import { isPreviewTarget } from '../../../engine/core/graph.js';

// The menu and dialog use the same capability rules. Choosing a mode may
// evaluate previews, but never starts a download until Export is confirmed.
export const EXPORT_MODES = Object.freeze({
  maps: 'Terrain maps (ZIP)',
  simple: 'Heightmap / color texture',
  godot: 'Godot Terrain (.glb)',
  world: 'Game Source (.world.zip)',
  outputs: 'All outputs (ZIP)',
  preset: 'Material preset (ZIP)',
});

export function nodeExportModes(node, definition) {
  if (!node) return [];
  const modes = [];
  if (node.type === 'terrain-output-simple') modes.push('simple');
  else if (isPreviewTarget(node) && node.type !== 'seamless-terrain-output') modes.push('maps');
  if (isPreviewTarget(node)) modes.push('godot', 'world');
  if (isPreviewTarget(node) || definition?.outputs?.length) modes.push('outputs');
  if (['height-material-layers', 'pbr-material-layers'].includes(node.type)) modes.push('preset');
  // Seamless Output historically defaulted to its tile/mosaic ZIP.
  if (node.type === 'seamless-terrain-output') return ['outputs', 'godot'];
  return modes;
}
