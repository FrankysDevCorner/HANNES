// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "tectonic-plates",
  "label": "Tectonic Plates",
  "category": "Generators",
  "description": "Stylized plate boundaries and uplift ridges; not a physical simulation.",
  "inputs": [],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "resolution",
      "label": "Resolution",
      "type": "integer",
      "default": 256,
      "min": 2,
      "max": 4096
    },
    {
      "id": "seed",
      "label": "Seed",
      "type": "integer",
      "default": 42,
      "min": 0
    },
    {
      "id": "plates",
      "label": "Plate density",
      "type": "integer",
      "default": 8,
      "min": 1,
      "max": 100
    },
    {
      "id": "strength",
      "label": "Uplift strength",
      "type": "number",
      "default": 0.8,
      "min": 0,
      "max": 1
    }
  ]
};
