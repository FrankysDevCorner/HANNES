import { clamp, createHeightmap, validate, sample } from "./heightfield.js";

export function curvatureAnalysis(a, p) {
  validate(a);
  const strength = p.strength ?? 4,
    radius = p.radius ?? 1,
    mode = p.mode ?? "signed";
  if (
    !Number.isFinite(strength) ||
    strength < 0 ||
    !Number.isInteger(radius) ||
    radius < 1 ||
    radius > 32 ||
    !["signed", "ridges", "valleys"].includes(mode)
  )
    throw new RangeError("Invalid curvature parameters");
  return createHeightmap(
    a.width,
    a.height,
    (x, y) => {
      const center = sample(a, x, y),
        neighbors =
          (sample(a, x - radius, y) +
            sample(a, x + radius, y) +
            sample(a, x, y - radius) +
            sample(a, x, y + radius)) /
          4;
      const d = (center - neighbors) * strength;
      return mode === "ridges" ? clamp(d) : mode === "valleys" ? clamp(-d) : clamp(0.5 + d);
    },
    "curvature-analysis",
  );
}
/** Deterministic Gray-Scott reaction-diffusion; periodic boundaries and bounded steps. */
