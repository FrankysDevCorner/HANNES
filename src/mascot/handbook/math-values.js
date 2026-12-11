export const mathValuesNotes = {
    "math-expression": {
        "overview": "Safe mathematical scalar field. x/y normalized 0–1; h is optional input height. Use pi, e, sin, cos, clamp, mix, smoothstep, etc. Output is clamped by default. Optional input: Base terrain (optional) (heightmap). Output: Math field (heightmap).",
        "example": "Connect a compatible source to Base terrain (optional) → Math Expression → inspect Math field in a downstream preview.",
        "tips": "Start with the default settings and adjust Clamp to 0–1 one at a time while comparing previews. Base terrain (optional) is optional; compare behavior with and without the connection. Higher resolution may increase evaluation cost; check downstream compatibility."
    },
    "remap": {
        "overview": "Automatic detects observed minimum and maximum; Manual maps explicit input endpoints. Output endpoints may be any finite height.",
        "example": "Noise → Remap (Input 0.25–0.75, Output 0–1, Clamp enabled) → Output. Values below 0.25 become 0; values above 0.75 become 1.",
        "tips": "Flat automatic input maps to Output Start. Reverse output endpoints to invert. Manual input endpoints must differ.",
        "parameterNotes": {
            "inputStart": "Source value mapped to Output Start. The input interval is explicit; it is not measured from the map. Must differ from Input End.",
            "inputEnd": "Source value mapped to Output End. Together with Input Start, controls which height range is stretched or compressed.",
            "outputStart": "Result at Input Start. Set higher than Output End to reverse the mapped elevation gradient.",
            "outputEnd": "Result at Input End. The mapping is linear between the two endpoints.",
            "clamp": "When enabled, restricts the normalized input fraction to 0–1 before mapping. When disabled, values outside the input interval are extrapolated, potentially outside 0–1.",
            "mode": "Automatic detects extrema; Manual uses explicit endpoints."
        }
    },
    "vector-magnitude": {
        "overview": "Convert a vector field to a scalar heightmap: magnitude, X/Y components, angle, divergence, or curl. Signed values may need Normalize. Required input: Vector Field (vector-field). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Vector Field → Vector Magnitude → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Extract, Scale, Offset one at a time while comparing previews."
    },
    "curve-remap": {
        "overview": "Range/gamma remapping or five-anchor curve remapping. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Curve Remap → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Remap mode, Curve at 25%, Curve at 50%, Curve at 75% one at a time while comparing previews.",
        "parameterNotes": {
            "mode": "Selects between the available range/gamma and anchored-curve remapping modes.",
            "quarter": "Output curve anchor at 25% of the input domain.",
            "mid": "Output curve anchor at 50% of the input domain.",
            "threeQuarter": "Output curve anchor at 75% of the input domain.",
            "anchorLow": "Output curve anchor at the beginning of the input domain.",
            "anchorHigh": "Output curve anchor at the end of the input domain.",
            "strength": "Controls how strongly the remapping curve affects the input.",
            "smooth": "Enables smoother transitions between curve anchors.",
            "low": "Lower bound of the selected input range.",
            "high": "Upper bound of the selected input range.",
            "gamma": "Controls nonlinear redistribution of values in gamma mode.",
            "steps": "Number of quantization steps; zero disables stepped output."
        }
    },
};
