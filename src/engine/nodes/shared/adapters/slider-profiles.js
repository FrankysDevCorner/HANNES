// UI calibration only: mathematical/engine limits remain authoritative.
// Slider viewports deliberately do not clamp values loaded from older projects.
// Keep these overrides close to the operation registry so built-in and library
// nodes receive identical metadata.
const controlProfiles = {
  noise: { resolution: [2, 1024, 1], scale: [0.01, 32, 0.01], octaves: [1, 16, 1] },
  "radial-mask": { resolution: [2, 1000, 1], radius: [0.001, 2, 0.005], softness: [0, 2, 0.01] },
  "reaction-diffusion": { feed: [0, 0.1, 0.0001], kill: [0, 0.1, 0.0001] },
  "fault-lines": { softness: [0.0001, 0.2, 0.0001] },
  "normal-map-generator": { strength: [0, 12, 0.1] },
  transform: { scale: [-2, 2, 0.05], offset: [-1, 1, 0.01] },
  "river-network": { width: [0, 8, 1], moistureRadius: [0, 32, 1], bankShape: [0.25, 4, 0.05] },
  "vector-warp": { strength: [-100, 100, 1] },
  "vector-magnitude": { scale: [-10, 10, 0.1], offset: [-10, 10, 0.1] },
  "threshold-mask": { contrast: [0.001, 10, 0.01] },
  "curve-remap": { gamma: [0.01, 5, 0.01] },
  "slope-mask": { strength: [0, 10, 0.1], sizeX: [1, 1000, 1], sizeY: [1, 1000, 1], heightSpan: [0, 400, 1] },
  "slope-blend": { slopeStrength: [0, 10, 0.1] },
  "directional-field": { angle: [-180, 180, 1], strength: [0, 10, 0.1] },
  "gradient-field": { strength: [0, 10, 0.1] },
  "curl-field": { strength: [0, 10, 0.1] },
};
const noSliderIds = new Set(["seed"]);

/** Adds slider ranges to numeric parameters (mutates the given definitions in place). */
export function applySliderProfiles(definitions) {
  for (const definition of definitions)
    for (const p of definition.parameters) {
      if (p.type !== "number" && p.type !== "integer") continue;
      const profile = controlProfiles[definition.type]?.[p.id];
      if (profile) [p.sliderMin, p.sliderMax, p.sliderStep] = profile;
      if (noSliderIds.has(p.id)) {
        p.slider = false;
        continue;
      }
      // The majority of nodes have an algorithm-defined bounded range. Expose it
      // consistently; use the profile above only where a narrower viewport helps.
      if (p.sliderMin === undefined && Number.isFinite(p.min)) p.sliderMin = p.min;
      if (p.sliderMax === undefined && Number.isFinite(p.max)) p.sliderMax = p.max;
      if (p.sliderMin !== undefined && p.sliderMax !== undefined && p.sliderStep === undefined) {
        const span = p.sliderMax - p.sliderMin;
        p.sliderStep =
          p.type === "integer"
            ? 1
            : span <= 0.2
              ? 0.001
              : span <= 2
                ? 0.01
                : span <= 20
                  ? 0.05
                  : span <= 200
                    ? 0.1
                    : 1;
      }
    }
}
