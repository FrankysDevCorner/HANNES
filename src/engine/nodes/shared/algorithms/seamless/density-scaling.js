/**
 * Prepares a graph for continuous Seamless Terrain: the whole terrain is evaluated once on a
 * grid of gridSize × gridSize tiles that share their edge samples (tile size n → g·(n-1)+1).
 *
 * To keep the look of "one tile next to another", feature density grows with the grid:
 *   freq   frequencies / scales / cells per axis  ×g
 *   count  numbers of random features             ×g²
 *   inv    sizes relative to the terrain          ÷g
 * Scene generators (see tile-mosaic.js) instead get one scene per tile via `tileGrid`.
 */
import { getOperation } from "../../../registry.js";

/** [parameter kind, hard limit enforced by the executor]. */
const DENSITY = {
  noise: { scale: ["freq", 1024] },
  "ridged-mountains": { scale: ["freq", 1024] },
  "hex-grid": { cells: ["freq", 128] },
  voronoi: { cells: ["freq", 4096] },
  "tectonic-plates": { plates: ["freq", 4096] },
  dunes: { frequency: ["freq"], irregularity: ["inv"] },
  "radial-waves": { frequency: ["freq"] },
  strata: { layers: ["freq"], warp: ["inv"] },
  "crater-field": { count: ["count", 20000], radius: ["inv"] },
  "fault-lines": { count: ["count", 20000], offset: ["inv"], softness: ["inv"] },
};
/** One self-contained scene per tile. */
const SCENE_GENERATORS = new Set(["alien-terrain", "crystal-landscape", "fjord", "atoll-archipelago", "alluvial-fan", "river-delta", "mesa", "volcano", "island-archipelago", "radial-mask", "shape"]);
/** Per-pixel loops over all features: samples × features must stay affordable. */
const LOOP_COST = { "crater-field": "count", "fault-lines": "count" };
const MAX_LOOP_COST = 3e9;

const factor = { freq: (g) => g, count: (g) => g * g, inv: (g) => 1 / g };

export function scaleGraphForGrid(graph, gridSize, legacyHint = "") {
  return { ...graph, nodes: graph.nodes.map((node) => scaleNode(node, gridSize, legacyHint)) };
}

function scaleNode(node, g, hint) {
  const definition = definitionOf(node.type);
  const resolution = definition?.parameters.find((p) => p.id === "resolution");
  // Explicit independent mask targets must follow the same shared vertex grid
  // when this branch is tiled. The original graph keeps its selected value.
  const parameters = {...node.parameters};
  for (const id of ['maskResolution','outputResolution']) {
    if (parameters[id] == null || parameters[id] === 'Input') continue;
    const size = g * (Number(parameters[id]) - 1) + 1;
    if (size > 4096) throw new RangeError(`Continuous Seamless Terrain needs ${id} ${size}, but its limit is 4096. ${hint}`);
    parameters[id] = String(size);
  }
  if (!resolution) return {...node,parameters};
  const label = node.title?.trim() || node.id;
  const base = node.parameters?.resolution ?? resolution.default;
  if (!Number.isInteger(base) || base < 2) return node; // the node reports its own error
  const size = g * (base - 1) + 1;
  if (resolution.max !== undefined && size > resolution.max)
    throw new RangeError(
      `Continuous Seamless Terrain needs resolution ${size} for "${label}" ` +
        `(${g}×${g} tiles of ${base}), but its limit is ${resolution.max}. ${hint}`,
    );
  parameters.resolution = size;
  if (SCENE_GENERATORS.has(node.type)) parameters.tileGrid = g;
  for (const [id, [kind, limit]] of Object.entries(DENSITY[node.type] ?? {})) {
    const value = node.parameters?.[id] ?? definition.parameters.find((p) => p.id === id)?.default;
    if (!Number.isFinite(value)) continue;
    const scaled = kind === "count" ? Math.round(value * factor.count(g)) : value * factor[kind](g);
    if (limit !== undefined && scaled > limit)
      throw new RangeError(
        `Continuous Seamless Terrain would need ${id} = ${scaled} for "${label}" (limit ${limit}). ${hint}`,
      );
    parameters[id] = scaled;
  }
  const loop = LOOP_COST[node.type];
  if (loop && size * size * parameters[loop] > MAX_LOOP_COST)
    throw new RangeError(
      `"${label}" would evaluate ${parameters[loop]} features on ${size}×${size} samples, which is too slow. ` +
        `Reduce its ${loop}, the resolution or the tile grid. ${hint}`,
    );
  return { ...node, parameters };
}

function definitionOf(type) {
  try {
    return getOperation(type);
  } catch {
    return null; // unknown node types are reported by the evaluator
  }
}
