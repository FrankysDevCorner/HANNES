import { paintMask } from "../mask-painter/implementation.js";
import { sculptHeightmap } from "../../modifiers/sculpt-layer/implementation.js";

/** One editable scalar field; mode describes its intended downstream use, not a new graph datatype. */
export function paintField(inputs = {}, params = {}) {
  const mode = params.fieldMode ?? "mask";
  if (!["height", "mask", "material-weight", "scalar"].includes(mode)) throw new RangeError("Invalid field mode");
  const input = inputs.heightmap;
  const resolution = params.resolution ?? 256;
  if (!input && (!Number.isInteger(resolution) || resolution < 2 || resolution > 4096))
    throw new RangeError("Invalid field resolution");
  const background = Number(params.background ?? 0);
  if (!Number.isFinite(background)) throw new RangeError("Invalid field background");
  const base = input ?? { width: resolution, height: resolution, data: new Float32Array(resolution * resolution).fill(background) };
  if (!(base.data instanceof Float32Array) || !Number.isInteger(base.width) || !Number.isInteger(base.height) ||
      base.width < 2 || base.height < 2 || base.data.length !== base.width * base.height)
    throw new TypeError("Invalid base field");
  // A node may retain strokes from another field type when the user switches modes.
  // Never pass incompatible brush operations into the selected painter.
  const strokes = (params.strokes ?? []).filter(stroke =>
    (mode === "height" || mode === "scalar")
      ? ["raise", "lower", "flatten", "smooth"].includes(stroke?.mode ?? "raise")
      : ["paint", "erase", "smooth"].includes(stroke?.mode ?? "paint")
  );
  // Height and scalar fields support signed raise/lower strokes; mask/weights use normalized paint/erase.
  let result;
  if (mode === "height" || mode === "scalar") {
    result = sculptHeightmap(base, { strokes, clamp: params.clamp !== false });
  } else {
    result = paintMask(base, { strokes, useInput: true, background, invert: false });
  }
  if (params.invert) {
    const data = Float32Array.from(result.data, value => 1 - value);
    result = { ...result, data };
  }
  return { ...result, metadata: { ...result.metadata, fieldPainter: { mode, strokes: strokes.length } } };
}
export const execute = paintField;
