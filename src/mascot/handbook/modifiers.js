export const modifiersNotes = {
    "transform": {
        "overview": "Invert (1−h), multiply and offset heights. Disable Clamp to 0–1 to preserve signed or out-of-range results; a negative Scale performs true negation. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Transform → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Invert, Scale (signed multiplier), Offset (signed), Clamp to 0–1 one at a time while comparing previews.",
        "parameterNotes": {
            "invert": "Replaces each input value h with 1 − h before applying the remaining controls.",
            "scale": "Multiplies the height values; negative values reverse their sign.",
            "offset": "Adds a constant to the transformed values.",
            "clamp": "Limits output values to the 0–1 interval when enabled."
        }
    },
    "spatial-transform": {
        "overview": "Rotate, scale and translate terrain coordinates. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Spatial Transform → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Rotation (degrees), Scale, Translate X, Translate Y one at a time while comparing previews.",
        "parameterNotes": {
            "rotation": "Rotates the sampling coordinates in degrees.",
            "zoom": "Scales the sampled terrain coordinates.",
            "translateX": "Shifts the sampling position horizontally.",
            "translateY": "Shifts the sampling position vertically.",
            "boundary": "Selects how sampling behaves beyond the source field edges."
        }
    },
    "mirror": {
        "overview": "Flip the terrain horizontally or vertically. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Mirror → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Axis one at a time while comparing previews.",
        "parameterNotes": {
            "axis": "Chooses whether the heightmap is flipped horizontally or vertically."
        }
    },
    "repeat": {
        "overview": "Repeat terrain within the current canvas. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Repeat → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Repeat X, Repeat Y, Mirrored repeat one at a time while comparing previews.",
        "parameterNotes": {
            "countX": "Number of horizontal repetitions within the output area.",
            "countY": "Number of vertical repetitions within the output area.",
            "mirrored": "Alternates mirrored copies to change how repeated tile boundaries meet."
        }
    },
    "crop": {
        "overview": "Select a region and resample it to the current canvas resolution. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Crop → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Start X, Start Y, Width, Height one at a time while comparing previews.",
        "parameterNotes": {
            "startX": "Horizontal origin of the source region to extract.",
            "startY": "Vertical origin of the source region to extract.",
            "cropWidth": "Width of the extracted source region before resampling.",
            "cropHeight": "Height of the extracted source region before resampling."
        }
    },
    "spatial-warp": {
        "overview": "Distort terrain coordinates using deterministic noise. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Warp → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Amount, Frequency, Seed, Boundary one at a time while comparing previews. Keep the same Seed when comparing other settings so the generated pattern stays reproducible.",
        "parameterNotes": {
            "amount": "Controls the strength of the coordinate displacement.",
            "frequency": "Controls the spatial frequency of the distortion pattern.",
            "seed": "Changes the deterministic distortion pattern.",
            "boundary": "Controls sampling beyond the source edges after displacement."
        }
    },
    "geological-forces": {
        "overview": "Stylized geological deformation of an existing heightmap; not a physical tectonics simulation. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Geological Forces → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Force, Strength, Direction (degrees), Center X one at a time while comparing previews."
    },
    "geological-evolution": {
        "overview": "Apply up to three ordered geological processes repeatedly to a heightmap. Uses existing algorithms; no physical time model. Required input: Heightmap (heightmap). Output: Evolved terrain (heightmap).",
        "example": "Connect a compatible source to Heightmap → Geological Evolution → inspect Evolved terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Evolution steps, Process 1 (order), Process 2 (order), Process 3 (order) one at a time while comparing previews."
    },
    "reality-fracture": {
        "overview": "Split and displace terrain along deterministic mathematical fracture zones. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Reality Fracture → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Seed, Fracture zones, Displacement, Edge sharpness one at a time while comparing previews. Keep the same Seed when comparing other settings so the generated pattern stays reproducible."
    },
    "inverse-erosion": {
        "overview": "Grow branching ridges using an optional river/catchment mask; without a mask, use local valley structure. Stylized, not hydrological simulation. Required input: Terrain (heightmap). Optional input: River / flow mask (optional) (heightmap). Output: Raised terrain (heightmap).",
        "example": "Connect a compatible source to Terrain → Inverse Erosion → inspect Raised terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Growth strength, Mask threshold, Ridge spread (pixels) one at a time while comparing previews. River / flow mask (optional) is optional; compare behavior with and without the connection."
    },
    "repulsive-craters": {
        "overview": "Place craters on existing terrain, pushing crater centers apart through deterministic repulsion before stamping. Stylized effect. Required input: Terrain (heightmap). Output: Crater terrain (heightmap).",
        "example": "Connect a compatible source to Terrain → Repulsive Craters → inspect Crater terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Seed, Crater count, Crater radius, Repulsion one at a time while comparing previews. Keep the same Seed when comparing other settings so the generated pattern stays reproducible."
    },
    "terrain-ecosystem": {
        "overview": "Coupled stylized wet/dry seasons: repeated hydraulic erosion, sediment deposition and optional thermal relaxation. Not a physical climate or hydrology solver. Required input: Base terrain (heightmap). Outputs: Evolved terrain (heightmap), Cumulative erosion (heightmap), Cumulative deposition (heightmap), Final suspended sediment (heightmap), Cumulative water flow (vector-field).",
        "example": "Connect a compatible source to Base terrain → Seasonal Erosion → inspect Evolved terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Climate cycles, Iterations per cycle, Average rainfall, Wet/dry variation one at a time while comparing previews."
    },
    "plateau": {
        "overview": "Flatten a selected elevation band. Required input: Heightmap (heightmap). Output: Terrain (heightmap).",
        "example": "Connect a compatible source to Heightmap → Plateau → inspect Terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Target height, Height range, Edge softness, Strength one at a time while comparing previews."
    },
    "crater-stamp": {
        "overview": "Stamp a crater onto an existing terrain. Required input: Heightmap (heightmap). Output: Terrain (heightmap).",
        "example": "Connect a compatible source to Heightmap → Crater Stamp → inspect Terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Position X, Position Y, Radius, Depth one at a time while comparing previews."
    },
    "terrace": {
        "overview": "Quantizes height values into geological plateaus with adjustable soft transitions. Blends the stepped result with the original field using Strength.",
        "example": "Noise → Terrace (8 levels, Strength 1, Edge softness 0.15) → Output. Reduce Strength to preserve more of the original slopes.",
        "tips": "Input heights are constrained to 0–1 before terracing. With Strength 0 the output is the clamped input; Strength 1 applies the full terracing effect.",
        "parameterNotes": {
            "steps": "Number of height levels, from 2 to 128. Fewer levels create wider plateaus and more pronounced steps.",
            "strength": "Linear blend between the clamped original height (0) and the fully terraced result (1).",
            "softness": "Width of the smooth transition near the upper edge of each level. Zero produces abrupt steps; one spreads the transition across the entire level."
        }
    },
    "sculpt-layer": {
        "overview": "Paint non-destructive raise, lower, flatten and smooth strokes over an incoming heightmap. Open node properties to paint. Required input: Heightmap (heightmap). Output: Sculpted terrain (heightmap).",
        "example": "Connect a compatible source to Heightmap → Sculpt Layer → inspect Sculpted terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Coordinate Space, Clamp 0–1 one at a time while comparing previews."
    },
    "thermal-erosion": {
        "overview": "Redistributes terrain height to soften steep slopes, approximating the effect of loose material moving downhill.",
        "example": "Noise → Thermal Erosion → Output",
        "tips": "Apply the effect gradually and compare against the original terrain to avoid losing important ridges.",
        "parameterNotes": {
            "iterations": "Sets the number of erosion passes. More passes can redistribute material further.",
            "strength": "Controls the amount of thermal redistribution per pass.",
            "talus": "Controls the slope threshold at which material begins to move."
        }
    },
    "hydraulic-erosion": {
        "overview": "Simplified grid-based rain, downhill water flow, sediment movement and deposition. Required input: Heightmap (heightmap). Output: Eroded terrain (heightmap).",
        "example": "Connect a compatible source to Heightmap → Hydraulic Erosion → inspect Eroded terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Iterations, Strength, Rainfall, Evaporation one at a time while comparing previews.",
        "parameterNotes": {
            "iterations": "Sets the number of erosion simulation passes.",
            "strength": "Controls the intensity of the erosion process.",
            "rainfall": "Controls the amount of water introduced as rain.",
            "evaporation": "Controls how quickly water is removed by evaporation."
        }
    },
    "river-network": {
        "overview": "Extract D8 downhill drainage, upstream catchment accumulation, river channels, proximity-based moisture and optionally carved beds. Local depressions are sinks; no depression filling or physical water simulation. Required input: Heightmap (heightmap). Outputs: Carved terrain (heightmap), River mask (heightmap), Moisture mask (heightmap), Catchment accumulation (heightmap), Downhill direction (vector-field).",
        "example": "Connect a compatible source to Heightmap → River Network → inspect Carved terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust River threshold, Carving depth, Channel radius (pixels), Moisture radius (pixels) one at a time while comparing previews.",
        "parameterNotes": {
            "threshold": "Minimum drainage accumulation used to identify river channels.",
            "depth": "Controls how deeply the identified river channels are carved.",
            "width": "Controls channel width in raster pixels, not world-space units.",
            "moistureRadius": "Controls the extent of the surrounding moisture influence.",
            "bankShape": "Controls the profile of the river banks."
        }
    },
    "glacier-carver": {
        "overview": "Stylized U-shaped glacial valley carved into an existing heightmap; not a physical glacier simulation. Required input: Heightmap (heightmap). Outputs: Carved terrain (heightmap), Valley mask (heightmap).",
        "example": "Connect a compatible source to Heightmap → Glacier Carver → inspect Carved terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Valley direction (degrees), Valley offset, Valley half-width, Carving depth one at a time while comparing previews."
    },
    "karst-sinkholes": {
        "overview": "Seeded stylized dolines carved into incoming terrain. Outputs carved heightmap and sinkhole influence mask; no underground caves. Required input: Heightmap (heightmap). Outputs: Karst terrain (heightmap), Sinkhole mask (heightmap).",
        "example": "Connect a compatible source to Heightmap → Karst / Sinkhole → inspect Karst terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Seed, Sinkhole count, Sinkhole radius, Sinkhole depth one at a time while comparing previews. Keep the same Seed when comparing other settings so the generated pattern stays reproducible."
    },
    "path-carver": {
        "overview": "Carve a controllable three-point curved road, trail or channel corridor into an existing heightmap; separate path influence mask. No interactive path editor. Required input: Heightmap (heightmap). Outputs: Carved terrain (heightmap), Path mask (heightmap).",
        "example": "Connect a compatible source to Heightmap → Path Carver → inspect Carved terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Start X, Start Y, Control X, Control Y one at a time while comparing previews."
    },
    "vector-warp": {
        "overview": "Displace a heightmap using a 2D vector field and bilinear sampling. Required inputs: Heightmap (heightmap), Vector Field (vector-field). Output: Warped Heightmap (heightmap).",
        "example": "Connect compatible sources to Heightmap and Vector Field → Vector Warp. Inspect Warped Heightmap in the node preview.",
        "tips": "Start with the default settings and adjust Displacement (pixels) one at a time while comparing previews."
    },
    "river-carving": {
        "overview": "Simple low-slope carving effect; not hydrological routing. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → River Carving (stylized) → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Slope threshold, Depth one at a time while comparing previews."
    },
    "seamless-terrain": {
        "overview": "Expand upstream heightmaps into a terrain grid. Continuous mode evaluates the whole terrain once, so tiles join without seams; feature density grows with the grid. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Seamless Terrain → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Tile Grid Size, Tile Mode, Blend Width (%), Wrap Outer Edges one at a time while comparing previews."
    },
    "badlands": {
        "overview": "Stylized slope-dependent gully and sediment-layer carving. Not a physical erosion simulation.",
        "example": "Apply to Mesa Generator or any existing heightmap.",
        "tips": "Set strength or depth to zero for unchanged terrain; increase density for finer gullies."
    },
    "sediment-deposition": {
        "overview": "Raise low and gently sloping areas with procedural sediment.",
        "example": "Sediment Deposition → Terrain Output (Simple).",
        "tips": "Procedural artistic terrain, not a physical sediment transport simulation."
    },
    "coastal-erosion": {
        "overview": "Procedural shoreline carving within an elevation band above local sea level.",
        "example": "Connect an island generator and then Terrain Output (Simple).",
        "tips": "Beach width is an elevation band, not a horizontal distance."
    },
    "reality-warp": {
        "overview": "Resample a heightmap using twist, stretch, folding and seeded distortion.",
        "example": "Mesa Generator → Reality Warp → Biome Designer → Output",
        "tips": "Zero all four deformation controls for identity. Edges clamp; apply before material design."
    },
};
