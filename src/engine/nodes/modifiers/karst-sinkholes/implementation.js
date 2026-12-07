/** Seeded, stylized karst dolines carved into a heightfield; not a cave simulation. */
const clamp = (x) => Math.max(0, Math.min(1, x));
function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function karstSinkholes(
  terrain,
  { seed = 42, count = 12, radius = 0.07, depth = 0.25, irregularity = 0.35, rim = 0.15 } = {},
) {
  if (
    !terrain ||
    !Number.isInteger(terrain.width) ||
    !Number.isInteger(terrain.height) ||
    terrain.width < 2 ||
    terrain.height < 2 ||
    !(terrain.data instanceof Float32Array) ||
    terrain.data.length !== terrain.width * terrain.height
  )
    throw new TypeError("Karst / Sinkhole requires a valid terrain heightmap");
  if (!Number.isInteger(seed) || seed < 0 || !Number.isInteger(count) || count < 1 || count > 100)
    throw new RangeError("invalid seed or sinkhole count");
  for (const [name, value] of Object.entries({ radius, depth, irregularity, rim }))
    if (!Number.isFinite(value) || value < 0 || value > 1)
      throw new RangeError(name + " must be 0..1");
  if (radius <= 0) throw new RangeError("radius must be greater than zero");
  const rng = random(seed),
    holes = [];
  for (let k = 0; k < count; k++)
    holes.push({
      x: 0.08 + 0.84 * rng(),
      y: 0.08 + 0.84 * rng(),
      size: radius * (0.65 + 0.7 * rng()),
      angle: Math.PI * 2 * rng(),
      phase: Math.PI * 2 * rng(),
    });
  const { width, height } = terrain,
    out = new Float32Array(terrain.data),
    mask = new Float32Array(out.length);
  const aspect = width / height;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = x / (width - 1),
        v = y / (height - 1),
        i = y * width + x;
      let deepest = 0,
        raised = 0;
      for (const hole of holes) {
        const dx = (u - hole.x) * aspect,
          dy = v - hole.y,
          theta = Math.atan2(dy, dx);
        const warp =
          1 +
          irregularity *
            (0.2 * Math.sin(5 * theta + hole.phase) + 0.13 * Math.sin(9 * theta - hole.angle));
        const d = Math.hypot(dx, dy) / (hole.size * warp);
        // Smooth concave basin with a sharper transition at the doline lip.
        const basin = d < 1 ? Math.pow(1 - d * d, 2) : 0;
        const lip =
          rim > 0 && d > 0.86 && d < 1.25
            ? rim * 0.22 * Math.pow(Math.max(0, 1 - Math.abs(d - 1.055) / 0.195), 2)
            : 0;
        deepest = Math.max(deepest, basin);
        raised = Math.max(raised, lip);
      }
      mask[i] = deepest;
      out[i] = clamp(terrain.data[i] - depth * deepest + depth * raised);
    }
  const field = (data, kind) => ({
    width,
    height,
    data,
    metadata: { ...terrain.metadata, operation: "karst-sinkholes", kind, seed, count },
  });
  return { heightmap: field(out, "karst-terrain"), sinkholes: field(mask, "sinkhole-mask") };
}
