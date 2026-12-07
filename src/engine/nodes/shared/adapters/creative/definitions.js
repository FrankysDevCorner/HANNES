const param = (id, label, type = "number", def = 0, min, max) => ({
  id,
  label,
  type,
  default: def,
  ...(min !== undefined ? { min } : {}),
  ...(max !== undefined ? { max } : {}),
});
/** Enum parameter; the first option is the default unless `def` is given. */
const enumParam = (id, label, opts, def = opts[0]) => ({
  id,
  label,
  type: "enum",
  options: opts,
  default: def,
});
// Shared parameters and port lists.
const resolutionParam = param("resolution", "Resolution", "integer", 256, 2, 4096),
  seedParam = param("seed", "Seed", "integer", 42, 0);
const heightmapInputs = [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  heightmapOutputs = [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  pairInputs = [
    { id: "a", label: "Field A", type: "heightmap" },
    { id: "b", label: "Field B", type: "heightmap" },
  ];
/** Node without inputs (category Generator); adds resolution and, unless excluded, seed. */
const generatorNode = (type, label, description, params) => ({
  type,
  label,
  category: "Generator",
  description,
  inputs: [],
  outputs: heightmapOutputs,
  parameters: [
    resolutionParam,
    ...(["radial-waves", "shape"].includes(type) ? [] : [seedParam]),
    ...params,
  ],
});
/** One heightmap in, one heightmap out (category Modify). */
const filterNode = (type, label, description, params) => ({
  type,
  label,
  category: "Modify",
  description,
  inputs: heightmapInputs,
  outputs: heightmapOutputs,
  parameters: params,
});
/** Two heightmaps (A, B) in, one out (category Combine). */
const combineNode = (type, label, description, params) => ({
  type,
  label,
  category: "Combine",
  description,
  inputs: pairInputs,
  outputs: heightmapOutputs,
  parameters: params,
});
export const creativeDefinitions = [
  generatorNode(
    "reaction-diffusion",
    "Reaction Diffusion",
    "Gray-Scott reaction-diffusion patterns with deterministic seeded initialization.",
    [
      param("iterations", "Iterations", "integer", 120, 1, 500),
      { ...param("feed", "Feed rate", "number", 0.0367, 0, 0.1), step: 0.0001 },
      { ...param("kill", "Kill rate", "number", 0.0649, 0, 0.1), step: 0.0001 },
    ],
  ),
  generatorNode(
    "voronoi",
    "Voronoi / Cellular",
    "Cell distances, random cell IDs, or boundaries.",
    [
      param("cells", "Cells per axis", "integer", 9, 1, 100),
      param("jitter", "Jitter", "number", 0.9, 0, 1),
      enumParam("mode", "Mode", ["distance", "cells", "edges"]),
    ],
  ),
  generatorNode("crater-field", "Crater Field", "Overlapping impact craters and raised rims.", [
    param("count", "Crater count", "integer", 24, 1, 500),
    param("radius", "Radius", "number", 0.065, 0.001, 0.5),
    param("variation", "Size variation", "number", 0.65, 0, 1),
    param("rim", "Rim height", "number", 0.22, 0, 1),
    param("depth", "Depth", "number", 0.7, 0, 1),
  ]),
  generatorNode("dunes", "Dune Generator", "Directional asymmetric sand-like ridges.", [
    param("frequency", "Frequency", "number", 12, 1, 100),
    param("direction", "Wind direction", "number", 30, 0, 360),
    param("asymmetry", "Asymmetry", "number", 0.5, 0, 1),
    param("irregularity", "Irregularity", "number", 0.25, 0, 2),
  ]),
  generatorNode("radial-waves", "Radial / Spiral Waves", "Rings and spiral wave fields.", [
    param("frequency", "Frequency", "number", 12, 1, 100),
    param("spiral", "Spiral turns", "number", 0, -20, 20),
    param("centerX", "Center X", "number", 0.5, 0, 1),
    param("centerY", "Center Y", "number", 0.5, 0, 1),
    param("amplitude", "Amplitude", "number", 1, 0, 1),
  ]),
  generatorNode("fault-lines", "Fault Lines", "Procedural stepped faults and fracture bands.", [
    param("count", "Fault count", "integer", 5, 1, 50),
    param("offset", "Displacement", "number", 0.13, 0, 1),
    param("softness", "Softness", "number", 0.018, 0.0001, 1),
  ]),
  generatorNode(
    "tectonic-plates",
    "Tectonic Plates",
    "Stylized plate boundaries and uplift ridges; not a physical simulation.",
    [
      param("plates", "Plate density", "integer", 8, 1, 100),
      param("strength", "Uplift strength", "number", 0.8, 0, 1),
    ],
  ),
  generatorNode("strata", "Strata Generator", "Warped repeating sediment layers.", [
    param("layers", "Layers", "integer", 14, 1, 200),
    param("angle", "Direction", "number", 20, 0, 360),
    param("warp", "Warp", "number", 0.15, 0, 1),
  ]),
  generatorNode("shape", "Shape Generator", "Soft circle, rectangle, or diamond masks.", [
    enumParam("shape", "Shape", ["circle", "rectangle", "diamond"]),
    param("centerX", "Center X", "number", 0.5, 0, 1),
    param("centerY", "Center Y", "number", 0.5, 0, 1),
    param("size", "Size", "number", 0.3, 0, 1),
    param("softness", "Softness", "number", 0.04, 0.0001, 1),
  ]),
  filterNode(
    "curve-remap",
    "Curve Remap",
    "Range/gamma remapping or five-anchor curve remapping.",
    [
      enumParam("mode", "Remap mode", ["range", "anchors"]),
      param("quarter", "Curve at 25%", "number", 0.25, 0, 1),
      param("mid", "Curve at 50%", "number", 0.5, 0, 1),
      param("threeQuarter", "Curve at 75%", "number", 0.75, 0, 1),
      param("anchorLow", "Curve at 0%", "number", 0, 0, 1),
      param("anchorHigh", "Curve at 100%", "number", 1, 0, 1),
      param("strength", "Curve strength", "number", 1, 0, 1),
      param("smooth", "Smooth transitions", "boolean", true),
      param("low", "Input low", "number", 0.2, -10, 10),
      param("high", "Input high", "number", 0.8, -10, 10),
      param("gamma", "Gamma", "number", 1, 0.01, 10),
      param("steps", "Steps (0=off)", "integer", 0, 0, 128),
    ],
  ),
  filterNode(
    "curvature-analysis",
    "Curvature Analysis",
    "Identify local ridges and valleys; signed output uses 0.5 for flat terrain.",
    [
      param("radius", "Sample radius (px)", "integer", 1, 1, 32),
      param("strength", "Strength", "number", 4, 0, 100),
      enumParam("mode", "Output", ["signed", "ridges", "valleys"]),
    ],
  ),
  filterNode(
    "terrain-cavity",
    "Terrain Cavity",
    "Approximate local terrain enclosure for material masks; not ray-traced ambient occlusion.",
    [
      param("radius", "Sample radius (px)", "integer", 8, 1, 64),
      param("strength", "Strength", "number", 4, 0, 100),
      enumParam("mode", "Output", ["cavity", "exposure"]),
    ],
  ),
  filterNode(
    "histogram-equalize",
    "Histogram Equalize",
    "Redistribute height levels by their frequency, expanding underused elevation bands. Strength blends with the original field.",
    [param("strength", "Strength", "number", 1, 0, 1)],
  ),
  filterNode(
    "pixelate-field",
    "Pixelate Field",
    "Create square pixel blocks in any scalar field. Useful for retro terrain and mask styling; preserves image dimensions.",
    [
      param("blockSize", "Block size (px)", "integer", 8, 1, 256),
      enumParam("mode", "Sampling", ["average", "center"]),
    ],
  ),
  filterNode(
    "directional-blur",
    "Directional Blur",
    "Smooth horizontally, vertically, or in both directions.",
    [
      param("radius", "Radius", "integer", 2, 1, 20),
      enumParam("direction", "Direction", ["both", "horizontal", "vertical"]),
    ],
  ),
  filterNode(
    "height-band-mask",
    "Height Band Mask",
    "Select a height interval with optional soft edges; reverse start and end to invert the mask.",
    [
      param("low", "Band start", "number", 0.35, 0, 1),
      param("high", "Band end", "number", 0.55, 0, 1),
      param("feather", "Soft edge", "number", 0.05, 0, 1),
    ],
  ),
  filterNode(
    "slope-mask",
    "Slope Mask",
    "Select a slope interval with soft edges; reverse start and end to select its complement.",
    [
      param("strength", "Slope sensitivity", "number", 4, 0, 100),
      param("low", "Slope start", "number", 0.25, 0, 1),
      param("high", "Slope end", "number", 0.75, 0, 1),
      param("feather", "Soft edge", "number", 0.05, 0, 1),
    ],
  ),
  filterNode("slope", "Slope Filter", "Extract slope magnitude as a grayscale field.", [
    param("strength", "Strength", "number", 4, 0, 100),
  ]),
  filterNode("sharpen", "Sharpen", "Enhance terrain detail using unsharp masking.", [
    param("radius", "Blur radius", "integer", 2, 1, 20),
    param("amount", "Amount", "number", 1.5, 0, 10),
  ]),
  filterNode(
    "distance-transform",
    "Distance Transform",
    "Distance to pixels at or above threshold.",
    [
      param("threshold", "Threshold", "number", 0.5, 0, 1),
      param("maxDistance", "Distance range (px)", "number", 64, 1, 2048),
    ],
  ),
  filterNode(
    "river-carving",
    "River Carving (stylized)",
    "Simple low-slope carving effect; not hydrological routing.",
    [
      param("threshold", "Slope threshold", "number", 0.3, 0, 1),
      param("depth", "Depth", "number", 0.2, 0, 1),
    ],
  ),
  combineNode(
    "domain-warp",
    "Domain Warp",
    "Displace A along a direction using B as a displacement field.",
    [
      param("strength", "Strength", "number", 0.15, 0, 2),
      param("angle", "Angle", "number", 90, 0, 360),
      param("inputStart", "Input start", "number", 0, 0, 1),
      param("inputEnd", "Input end", "number", 1, 0, 1),
    ],
  ),
  combineNode("height-select", "Height Select", "Select B based on the height values of A.", [
    param("threshold", "Threshold", "number", 0.5, 0, 1),
    param("softness", "Soft edge", "number", 0.1, 0.0001, 1),
  ]),
  combineNode("slope-blend", "Slope Blend", "Blend B into A on steeper slopes of A.", [
    param("slopeStrength", "Slope sensitivity", "number", 8, 0, 100),
    param("threshold", "Threshold", "number", 0.3, 0, 1),
    param("softness", "Soft edge", "number", 0.2, 0.0001, 1),
  ]),
];
