// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "passthrough", generator: false },
  "type": "reroute-vector-field",
  "label": "Reroute (vector-field)",
  "category": "Other",
  "description": "Pass data through unchanged when enabled; disconnect the output when disabled.",
  "inputs": [
    {
      "id": "in",
      "label": "In",
      "type": "vector-field"
    }
  ],
  "outputs": [
    {
      "id": "out",
      "label": "Out",
      "type": "vector-field"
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
