import { scaleGraphForGrid } from "./density-scaling.js";
import { tileSeed } from "./tile-mosaic.js";
import { refineSeams } from "./seam-methods.js";
// Post-process independent vertex grids using adaptive seam bands.
export const DEFAULT_SEAMLESS = Object.freeze({
  enabled: false,
  gridSize: 3,
  blendWidth: 10,
  wrapOuterEdges: false,
});
/**
 * Continuous: the graph is evaluated once on the full grid, so tiles share their edge
 * samples and there are no seams. Independent tiles (legacy): every tile is evaluated
 * with its own seed and the seams are cross-faded afterwards (visible bands).
 */
export const TILE_MODES = Object.freeze(["Continuous", "Independent tiles (legacy)"]);
const LEGACY_MODE = TILE_MODES[1];
/** Estimated bytes of terrain data alive while the full grid is evaluated. */
const CONTINUOUS_MEMORY_BUDGET = 1024 * 1024 * 1024;
export function seamlessSettings(value = DEFAULT_SEAMLESS) {
  const s = { ...DEFAULT_SEAMLESS, ...value };
  if (
    typeof s.enabled !== "boolean" ||
    typeof s.wrapOuterEdges !== "boolean" ||
    !Number.isInteger(s.gridSize) ||
    s.gridSize < 1 ||
    s.gridSize > 16 ||
    !Number.isFinite(s.blendWidth) ||
    s.blendWidth < 1 ||
    s.blendWidth > 50
  )
    throw new RangeError("Invalid Seamless Terrain settings");
  if (s.mode !== undefined && !TILE_MODES.includes(s.mode))
    throw new RangeError("Invalid tile mode");
  if (
    s.interpolation !== undefined &&
    !["Adaptive (legacy)", "Hermite", "Poisson Blending", "Multi-Band Blending"].includes(
      s.interpolation,
    )
  )
    throw new RangeError("Invalid interpolation method");
  return s;
}
export function tileGraph(graph, index, gridSize = 1) {
  if (!index && gridSize === 1) return graph;
  return {
    ...graph,
    nodes: graph.nodes.map((node) => {
      if (
        gridSize > 1 &&
        node.type === "sculpt-layer" &&
        node.parameters?.coordinateSpace === "Global (entire Terrain)"
      )
        return {
          ...node,
          parameters: {
            ...node.parameters,
            tileSpace: { gridSize, x: index % gridSize, y: Math.floor(index / gridSize) },
          },
        };
      const seed = node.parameters?.seed;
      if (!index || !Number.isInteger(seed)) return node;
      return {
        ...node,
        parameters: {
          ...node.parameters,
          seed: tileSeed(seed, index),
        },
      };
    }),
  };
}
// Shared vertex grid: retain native sample spacing and blend only seam bands.
function layout(n, s) {
  return { stride: n - 1, width: s.gridSize * (n - 1) + 1 };
}
const smooth = (t) => t * t * (3 - 2 * t);
// One width per grid line keeps four-way intersections consistent.
function seamBands(tiles, n, s, vertical) {
  const g = s.gridSize,
    last = n - 1,
    cap = Math.floor(last / 2),
    base = Math.min(cap, Math.max(1, Math.round((last * s.blendWidth) / 100)));
  const bands = new Array(g + 1).fill(0);
  for (let k = s.wrapOuterEdges ? 0 : 1; k < g; k++) {
    let sum = 0;
    for (let j = 0; j < g; j++)
      for (let p = 0; p < n; p++) {
        const left = (k + g - 1) % g,
          right = k;
        const a =
          tiles[vertical ? j * g + left : left * g + j].data[
            vertical ? p * n + last : last * n + p
          ];
        const b = tiles[vertical ? j * g + right : right * g + j].data[vertical ? p * n : p];
        sum += (a - b) ** 2;
        if (s.interpolation && s.interpolation !== "Adaptive (legacy)") {
          const A = tiles[vertical ? j * g + left : left * g + j].data,
            B = tiles[vertical ? j * g + right : right * g + j].data;
          const r = Math.min(last, Math.max(1, base)),
            aa = A[vertical ? p * n + last - r : (last - r) * n + p],
            bb = B[vertical ? p * n + r : r * n + p];
          sum += 2 * (a - aa - (bb - b)) ** 2;
        }
      }
    const rms = Math.sqrt(sum / (g * n));
    bands[k] = Math.min(
      cap,
      Math.max(
        base,
        Math.round(
          base *
            (1 +
              Math.min(
                s.interpolation && s.interpolation !== "Adaptive (legacy)" ? 4 : 1,
                rms * 4,
              )),
        ),
      ),
    );
  }
  if (s.wrapOuterEdges) bands[g] = bands[0];
  return bands;
}
function axis(pos, g, last, bands) {
  const tile = Math.min(g - 1, Math.floor(pos / last)),
    local = pos - tile * last;
  const left = bands[tile],
    right = bands[tile + 1];
  let k, d, b;
  if (left && local < left) {
    k = tile;
    d = local;
    b = left;
  } else if (right && last - local < right) {
    k = tile + 1;
    d = local - last;
    b = right;
  } else return [[tile, local, 1]];
  // Blend the original samples into a shared linear bridge between edge heights.
  // Convex weights, zero envelope derivative at both the seam and band limits.
  const w = smooth(1 - Math.abs(d) / b),
    t = 0.5 + d / (2 * b);
  return [
    [tile, local, 1 - w],
    [(k + g - 1) % g, last, w * (1 - t)],
    [k % g, 0, w * t],
  ];
}
export function blendTerrainTiles(tiles, settings) {
  const s = seamlessSettings(settings),
    g = s.gridSize,
    first = tiles[0];
  if (
    g === 1 &&
    !s.wrapOuterEdges &&
    tiles.length === 1 &&
    first?.data &&
    first.data.length === first.width * first.height
  )
    return { ...first, metadata: { ...first.metadata, seamlessTerrain: s } };
  if (tiles.length !== g * g || !first?.data || first.width !== first.height || first.width < 2)
    throw new Error("Expected square terrain tiles");
  const n = first.width,
    { stride, width } = layout(n, s),
    count = width * width;
  const channels = first.metadata?.materialWeightMaps?.length ?? 0;
  if (count * (4 + channels) > 128 * 1024 * 1024)
    throw new RangeError(
      "Seamless terrain exceeds 128 MiB output budget; reduce tile size or resolution.",
    );
  for (const t of tiles)
    if (
      t?.width !== n ||
      t.height !== n ||
      t.data?.length !== n * n ||
      (t.metadata?.materialWeightMaps?.length ?? 0) !== channels ||
      t.metadata?.materialWeightMaps?.some((m) => m.length !== n * n)
    )
      throw new Error("Tile dimensions or material channels differ");
  const data = new Float32Array(count),
    maps = Array.from({ length: channels }, () => new Uint8Array(count));

  const bx = seamBands(tiles, n, s, true),
    by = seamBands(tiles, n, s, false);
  if (stride < 2) throw new RangeError("Seam blending requires at least 3 samples per tile");
  const wxs = Array.from({ length: width }, (_, i) => axis(i, g, stride, bx)),
    wys = Array.from({ length: width }, (_, i) => axis(i, g, stride, by));
  const m = new Float64Array(channels);
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let h = 0;
      m.fill(0);
      for (const [ty, py, wy] of wys[y])
        for (const [tx, px, wx] of wxs[x]) {
          const t = tiles[ty * g + tx],
            j = py * n + px,
            w = wy * wx;
          h += t.data[j] * w;
          for (let k = 0; k < channels; k++) m[k] += t.metadata.materialWeightMaps[k][j] * w;
        }
      data[i] = h;
      for (let k = 0; k < channels; k++) maps[k][i] = Math.round(Math.max(0, Math.min(255, m[k])));
    }
  if (s.interpolation && s.interpolation !== "Adaptive (legacy)" && count * 32 > 128 * 1024 * 1024)
    throw new RangeError("Experimental interpolation exceeds workspace budget; reduce resolution.");
  refineSeams(data, tiles, n, s, bx, by, width);
  return {
    ...first,
    width,
    height: width,
    data,
    metadata: {
      ...first.metadata,
      ...(channels ? { materialWeightMaps: maps } : {}),
      seamlessTerrain: s,
    },
  };
}
/** Legacy: evaluate every tile independently (own seed) and blend the seams. */
function evaluateIndependentTiles(graph, s, evaluate) {
  const first = evaluate(tileGraph(graph, 0, s.gridSize)),
    map = first.result;
  if (!map?.data) throw new Error("Seamless Terrain requires a heightmap output");
  if (s.gridSize === 1 && !s.wrapOuterEdges)
    return { ...first, result: blendTerrainTiles([map], s) };
  const g = s.gridSize,
    w = layout(map.width, s).width,
    channels = map.metadata?.materialWeightMaps?.length ?? 0;
  if ((w * w + g * g * map.width * map.height) * (4 + channels) > 128 * 1024 * 1024)
    throw new RangeError(
      "Seamless terrain exceeds 128 MiB output budget; reduce tile size or resolution.",
    );
  const tiles = [map];
  for (let i = 1; i < g * g; i++) {
    const next = evaluate(tileGraph(graph, i, g));
    tiles.push(next.result);
    if (first.profile && next.profile) {
      first.profile.totalMs += next.profile.totalMs;
      first.profile.timings.push(...next.profile.timings);
    }
  }
  return { ...first, result: blendTerrainTiles(tiles, s) };
}

/** Evaluates the whole terrain once on the shared vertex grid; no tile seams exist. */
function evaluateContinuous(graph, s, evaluate) {
  const g = s.gridSize;
  const first = evaluate(graph);
  const tile = first.result;
  if (!tile?.data) throw new Error("Seamless Terrain requires a heightmap output");
  let evaluation = first,
    terrain = tile;
  if (g > 1) {
    const size = layout(tile.width, s).width,
      channels = tile.metadata?.materialWeightMaps?.length ?? 0;
    if (size * size * (4 + channels) > 128 * 1024 * 1024)
      throw new RangeError(
        "Seamless terrain exceeds 128 MiB output budget; reduce tile size or resolution.",
      );
    const live = Math.max(2, graph.nodes.length);
    if (size * size * 4 * live > CONTINUOUS_MEMORY_BUDGET)
      throw new RangeError(
        `Continuous Seamless Terrain would hold about ${Math.round((size * size * 4 * live) / 1048576)} MiB ` +
          `(${size}×${size} samples × ${live} nodes). Reduce the resolution or the tile grid, ` +
          `or switch Tile Mode to "${LEGACY_MODE}".`,
      );
    const full = evaluate(scaleGraphForGrid(graph, g, `Or switch Tile Mode to "${LEGACY_MODE}".`));
    terrain = full.result;
    if (!terrain?.data || terrain.width !== size || terrain.height !== size)
      throw new Error(
        `Continuous Seamless Terrain expected ${size}×${size} samples but the graph produced ` +
          `${terrain?.width}×${terrain?.height}. A node does not follow its resolution; ` +
          `switch Tile Mode to "${LEGACY_MODE}".`,
      );
    if (first.profile && full.profile) {
      full.profile.totalMs += first.profile.totalMs;
      full.profile.timings.unshift(...first.profile.timings);
    }
    evaluation = full;
  }
  // Only the outer border can still need blending (wrap): treat the terrain as a single tile.
  // Blend Width is a percentage of one tile, so it shrinks with the number of tiles.
  const result = s.wrapOuterEdges
    ? blendTerrainTiles([terrain], {
        ...s,
        gridSize: 1,
        blendWidth: Math.max(1, s.blendWidth / g),
      })
    : { ...terrain, metadata: { ...terrain.metadata, seamlessTerrain: s } };
  result.metadata = { ...result.metadata, seamlessTerrain: s };
  return { ...evaluation, result };
}

export function evaluateSeamless(graph, settings, evaluate) {
  const s = seamlessSettings(settings);
  if (!s.enabled) return evaluate(graph);
  return s.mode === LEGACY_MODE
    ? evaluateIndependentTiles(graph, s, evaluate)
    : evaluateContinuous(graph, s, evaluate);
}
