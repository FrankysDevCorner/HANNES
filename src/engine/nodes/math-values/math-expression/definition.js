// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "math-expression",
  "label": "Math Expression",
  "category": "Math & Values",
  "description": "Safe mathematical scalar field. x/y normalized 0–1; h is optional input height. Use pi, e, sin, cos, clamp, mix, smoothstep, etc. Output is clamped by default.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Base terrain (optional)",
      "type": "heightmap",
      "optional": true
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Math field",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "expression",
      "label": "Expression",
      "type": "text",
      "default": "0.5 + 0.25 * sin(x * 8 * pi) * cos(y * 8 * pi)"
    },
    {
      "id": "resolution",
      "label": "Resolution (no input)",
      "type": "integer",
      "default": 256,
      "min": 2,
      "max": 4096
    },
    {
      "id": "clamp",
      "label": "Clamp to 0–1",
      "type": "boolean",
      "default": true
    }
  ]
};

import { mathExpression } from "./implementation.js";
export const execute = (inputs, parameters) => mathExpression(inputs.heightmap, parameters);
