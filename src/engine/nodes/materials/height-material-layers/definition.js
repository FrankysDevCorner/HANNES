// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "height-material-layers",
  "label": "Height Material Layers",
  "category": "Materials",
  "description": "Assign color, textures or Library PBR Sets to elevation-based material layers. Height values are not modified. Material data exposes the elevation-based channel weights for Material Mask.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Textured terrain",
      "type": "heightmap"
    },
    {"id": "material", "label": "Material data", "type": "material"}
  ],
  "parameters": [
    {
      "id": "height1",
      "label": "Sand height",
      "type": "number",
      "default": 0.08,
      "min": 0,
      "max": 1
    },
    {
      "id": "height2",
      "label": "Grass height",
      "type": "number",
      "default": 0.36,
      "min": 0,
      "max": 1
    },
    {
      "id": "height3",
      "label": "Rock height",
      "type": "number",
      "default": 0.68,
      "min": 0,
      "max": 1
    },
    {
      "id": "height4",
      "label": "Snow height",
      "type": "number",
      "default": 0.92,
      "min": 0,
      "max": 1
    }
  ]
};
