// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "reroute-heightmap",
  "label": "Reroute (heightmap)",
  "category": "Other",
  "description": "Pass data through unchanged when enabled; disconnect the output when disabled.",
  "inputs": [
    {
      "id": "in",
      "label": "In",
      "type": "heightmap"
    }
  ],
  "outputs": [
    {
      "id": "out",
      "label": "Out",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "enabled",
      "label": "Connection enabled",
      "type": "boolean",
      "default": true
    }
  ]
};
