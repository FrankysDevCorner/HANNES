// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "terrain-aspect",
  "label": "Terrain Aspect",
  "category": "Filters",
  "description": "Analyze downslope direction as a normalized angle (east=0, south=.25, west=.5, north=.75); separate flatness mask. Pair with the existing Slope Filter for slope magnitude.",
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
      "label": "Aspect direction",
      "type": "heightmap"
    },
    {
      "id": "flat",
      "label": "Flat areas",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "flatThreshold",
      "label": "Flat threshold",
      "type": "number",
      "default": 0.001,
      "min": 0,
      "max": 1
    }
  ]
};
