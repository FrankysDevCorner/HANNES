// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "glacier-carver",
  "label": "Glacier Carver",
  "category": "Modifiers",
  "description": "Stylized U-shaped glacial valley carved into an existing heightmap; not a physical glacier simulation.",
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
      "label": "Carved terrain",
      "type": "heightmap"
    },
    {
      "id": "valley",
      "label": "Valley mask",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "angle",
      "label": "Valley direction (degrees)",
      "type": "number",
      "default": 25,
      "min": 0,
      "max": 360
    },
    {
      "id": "center",
      "label": "Valley offset",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "width",
      "label": "Valley half-width",
      "type": "number",
      "default": 0.16,
      "min": 0.01,
      "max": 0.7
    },
    {
      "id": "depth",
      "label": "Carving depth",
      "type": "number",
      "default": 0.22,
      "min": 0,
      "max": 1
    },
    {
      "id": "flatness",
      "label": "Floor flatness",
      "type": "number",
      "default": 2.5,
      "min": 1,
      "max": 8
    },
    {
      "id": "meander",
      "label": "Valley meander",
      "type": "number",
      "default": 0.08,
      "min": 0,
      "max": 0.3
    },
    {
      "id": "frequency",
      "label": "Meander frequency",
      "type": "number",
      "default": 1.5,
      "min": 0,
      "max": 8
    }
  ]
};
