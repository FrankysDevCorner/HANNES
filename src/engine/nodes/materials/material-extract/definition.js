// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "material-extract",
  "label": "Material Extract",
  "category": "Advanced Materials",
  "description": "Extract material layers and distribution masks from a textured terrain as a reusable material data stream.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Textured terrain",
      "type": "heightmap"
    }
  ],
  "outputs": [
    {
      "id": "material",
      "label": "Material data",
      "type": "material"
    }
  ],
  "parameters": []
};
