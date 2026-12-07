// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "repeat",
  "label": "Repeat",
  "description": "Repeat terrain within the current canvas.",
  "category": "Modifiers",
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
      "label": "Heightmap",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "countX",
      "label": "Repeat X",
      "type": "integer",
      "default": 2,
      "min": 1,
      "max": 16
    },
    {
      "id": "countY",
      "label": "Repeat Y",
      "type": "integer",
      "default": 2,
      "min": 1,
      "max": 16
    },
    {
      "id": "mirrored",
      "label": "Mirrored repeat",
      "type": "boolean",
      "default": false
    }
  ]
};
