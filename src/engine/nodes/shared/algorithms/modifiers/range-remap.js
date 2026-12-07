/** Explicit linear input-to-output mapping, independent of observed map extrema. */
import { normalizeHeightmap } from "./transform.js";
export function rangeRemap(
  heightmap,
  { inputStart = 0, inputEnd = 1, outputStart = 0, outputEnd = 1, clamp = true, mode = "manual" } = {},
) {
  if (
    !heightmap ||
    !Number.isInteger(heightmap.width) ||
    !Number.isInteger(heightmap.height) ||
    heightmap.width < 1 ||
    heightmap.height < 1 ||
    !(heightmap.data instanceof Float32Array) ||
    heightmap.data.length !== heightmap.width * heightmap.height
  )
    throw new TypeError("Remap requires a valid heightmap");
  if (
    [inputStart, inputEnd, outputStart, outputEnd].some(
      (v) => !Number.isFinite(v),
    ) ||
    typeof clamp !== "boolean"
  )
    throw new RangeError("Remap endpoints must be finite and Clamp must be boolean");
  if (mode === "automatic") return normalizeHeightmap(heightmap, { outputMin: outputStart, outputMax: outputEnd, freeEndpoints: true });
  if (mode !== "manual") throw new RangeError("Invalid remap mode");
  if (inputStart === inputEnd) throw new RangeError("Remap input endpoints must be different");
  const data = new Float32Array(heightmap.data.length);
  for (let i = 0; i < data.length; i++) {
    const value = heightmap.data[i];
    if (!Number.isFinite(value)) throw new RangeError("Remap input contains a non-finite height");
    let t = (value - inputStart) / (inputEnd - inputStart);
    if (clamp) t = Math.max(0, Math.min(1, t));
    data[i] = outputStart + t * (outputEnd - outputStart);
  }
  return {
    width: heightmap.width,
    height: heightmap.height,
    data,
    metadata: {
      ...heightmap.metadata,
      remap: { inputStart, inputEnd, outputStart, outputEnd, clamp },
    },
  };
}
