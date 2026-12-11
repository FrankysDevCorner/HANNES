export const definition = {
    native: { category: "C", implemented: true, generator: false },
    type: "inverse-erosion", label: "Inverse Erosion", category: "Modifiers",
    description: "Grow branching ridges using an optional river/catchment mask; without a mask, use local valley structure. Stylized, not hydrological simulation.",
    inputs: [{ id: "heightmap", label: "Terrain", type: "heightmap" }, { id: "rivers", label: "River / flow mask (optional)", type: "heightmap", optional: true }],
    outputs: [{ id: "heightmap", label: "Raised terrain", type: "heightmap" }],
    parameters: [{ id: "strength", label: "Growth strength", type: "number", default: 0.3, min: 0, max: 1, step: 0.01 }, { id: "threshold", label: "Mask threshold", type: "number", default: 0.35, min: 0, max: 1, step: 0.01 }, { id: "spread", label: "Ridge spread (pixels)", type: "integer", default: 3, min: 0, max: 20 }]
};
