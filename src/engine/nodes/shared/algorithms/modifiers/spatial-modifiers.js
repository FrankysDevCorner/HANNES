import { valueNoise } from "../../../generators/noise/implementation.js";
const clamp = (v) => Math.max(0, Math.min(1, v));
const wrap = (v) => (v >= 0 && v <= 1 ? v : ((v % 1) + 1) % 1);
const mirror = (v) => {
  const t = ((v % 2) + 2) % 2;
  return t <= 1 ? t : 2 - t;
};
function sample(data, w, h, u, v) {
  const x = clamp(u) * (w - 1),
    y = clamp(v) * (h - 1),
    a = Math.floor(x),
    b = Math.floor(y),
    c = Math.min(w - 1, a + 1),
    d = Math.min(h - 1, b + 1),
    s = x - a,
    t = y - b;
  return (
    (data[b * w + a] * (1 - s) + data[b * w + c] * s) * (1 - t) +
    (data[d * w + a] * (1 - s) + data[d * w + c] * s) * t
  );
}
export function spatialModify(map, kind, p = {}) {
  const { width: w, height: h } = map,
    metadata = { ...map.metadata };
  const maps = metadata.materialWeightMaps ?? [];
  if (maps.some((m) => m.length !== w * h)) throw new Error("Material map resolution mismatch");
  const data = new Float32Array(w * h),
    weights = maps.map(() => new Uint8Array(w * h));
  const angle = ((p.rotation ?? 0) * Math.PI) / 180,
    cos = Math.cos(angle),
    sin = Math.sin(angle);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let u = x / Math.max(1, w - 1),
        v = y / Math.max(1, h - 1);
      switch (kind) {
        case "spatial-transform": {
          const a = u - 0.5 - (p.translateX ?? 0),
            b = v - 0.5 - (p.translateY ?? 0),
            s = Math.max(0.01, p.zoom ?? 1);
          u = (cos * a + sin * b) / s + 0.5;
          v = (-sin * a + cos * b) / s + 0.5;
          break;
        }
        case "mirror":
          if (p.axis !== "Vertical") u = 1 - u;
          if (p.axis === "Vertical" || p.axis === "Both") v = 1 - v;
          break;
        case "repeat": {
          const f = p.mirrored ? mirror : wrap;
          u = f(u * (p.countX ?? 2));
          v = f(v * (p.countY ?? 2));
          break;
        }
        case "crop": {
          const a = p.cropWidth ?? 1,
            b = p.cropHeight ?? 1;
          u = Math.min(p.startX ?? 0, 1 - a) + u * a;
          v = Math.min(p.startY ?? 0, 1 - b) + v * b;
          break;
        }
        case "spatial-warp": {
          const f = p.frequency ?? 4,
            s = p.amount ?? 0.1,
            k = p.seed ?? 42,
            a = u,
            b = v;
          u += s * (2 * valueNoise(a * f, b * f, k) - 1);
          v += s * (2 * valueNoise(a * f, b * f, k + 1) - 1);
          break;
        }
      }
      if (p.boundary === "Repeat") {
        u = wrap(u);
        v = wrap(v);
      } else if (p.boundary === "Mirror") {
        u = mirror(u);
        v = mirror(v);
      }
      const i = y * w + x;
      data[i] = sample(map.data, w, h, u, v);
      for (let j = 0; j < maps.length; j++) weights[j][i] = Math.round(sample(maps[j], w, h, u, v));
    }
  if (maps.length) metadata.materialWeightMaps = weights;
  return { ...map, data, metadata };
}
