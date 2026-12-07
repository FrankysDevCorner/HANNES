// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "D", implemented: true, generator: false },
  "type": "thermal-erosion",
  "label": "Thermal Erosion",
  "category": "Modifiers",
  "description": "Simulate gradual downhill redistribution of loose terrain material.",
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
      "label": "Eroded terrain",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "iterations",
      "label": "Iterations",
      "type": "integer",
      "default": 15,
      "min": 1,
      "max": 200
    },
    {
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 0.65,
      "min": 0,
      "max": 1
    },
    {
      "id": "talus",
      "label": "Talus threshold",
      "type": "number",
      "default": 0.005,
      "min": 0,
      "max": 1
    }
  ]
};
