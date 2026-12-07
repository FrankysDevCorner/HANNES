/**
 * Per-tile generation for "scene" generators (volcano, islands, radial mask, shape).
 *
 * These generators compose one self-contained scene inside their domain, so making the terrain
 * larger means one scene per tile, not more features in the middle. Each tile is generated at its
 * original resolution (own seed per tile) and the tiles are joined on a shared vertex grid; samples
 * on shared edges are averaged.
 */

/** Same per-tile seed derivation as the legacy independent-tile mode; tile 0 keeps the seed. */
export function tileSeed(seed, index) {
  return index ? ((seed + Math.imul(index, 2654435761)) >>> 0) % 2147483648 : seed;
}

/** Joins gridSize × gridSize equally sized maps (row-major) that share their edge samples. */
export function assembleTiles(gridSize, tiles) {
  const n = tiles[0].width,
    size = gridSize * (n - 1) + 1,
    sum = new Float32Array(size * size),
    count = new Uint8Array(size * size);
  tiles.forEach((tile, index) => {
    const ox = (index % gridSize) * (n - 1),
      oy = Math.floor(index / gridSize) * (n - 1);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const target = (oy + y) * size + ox + x;
        sum[target] += tile.data[y * n + x];
        count[target]++;
      }
  });
  for (let i = 0; i < sum.length; i++) sum[i] /= count[i];
  return { ...tiles[0], width: size, height: size, data: sum, metadata: { ...tiles[0].metadata } };
}

const isMap = (value) => value && ArrayBuffer.isView(value.data);

/**
 * Wraps a generator so that `parameters.tileGrid = g` (set by Seamless Terrain) produces g × g
 * independent tiles. Without tileGrid the generator runs unchanged.
 * `seeded: false` for generators without randomness (every tile is identical).
 */
export function tiledGenerator(generate, { seeded = true } = {}) {
  return (parameters) => {
    const g = parameters.tileGrid;
    if (!(g > 1)) return generate(parameters);
    const { tileGrid: _ignored, ...rest } = parameters;
    const n = (rest.resolution - 1) / g + 1;
    if (!Number.isInteger(n)) throw new RangeError("resolution does not fit the tile grid");
    const baseSeed = rest.seed ?? 42;
    const tiles = Array.from({ length: g * g }, (_, index) =>
      generate({ ...rest, resolution: n, ...(seeded ? { seed: tileSeed(baseSeed, index) } : {}) }),
    );
    if (isMap(tiles[0])) return assembleTiles(g, tiles);
    // Multi-output generators return an object of maps.
    return Object.fromEntries(
      Object.keys(tiles[0]).map((key) => [
        key,
        isMap(tiles[0][key])
          ? assembleTiles(
              g,
              tiles.map((tile) => tile[key]),
            )
          : tiles[0][key],
      ]),
    );
  };
}
