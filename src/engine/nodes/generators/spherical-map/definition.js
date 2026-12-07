/** Seamless global elevation sampled from a continuous 3D noise field. */
import { generateSphericalMap } from "./implementation.js";
export const definition = {
  native: { category: "C", implemented: false, status: "special", generator: false },
  type: "spherical-map", label: "Spherical Map Generator", category: "Generators",
  description: "Create a seamless equirectangular planet heightmap using spherical 3D noise sampling. Optionally wrap an existing heightmap into a seamless spherical field, or generate 3D noise without an input. Connect to Planet Output.",
  inputs: [{ id: "heightmap", label: "Source heightmap (optional)", type: "heightmap", optional: true }], outputs: [{ id: "heightmap", label: "Spherical heightmap", type: "heightmap" }],
  parameters: [
    { id: "sourceBlend", label: "Input influence", type: "number", default: 1, min: 0, max: 1, step: 0.05 },
    { id: "resolution", label: "Width", type: "integer", default: 512, min: 8, max: 4096 },
    { id: "seed", label: "Seed", type: "integer", default: 42, min: 0, max: 2147483647 },
    { id: "scale", label: "Feature scale", type: "number", default: 3, min: 0.1, max: 64, step: 0.1 },
    { id: "octaves", label: "Octaves", type: "integer", default: 5, min: 1, max: 10 },
    { id: "roughness", label: "Roughness", type: "number", default: 0.55, min: 0.05, max: 0.95, step: 0.05 },
  ],
};
export const execute = (inputs, parameters) => generateSphericalMap(parameters, inputs.heightmap);
