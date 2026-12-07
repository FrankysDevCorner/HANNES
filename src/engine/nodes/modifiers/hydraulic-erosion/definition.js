export const definition = {
  native: { category: "D", implemented: true, generator: false },
  "type": "hydraulic-erosion",
  "label": "Hydraulic Erosion",
  "category": "Modifiers",
  "description": "Hydraulic erosion with net and gross material movement, suspended sediment and directional water flow.",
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
    },
    {
      "id": "netErosion",
      "label": "Net erosion",
      "type": "heightmap"
    },
    {
      "id": "netDeposition",
      "label": "Net deposition",
      "type": "heightmap"
    },
    {
      "id": "erosion",
      "label": "Gross erosion",
      "type": "heightmap"
    },
    {
      "id": "deposition",
      "label": "Gross deposition",
      "type": "heightmap"
    },
    {
      "id": "sediment",
      "label": "Suspended sediment",
      "type": "heightmap"
    },
    {
      "id": "flow",
      "label": "Water flow",
      "type": "vector-field"
    }
  ],
  "parameters": [
    {
      "id": "iterations",
      "label": "Iterations",
      "type": "integer",
      "default": 25,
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
      "id": "rainfall",
      "label": "Rainfall",
      "type": "number",
      "default": 0.08,
      "min": 0,
      "max": 1
    },
    {
      "id": "evaporation",
      "label": "Evaporation",
      "type": "number",
      "default": 0.2,
      "min": 0,
      "max": 1
    }
  ]
};
