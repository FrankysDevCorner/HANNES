// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "D", implemented: true, generator: true },
  "type": "reaction-diffusion",
  "label": "Reaction Diffusion",
  "category": "Generators",
  "description": "Gray-Scott reaction-diffusion patterns with deterministic seeded initialization.",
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
      "id": "iterations",
      "label": "Iterations",
      "type": "integer",
      "default": 120,
      "min": 1,
      "max": 500
    },
    {
      "id": "feed",
      "label": "Feed rate",
      "type": "number",
      "default": 0.0367,
      "min": 0,
      "max": 0.1,
      "step": 0.0001
    },
    {
      "id": "kill",
      "label": "Kill rate",
      "type": "number",
      "default": 0.0649,
      "min": 0,
      "max": 0.1,
      "step": 0.0001
    }
  ]
};
