export const definition = {
  native: { category: "A", implemented: true, generator: false },
  type: "mask-painter", label: "Mask Painter", category: "Masks",
  description: "Paint a non-destructive grayscale mask over an incoming heightmap. Edit strokes in Properties.",
  inputs: [{ id: "heightmap", label: "Canvas / Heightmap", type: "heightmap" }],
  outputs: [{ id: "heightmap", label: "Painted mask", type: "heightmap" }],
  parameters: [
    { id: "background", label: "Background", type: "number", default: 0, min: 0, max: 1 },
    { id: "useInput", label: "Start from input heights", type: "boolean", default: false },
    { id: "invert", label: "Invert mask", type: "boolean", default: false },
  ],
};
