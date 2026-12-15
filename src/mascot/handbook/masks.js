export const masksNotes = {
    "radial-mask": {
        "overview": "Create a circular grayscale selection field. White means affected; black means unaffected. Output: Mask (grayscale) (heightmap).",
        "example": "Add Radial Mask → connect Mask (grayscale) to a compatible downstream node or output for inspection.",
        "tips": "Start with the default settings and adjust Center X, Center Y, Radius, Soft edge one at a time while comparing previews. Higher resolution may increase evaluation cost; check downstream compatibility.",
        "parameterNotes": {
            "resolution": "Width and height of the generated square mask.",
            "centerX": "Horizontal center of the circular selection.",
            "centerY": "Vertical center of the circular selection.",
            "radius": "Radius of the selected circular area.",
            "softness": "Controls how gradually the circle fades at its edge.",
            "invert": "Selects the outside rather than the inside of the circle."
        }
    },
    "threshold-mask": {
        "overview": "Creates a selection mask by testing field values against a threshold. Use it to isolate particular height ranges or regions.",
        "example": "Noise → Threshold Mask → Mask-aware operation",
        "tips": "Adjust the threshold while watching the mask preview. Hard boundaries may need subsequent smoothing.",
        "parameterNotes": {
            "threshold": "Value at which the incoming field is separated into lower and higher regions.",
            "softness": "Adds a gradual transition around the threshold instead of a hard cutoff.",
            "contrast": "Adjusts the contrast of the resulting mask.",
            "invert": "Reverses the selected and unselected regions."
        }
    },
    "combine-masks": {
        "overview": "Compose two grayscale masks using multiply, add, subtract, min or max. Required inputs: Mask A (heightmap), Mask B (heightmap). Output: Mask (grayscale) (heightmap).",
        "example": "Connect compatible sources to Mask A and Mask B → Combine Masks. Inspect Mask (grayscale) in the node preview.",
        "tips": "Start with the default settings and adjust Operation, Invert A, Invert B one at a time while comparing previews.",
        "parameterNotes": {
            "operation": "Selects the mathematical rule used to combine the two mask values per sample.",
            "invertA": "Inverts mask A before the combination.",
            "invertB": "Inverts mask B before the combination."
        }
    },
    "mask-painter": {
        "overview": "Paint a non-destructive grayscale mask over an incoming heightmap. Edit strokes in Properties. Required input: Canvas / Heightmap (heightmap). Output: Painted mask (heightmap).",
        "example": "Connect a compatible source to Canvas / Heightmap → Mask Painter → inspect Painted mask in a downstream preview.",
        "tips": "Start with the default settings and adjust Background, Start from input heights, Invert mask one at a time while comparing previews."
    },
    "field-painter": {
        "overview": "Paint heights, masks, material weights or scalar fields. All modes output a scalar heightmap-compatible field. Strokes are stored with the node. Optional input: Base field (optional) (heightmap). Output: Painted field (heightmap).",
        "example": "Connect a compatible source to Base field (optional) → Field Painter → inspect Painted field in a downstream preview.",
        "tips": "Start with the default settings and adjust Field type, Background (without input), Clamp to 0–1, Invert (0–1) one at a time while comparing previews. Base field (optional) is optional; compare behavior with and without the connection. Higher resolution may increase evaluation cost; check downstream compatibility."
    },
    "height-band-mask": {
        "overview": "Select a height interval with optional soft edges; reverse start and end to invert the mask. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Height Band Mask → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Band start, Band end, Soft edge one at a time while comparing previews.",
        "parameterNotes": {
            "low": "Beginning of the selected height interval. If the start exceeds the end, the selection is inverted.",
            "high": "End of the selected height interval. Together with Band start it defines the selected elevation band.",
            "feather": "Softens the transition at the band boundaries; zero gives a harder selection."
        }
    },
    "slope-mask": {
        "overview": "Select a slope interval with soft edges; reverse start and end to select its complement. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Slope Mask → inspect Heightmap in a downstream preview.",
        "tips": "For a 100 m square with a 40 m vertical range, choose Degrees and set End to 15 for gentle slopes. Match the dimensions to your engine.",
        "parameterNotes": {
            "units": "Relative uses sample differences. Degrees measures the gradient at world scale.",
            "sizeX": "Physical width from left to right in metres.",
            "sizeY": "Physical length from top to bottom in metres.",
            "heightSpan": "Vertical distance in metres between heights 0 and 1.",
            "minAngle": "First angle in degrees. Reverse the endpoints to invert the mask.",
            "maxAngle": "Second angle in degrees. Zero is flat and 90 is vertical.",
            "softnessDeg": "Transition outside the angle range, in degrees.",
            "strength": "Scales the measured slope before testing it against the selected interval.",
            "low": "Lower boundary of the slope interval; setting it above the upper boundary selects the complement.",
            "high": "Upper boundary of the slope interval.",
            "feather": "Softens transitions at the interval boundaries."
        }
    },
    "material-mask": {
        "overview": "Modify selected material distribution channels without changing terrain heights.",
        "example": "Connect material data and a control mask. Enter channels such as 1, 3, 12.",
        "tips": "Multiply keeps white regions; Erase removes white regions. Normalize optionally adjusts all weights."
    },
    "spline": {
        "overview": "Draw normalized editable curves. Outputs a profile mask and distance to nearest curve, normalized by the unit-square diagonal.",
        "example": "Spline → Combine → Terrain Output",
        "tips": "Click to add points, drag to move them. Selected point width multiplier defaults to 1. Closed curves support outline, fill and soft-fill. Use global Undo/Redo."
    },
};
