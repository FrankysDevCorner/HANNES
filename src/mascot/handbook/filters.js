export const filtersNotes = {
    "color-region-extractor": {
        "overview": "Extract a soft grayscale mask from an imported image by matching a selected RGB color. Click the image preview to pick a color. Output: Color mask (heightmap).",
        "example": "Add Color Region Extractor → connect Color mask to a compatible downstream node or output for inspection.",
        "tips": "Start with the default settings and adjust Source image, Target color, Color tolerance, Soft edge one at a time while comparing previews. Higher resolution may increase evaluation cost; check downstream compatibility."
    },
    "gaussian-blur": {
        "overview": "Smooths local variations in an input field. Useful for softening sharp edges or noisy masks.",
        "example": "Noise → Gaussian Blur → Output",
        "tips": "Start with a small blur radius so that large terrain features are preserved.",
        "parameterNotes": {
            "radius": "Controls the neighborhood used for smoothing; larger radii remove broader details.",
            "strength": "Blends between the original field and the blurred result."
        }
    },
    "normal-map-generator": {
        "overview": "Create a tangent-space RGB normal map from any connected scalar field. Export PNG or send directly to Material Studio. Required input: Height / detail field (heightmap). Output: Normal preview (heightmap).",
        "example": "Connect a compatible source to Height / detail field → Normal Map Generator → inspect Normal preview in a downstream preview.",
        "tips": "Start with the default settings and adjust Normal strength, Invert X (red), Invert Y (green) one at a time while comparing previews."
    },
    "bump-map-generator": {
        "overview": "Generate a grayscale bump texture from a scalar field. Required input: Source field (heightmap). Output: Bump preview (heightmap).",
        "example": "Connect a compatible source to Source field → Bump Map Generator → inspect Bump preview in a downstream preview.",
        "tips": "Start with the default settings and adjust Detail strength, Contrast, Invert one at a time while comparing previews."
    },
    "roughness-map-generator": {
        "overview": "Generate a grayscale roughness texture from a scalar field. Required input: Source field (heightmap). Output: Roughness preview (heightmap).",
        "example": "Connect a compatible source to Source field → Roughness Map Generator → inspect Roughness preview in a downstream preview.",
        "tips": "Start with the default settings and adjust Minimum roughness, Maximum roughness, Contrast, Invert one at a time while comparing previews."
    },
    "terrain-aspect": {
        "overview": "Analyze downslope direction as a normalized angle (east=0, south=.25, west=.5, north=.75); separate flatness mask. Pair with the existing Slope Filter for slope magnitude. Required input: Heightmap (heightmap). Outputs: Aspect direction (heightmap), Flat areas (heightmap).",
        "example": "Connect a compatible source to Heightmap → Terrain Aspect → inspect Aspect direction in a downstream preview.",
        "tips": "Start with the default settings and adjust Flat threshold one at a time while comparing previews."
    },
    "gradient-field": {
        "overview": "Convert scalar-field slopes to 2D vectors. Required input: Scalar Field (heightmap). Output: Vector Field (vector-field).",
        "example": "Connect a compatible source to Scalar Field → Gradient Field → inspect Vector Field in a downstream preview.",
        "tips": "Start with the default settings and adjust Strength one at a time while comparing previews."
    },
    "curl-field": {
        "overview": "Create a tangential flow field by rotating the scalar gradient 90 degrees. Required input: Scalar Field (heightmap). Output: Vector Field (vector-field).",
        "example": "Connect a compatible source to Scalar Field → Curl Field → inspect Vector Field in a downstream preview.",
        "tips": "Start with the default settings and adjust Strength one at a time while comparing previews."
    },
    "curvature-analysis": {
        "overview": "Identify local ridges and valleys; signed output uses 0.5 for flat terrain. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Curvature Analysis → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Sample radius (px), Strength, Output one at a time while comparing previews."
    },
    "terrain-cavity": {
        "overview": "Approximate local terrain enclosure for material masks; not ray-traced ambient occlusion. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Terrain Cavity → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Sample radius (px), Strength, Output one at a time while comparing previews."
    },
    "histogram-equalize": {
        "overview": "Redistribute height levels by their frequency, expanding underused elevation bands. Strength blends with the original field. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Histogram Equalize → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Strength one at a time while comparing previews.",
        "parameterNotes": {
            "strength": "Mixes the original field with the histogram-equalized result."
        }
    },
    "pixelate-field": {
        "overview": "Create square pixel blocks in any scalar field. Useful for retro terrain and mask styling; preserves image dimensions. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Pixelate Field → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Block size (px), Sampling one at a time while comparing previews.",
        "parameterNotes": {
            "blockSize": "Side length of each square sample block, measured in raster pixels.",
            "mode": "Selects how the value representing each block is sampled."
        }
    },
    "directional-blur": {
        "overview": "Smooth horizontally, vertically, or in both directions. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Directional Blur → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Radius, Direction one at a time while comparing previews.",
        "parameterNotes": {
            "radius": "Controls the blur neighborhood along the selected direction.",
            "direction": "Chooses horizontal, vertical or combined smoothing."
        }
    },
    "slope": {
        "overview": "Extract slope magnitude as a grayscale field. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Slope Filter → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Strength one at a time while comparing previews.",
        "parameterNotes": {
            "strength": "Scales the calculated slope magnitude before producing the grayscale output."
        }
    },
    "contour-lines": {
        "overview": "Generate elevation contour lines and discrete topographic bands from a heightmap. Required input: Heightmap (heightmap). Outputs: Contour lines (heightmap), Elevation bands (heightmap).",
        "example": "Connect a compatible source to Heightmap → Contour Lines → inspect Contour lines in a downstream preview.",
        "tips": "Start with the default settings and adjust Contour levels, Line thickness, Elevation offset one at a time while comparing previews.",
        "parameterNotes": {
            "levels": "Number of elevation bands or contour intervals.",
            "thickness": "Controls the visible thickness of the contour lines.",
            "offset": "Shifts where the contour levels fall along the elevation range."
        }
    },
    "sharpen": {
        "overview": "Enhance terrain detail using unsharp masking. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Sharpen → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Blur radius, Amount one at a time while comparing previews.",
        "parameterNotes": {
            "radius": "Blur neighborhood used to estimate the detail that will be emphasized.",
            "amount": "Controls how much of the estimated detail is added back to sharpen the field."
        }
    },
    "distance-transform": {
        "overview": "Distance to pixels at or above threshold. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Distance Transform → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Threshold, Distance range (px) one at a time while comparing previews.",
        "parameterNotes": {
            "threshold": "Input values at or above this threshold are treated as selected pixels.",
            "maxDistance": "Distance range in raster pixels used to scale the output."
        }
    },
};
