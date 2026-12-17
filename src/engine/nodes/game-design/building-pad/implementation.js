import { definition } from "./definition.js";

import { sampleHeight } from "../../shared/terrain-sampling.js";
export { sampleHeight };

export function padFrame(field, p) {
  const angle = p.rotation * Math.PI / 180;
  const scale = Math.min(field.width - 1, field.height - 1) / 100;
  return { c: Math.cos(angle), s: Math.sin(angle), scale,
    cx: p.x * (field.width - 1), cy: p.y * (field.height - 1),
    a: scale * p.width / 2, b: scale * p.length / 2, fade: scale * p.transition };
}

export function buildingPad(field, parameters = {}) {
  const { width, height, data } = field ?? {};
  if (![width, height].every(n => Number.isInteger(n) && n >= 2) ||
      !(data instanceof Float32Array) || data.length !== width * height)
    throw new TypeError("Building Pad requires a valid heightmap.");
  const p = {};
  for (const spec of definition.parameters) {
    const value = parameters[spec.id] === undefined ? spec.default : parameters[spec.id];
    const valid = spec.type === "number" ? Number.isFinite(value) && value >= spec.min && value <= spec.max
      : spec.type === "boolean" ? typeof value === "boolean" : spec.options.includes(value);
    if (!valid) throw new RangeError("Invalid Building Pad parameter: " + spec.id);
    p[spec.id] = value;
  }
  const terrain = new Float32Array(data), mask = new Float32Array(data.length);
  const target = p.target === "Auto" ? Math.max(0, Math.min(1, sampleHeight(field, p.x, p.y))) : p.height;
  if (!Number.isFinite(target)) throw new RangeError("Invalid terrain height at pad centre.");
  if (p.placed) {
    applyPad(field,p,target,terrain,mask);
  }
  const result = (data, kind) => ({ width, height, data,
    metadata: { ...field.metadata, operation: "building-pad", kind, padHeight: target } });
  return { heightmap: result(terrain, "terrain"), mask: result(mask, "pad-mask") };
}

// Shared bounded footprint kernel; callers allocate their output grids once.
export function applyPad(field,p,target,terrain,mask) {
  const {width,height}=field;
    const { c, s, cx, cy, a, b, fade } = padFrame(field, p);
    const rx = Math.abs(c) * a + Math.abs(s) * b + fade;
    const ry = Math.abs(s) * a + Math.abs(c) * b + fade;
    const left = Math.max(0, Math.floor(cx - rx)), right = Math.min(width - 1, Math.ceil(cx + rx));
    const bottom = Math.min(height - 1, Math.ceil(cy + ry));
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const u = Math.max(0, Math.abs((x - cx) * c + (y - cy) * s) - a);
        const v = Math.max(0, Math.abs((y - cy) * c - (x - cx) * s) - b);
        const d = Math.sqrt(u * u + v * v);
        if (d > 1e-10 && d >= fade) continue;
        const t = d <= 1e-10 ? 0 : d / fade;
        const i = y * width + x;
        mask[i] = 1 - t * t * (3 - 2 * t);
        terrain[i] = t === 0 ? target : field.data[i] + (target - field.data[i]) * mask[i];
      }
    }
}
