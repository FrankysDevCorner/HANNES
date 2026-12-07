// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "passthrough", generator: false },
  "type": "reroute-material",
  "label": "Reroute (material)",
  "category": "Other",
  "description": "Pass data through unchanged when enabled; disconnect the output when disabled.",
  "inputs": [
    {
      "id": "in",
      "label": "In",
      "type": "material"
    }
  ],
  "outputs": [
    {
      "id": "out",
      "label": "Out",
      "type": "material"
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
