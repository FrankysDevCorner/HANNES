export const compositingNotes = {
    "combine": {
        "overview": "Combines two equal-sized heightmaps using arithmetic, comparisons, smoothstep or linear blend.",
        "example": "Noise + Noise → Combine → Remap (Automatic) → Output.",
        "tips": "Both inputs must have identical raster dimensions. With Clamp enabled, values below 0 become 0 and above 1 become 1; this can discard information before downstream processing.",
        "parameterNotes": {
            "operation": "Add, subtract, absolute difference, multiply, min, max, average, blend, power, divide, modulo, greater, less or smoothstep.",
            "clamp": "Restricts the combined result to 0–1 when enabled. Disable it to retain negative differences or sums above 1 for later processing.",
            "blend": "Linear interpolation from A to B.",
            "width": "Transition width for smoothstep."
        }
    },
    "masked-blend": {
        "overview": "Blend terrain B into terrain A only where the mask is white. Required inputs: Heightmap A (heightmap), Heightmap B (heightmap), Mask (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect compatible sources to Heightmap A and Heightmap B and Mask → Masked Blend. Inspect Heightmap in the node preview.",
        "tips": "Start with the default settings and adjust Strength, Invert mask one at a time while comparing previews.",
        "parameterNotes": {
            "strength": "Controls the contribution of terrain B in regions selected by the mask.",
            "invertMask": "Reverses the mask so previously protected areas receive the blend."
        }
    },
    "domain-warp": {
        "overview": "Displace A along a direction using B as a displacement field. Required inputs: Field A (heightmap), Field B (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect compatible sources to Field A and Field B → Domain Warp. Inspect Heightmap in the node preview.",
        "tips": "Start with the default settings and adjust Strength, Angle, Input start, Input end one at a time while comparing previews.",
        "parameterNotes": {
            "strength": "Controls how far field B displaces the sampling position of field A.",
            "angle": "Sets the direction of displacement.",
            "inputStart": "Lower value of B mapped into the displacement range.",
            "inputEnd": "Upper value of B mapped into the displacement range."
        }
    },
    "field-interference": {
        "overview": "Combine two scalar fields using constructive/destructive wave interference, beating or phase modulation. Required inputs: Field A (heightmap), Field B (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect compatible sources to Field A and Field B → Field Interference. Inspect Heightmap in the node preview.",
        "tips": "Start with the default settings and adjust Mode, Frequency, Phase (degrees), Blend one at a time while comparing previews."
    },
    "height-select": {
        "overview": "Select B based on the height values of A. Required inputs: Field A (heightmap), Field B (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect compatible sources to Field A and Field B → Height Select. Inspect Heightmap in the node preview.",
        "tips": "Start with the default settings and adjust Threshold, Soft edge one at a time while comparing previews.",
        "parameterNotes": {
            "threshold": "Value of field A used to decide where field B is selected.",
            "softness": "Smooths the transition around the selection threshold."
        }
    },
    "slope-blend": {
        "overview": "Blend B into A on steeper slopes of A. Required inputs: Field A (heightmap), Field B (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect compatible sources to Field A and Field B → Slope Blend. Inspect Heightmap in the node preview.",
        "tips": "Start with the default settings and adjust Slope sensitivity, Threshold, Soft edge one at a time while comparing previews.",
        "parameterNotes": {
            "slopeStrength": "Scales slope measurements from field A before applying the blend mask.",
            "threshold": "Slope value at which the blend starts to select field B.",
            "softness": "Softens the transition between fields A and B."
        }
    },
    "terrain-composer": {
        "overview": "Merges independent square heightmaps in a square grid, blending reflected edge bands without changing the output dimensions.",
        "example": "Four 256 × 256 Noise generators → Terrain Composer (2 × 2) → Simple Output.",
        "tips": "All inputs must match Tile Resolution. Choose a smaller grid before increasing tile resolution if necessary. Grid changes cannot remove connected or exposed inputs. Open Terrain Layout Studio to swap tile positions visually and apply the layout.",
        "parameterNotes": {
            "tileResolution": "Required resolution of each input tile (32–4096, step 32; grid must fit the output cap).",
            "gridSize": "Number of rows and columns; options depend on the 4096 output limit.",
            "blendWidth": "Total transition width as a percentage of one tile.",
            "blendMode": "Smooth uses smoothstep weights; Linear uses linear weights."
        }
    },
};
