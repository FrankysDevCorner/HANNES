import { clamp, createHeightmap, validate, sample } from "./heightfield.js";

export function terrainCavity(a, p) {
  validate(a);
  const radius = p.radius ?? 8,
    strength = p.strength ?? 4,
    mode = p.mode ?? "cavity";
  if (
    !Number.isInteger(radius) ||
    radius < 1 ||
    radius > 64 ||
    !Number.isFinite(strength) ||
    strength < 0 ||
    strength > 100 ||
    !["cavity", "exposure"].includes(mode)
  )
    throw new RangeError("Invalid cavity parameters");
  const offsets = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];
  return createHeightmap(
    a.width,
    a.height,
    (x, y) => {
      const center = sample(a, x, y);
      let above = 0;
      for (const [dx, dy] of offsets) above += sample(a, x + dx * radius, y + dy * radius) - center;
      const occlusion = clamp((above / offsets.length) * strength);
      return mode === "exposure" ? 1 - occlusion : occlusion;
    },
    "terrain-cavity",
  );
}
