export const otherNotes = {
    "script-heightmap": {
        "overview": "Runs your JavaScript calculation to produce a heightmap or mask. The Script Node supports configurable connections and custom parameters.",
        "example": "Noise → Script Node → Output",
        "tips": "Begin with a simple return value, then add one input or parameter at a time. Script code should be treated as trusted code."
    },
    "erosion-breakdown": {
        "overview": "Run hydraulic erosion and expose the finished terrain plus net height loss and gain as separate grayscale fields. Loss and gain are derived from final minus original elevation, not simulated water flow. Required input: Heightmap (heightmap). Outputs: Eroded terrain (heightmap), Net erosion (heightmap), Net deposition (heightmap).",
        "example": "Connect a compatible source to Heightmap → Erosion Breakdown → inspect Eroded terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Iterations, Strength, Rainfall, Evaporation one at a time while comparing previews.",
        "parameterNotes": {
            "iterations": "Sets the number of hydraulic erosion passes.",
            "strength": "Controls the intensity of the erosion process.",
            "rainfall": "Controls rainwater supplied to the simulation.",
            "evaporation": "Controls evaporation of simulated water."
        }
    },
    "hydraulic-erosion-simulation": {
        "overview": "Optional terrain input; without it, deterministic noise provides the starting terrain. One stylized hydraulic simulation with eroded terrain, gross erosion/deposition, final suspended sediment (before settling), and cumulative directional water transfer. Flow is a vector field, not a river-network solver. Optional input: Base terrain (optional) (heightmap). Outputs: Eroded terrain (heightmap), Gross erosion (heightmap), Gross deposition (heightmap), Suspended sediment (heightmap), Water flow (vector-field).",
        "example": "Connect a compatible source to Base terrain (optional) → Hydraulic Erosion Simulation → inspect Eroded terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Seed (without input), Iterations, Strength, Rainfall one at a time while comparing previews. Base terrain (optional) is optional; compare behavior with and without the connection. Keep the same Seed when comparing other settings so the generated pattern stays reproducible. Higher resolution may increase evaluation cost; check downstream compatibility.",
        "parameterNotes": {
            "resolution": "Sets the square output raster resolution when generating terrain internally.",
            "seed": "Sets the deterministic initial terrain seed when no terrain input is connected.",
            "iterations": "Sets the number of simulation iterations.",
            "strength": "Controls erosion intensity.",
            "rainfall": "Controls rainwater input.",
            "evaporation": "Controls evaporation of simulated water."
        }
    },
    "reroute-heightmap": {
        "overview": "Pass data through unchanged when enabled; disconnect the output when disabled. Required input: In (heightmap). Output: Out (heightmap).",
        "example": "Connect a compatible source to In → Reroute (heightmap) → inspect Out in a downstream preview.",
        "tips": "Start with the default settings and adjust Connection enabled one at a time while comparing previews."
    },
    "reroute-vector-field": {
        "overview": "Pass data through unchanged when enabled; disconnect the output when disabled. Required input: In (vector-field). Output: Out (vector-field).",
        "example": "Connect a compatible source to In → Reroute (vector-field) → inspect Out in a downstream preview.",
        "tips": "Start with the default settings and adjust Connection enabled one at a time while comparing previews."
    },
    "reroute-material": {
        "overview": "Pass data through unchanged when enabled; disconnect the output when disabled. Required input: In (material). Output: Out (material).",
        "example": "Connect a compatible source to In → Reroute (material) → inspect Out in a downstream preview.",
        "tips": "Start with the default settings and adjust Connection enabled one at a time while comparing previews."
    },
    "resolution-resample": {
        "overview": "Resamples heightmaps using raster interpolation or supported native evaluation paths. Required input: Heightmap (heightmap). Output: Heightmap (heightmap).",
        "example": "Connect a compatible source to Heightmap → Resample → inspect Heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Evaluation, Interpolation one at a time while comparing previews. Higher resolution may increase evaluation cost; check downstream compatibility.",
        "parameterNotes": {
            "resolution": "Target raster resolution; upscaling existing samples alone does not generate new terrain detail.",
            "mode": "Chooses between available evaluation and resampling behavior.",
            "method": "Selects the interpolation method for raster resampling."
        }
    },
};
