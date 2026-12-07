// Shared defaults and parameter resolution for engine and editor.
export const DEFAULT_MATERIAL_LAYERS = Object.freeze([
  Object.freeze({ name: "Sand", height: 0.08, color: "#c9b486" }),
  Object.freeze({ name: "Grass", height: 0.36, color: "#608a50" }),
  Object.freeze({ name: "Rock", height: 0.68, color: "#777d80" }),
  Object.freeze({ name: "Snow", height: 0.92, color: "#e6ebee" }),
]);

export function materialLayerParameters(parameters = {}) {
  if (Array.isArray(parameters.layers)) return parameters.layers;
  // Current node definitions and bundled templates still use numbered controls.
  return DEFAULT_MATERIAL_LAYERS.map((layer, i) => ({
    ...layer,
    height: parameters[`height${i + 1}`] ?? layer.height,
    color: parameters[`color${i + 1}`] ?? layer.color,
    texture: parameters[`texture${i + 1}`] ?? null,
  }));
}
