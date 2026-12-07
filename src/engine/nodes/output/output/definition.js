// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "special", implemented: false, status: "terminal", generator: false },
  "type": "output",
  "label": "Terrain Output (Terrain)",
  "category": "Output",
  "description": "Terrain preview from Heightmap; optional material and map inputs define project export channels.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    },
    { "id": "albedo", "label": "Albedo (textured terrain)", "type": "heightmap", "optional": true },
    { "id": "normal", "label": "Normal", "type": "heightmap", "optional": true },
    { "id": "bump", "label": "Bump", "type": "heightmap", "optional": true },
    { "id": "roughness", "label": "Roughness", "type": "heightmap", "optional": true }
  ],
  "outputs": [],
  "parameters": []
};
