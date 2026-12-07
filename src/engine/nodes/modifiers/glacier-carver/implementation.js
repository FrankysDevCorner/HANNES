/** Stylized glacial U-valley carving over an existing heightfield (not a physical ice simulation). */
const clamp = (x) => Math.max(0, Math.min(1, x));
export function glacierCarver(
  terrain,
  {
    angle = 25,
    center = 0.5,
    width = 0.16,
    depth = 0.22,
    flatness = 2.5,
    meander = 0.08,
    frequency = 1.5,
  } = {},
) {
  if (
    !terrain ||
    !Number.isInteger(terrain.width) ||
    !Number.isInteger(terrain.height) ||
    !(terrain.data instanceof Float32Array) ||
    terrain.data.length !== terrain.width * terrain.height
  )
    throw new TypeError("Glacier Carver requires a valid heightmap");
  const { width: w, height: h } = terrain,
    out = new Float32Array(terrain.data.length),
    mask = new Float32Array(out.length);
  const rad = (angle * Math.PI) / 180,
    cs = Math.cos(rad),
    sn = Math.sin(rad),
    half = Math.max(0.001, width),
    exp = Math.max(1, flatness);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / Math.max(1, w - 1) - 0.5,
        v = y / Math.max(1, h - 1) - 0.5;
      const along = u * cs + v * sn,
        across = -u * sn + v * cs;
      const centerline = center - 0.5 + meander * Math.sin(along * Math.PI * 2 * frequency);
      const d = Math.abs(across - centerline) / half;
      // Flat floor, steep walls, feathered edges; mask is carving influence.
      const influence = d >= 1 ? 0 : Math.pow(1 - Math.pow(d, exp), 2);
      const i = y * w + x;
      mask[i] = influence;
      out[i] = clamp(terrain.data[i] - Math.max(0, depth) * influence);
    }
  const field = (data, kind) => ({
    width: w,
    height: h,
    data,
    metadata: { ...terrain.metadata, operation: "glacier-carver", kind },
  });
  return { heightmap: field(out, "carved-terrain"), valley: field(mask, "glacier-valley-mask") };
}
