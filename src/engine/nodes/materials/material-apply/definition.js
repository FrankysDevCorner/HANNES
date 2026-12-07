// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "material-apply",
  "label": "Material Apply",
  "category": "Advanced Materials",
  "description": "Apply material data from another node or group to a heightmap without changing its geometry.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    },
    {
      "id": "material",
      "label": "Material data",
      "type": "material"
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Textured terrain",
      "type": "heightmap"
    }
  ],
  "parameters": []
};
