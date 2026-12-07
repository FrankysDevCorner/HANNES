// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "passthrough", generator: false },
  "type": "multi-channel-output",
  "label": "Multi-Channel Output",
  "category": "Output",
  "description": "Collect optional terrain, masks and water-flow channels for inspection and downstream processing. Right-click Export to package all available channels.",
  "inputs": [
    {
      "id": "terrain",
      "label": "Heightmap",
      "type": "heightmap",
      "optional": true
    },
    {
      "id": "river",
      "label": "River mask",
      "type": "heightmap",
      "optional": true
    },
    {
      "id": "sediment",
      "label": "Sediment",
      "type": "heightmap",
      "optional": true
    },
    {
      "id": "erosion",
      "label": "Erosion mask",
      "type": "heightmap",
      "optional": true
    },
    {
      "id": "flow",
      "label": "Water flow",
      "type": "vector-field",
      "optional": true
    }
  ],
  "outputs": [
    {
      "id": "terrain",
      "label": "Heightmap",
      "type": "heightmap"
    },
    {
      "id": "river",
      "label": "River mask",
      "type": "heightmap"
    },
    {
      "id": "sediment",
      "label": "Sediment",
      "type": "heightmap"
    },
    {
      "id": "erosion",
      "label": "Erosion mask",
      "type": "heightmap"
    },
    {
      "id": "flow",
      "label": "Water flow",
      "type": "vector-field"
    }
  ],
  "parameters": []
};
