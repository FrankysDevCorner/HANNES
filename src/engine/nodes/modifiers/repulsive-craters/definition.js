export const definition = {
    native: { category: "A", implemented: true, generator: false },
    type: "repulsive-craters", label: "Repulsive Craters", category: "Modifiers",
    description: "Place craters on existing terrain, pushing crater centers apart through deterministic repulsion before stamping. Stylized effect.",
    inputs: [{ id: "heightmap", label: "Terrain", type: "heightmap" }], outputs: [{ id: "heightmap", label: "Crater terrain", type: "heightmap" }],
    parameters: [{ id: "seed", label: "Seed", type: "integer", default: 42, min: 1, max: 99999 }, { id: "count", label: "Crater count", type: "integer", default: 18, min: 1, max: 120 }, { id: "radius", label: "Crater radius", type: "number", default: 0.07, min: 0.005, max: 0.25, step: 0.005 }, { id: "repulsion", label: "Repulsion", type: "number", default: 0.7, min: 0, max: 1, step: 0.01 }, { id: "depth", label: "Crater depth", type: "number", default: 0.25, min: 0, max: 1, step: 0.01 }, { id: "rim", label: "Rim height", type: "number", default: 0.12, min: 0, max: 1, step: 0.01 }]
};
