/** Remap scalar heights through five editable curve anchors, without mutating input. */
export function curveRemap(heightmap, params = {}) {
  if (
    !heightmap ||
    !Number.isInteger(heightmap.width) ||
    !Number.isInteger(heightmap.height) ||
    heightmap.width < 1 ||
    heightmap.height < 1 ||
    !(heightmap.data instanceof Float32Array) ||
    heightmap.data.length !== heightmap.width * heightmap.height
  ) {
    throw new TypeError("Curve Remap requires a valid heightmap");
  }
  const anchors = [
    params.low ?? 0,
    params.quarter ?? 0.25,
    params.mid ?? 0.5,
    params.threeQuarter ?? 0.75,
    params.high ?? 1,
  ];
  const strength = params.strength ?? 1;
  const smooth = params.smooth ?? true;
  if (
    anchors.some((v) => !Number.isFinite(v)) ||
    !Number.isFinite(strength) ||
    strength < 0 ||
    strength > 1 ||
    typeof smooth !== "boolean"
  ) {
    throw new RangeError("Curve Remap parameters must be finite and within their allowed ranges");
  }
  const data = new Float32Array(heightmap.data.length);
  for (let i = 0; i < data.length; i++) {
    const h = heightmap.data[i];
    if (!Number.isFinite(h)) throw new RangeError("Curve Remap input contains a non-finite height");
    const t = Math.min(1, Math.max(0, h)) * 4;
    const index = Math.min(3, Math.floor(t));
    let fraction = t - index;
    if (smooth) fraction = fraction * fraction * (3 - 2 * fraction);
    const mapped = anchors[index] + (anchors[index + 1] - anchors[index]) * fraction;
    data[i] = h * (1 - strength) + mapped * strength;
  }
  return {
    width: heightmap.width,
    height: heightmap.height,
    data,
    metadata: { ...heightmap.metadata, curveRemap: { anchors, strength, smooth } },
  };
}
