export const generatorsNotes = {
    "noise": {
        "overview": "Creates a reproducible height field by layering procedural noise. Use it as the starting point for hills, mountains, or broad terrain variation.",
        "example": "Noise → Remap → Output",
        "tips": "Begin with feature scale and seed. Increase octaves only when the broad terrain shape is satisfactory.",
        "parameterNotes": {
            "resolution": "Sets the width and height of the square output raster. Doubling resolution quadruples the sample count and increases processing and memory costs.",
            "seed": "Selects a reproducible random pattern. The same seed and settings reproduce the same heightmap.",
            "scale": "Scales the noise sampling coordinates. Higher values create more, smaller features within the same area; lower values create broader forms.",
            "octaves": "Number of layered noise octaves. Each additional octave doubles the frequency and adds finer detail at additional computational cost.",
            "roughness": "Amplitude multiplier between consecutive octaves. Lower values emphasize broad shapes; higher values retain more fine detail. The sum is normalized."
        }
    },
    "spherical-map": {
        "overview": "Create a seamless equirectangular planet heightmap using spherical 3D noise sampling. Optionally wrap an existing heightmap into a seamless spherical field, or generate 3D noise without an input. Connect to Planet Output. Optional input: Source heightmap (optional) (heightmap). Output: Spherical heightmap (heightmap).",
        "example": "Connect a compatible source to Source heightmap (optional) → Spherical Map Generator → inspect Spherical heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Input influence, Seed, Feature scale, Octaves one at a time while comparing previews. Source heightmap (optional) is optional; compare behavior with and without the connection. Keep the same Seed when comparing other settings so the generated pattern stays reproducible. Higher resolution may increase evaluation cost; check downstream compatibility."
    },
    "image-to-heightmap": {
        "overview": "Convert a locally imported color image to terrain heights. Image pixels are embedded in the saved project. Outputs: Heightmap (heightmap), Textured Terrain (heightmap).",
        "example": "Add Image to Heightmap → connect Heightmap to a compatible downstream node or output for inspection.",
        "tips": "Start with the default settings and adjust Source image, Conversion, Invert, Contrast one at a time while comparing previews. Higher resolution may increase evaluation cost; check downstream compatibility."
    },
    "image-guided-terrain": {
        "overview": "Use image brightness, color regions or contours to guide an existing terrain. Connect a base heightmap or use a flat base. Image pixels are saved with the project. Optional input: Base terrain (optional) (heightmap). Outputs: Guided terrain (heightmap), Guide mask (heightmap).",
        "example": "Connect a compatible source to Base terrain (optional) → Image Guided Terrain → inspect Guided terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Guide image, Guide mode, Region color, Color tolerance one at a time while comparing previews. Base terrain (optional) is optional; compare behavior with and without the connection. Higher resolution may increase evaluation cost; check downstream compatibility."
    },
    "island-archipelago": {
        "overview": "Generate seeded island groups with irregular coastlines; outputs terrain, land and coast masks. Sea level is a threshold for the masks. Outputs: Island terrain (heightmap), Land mask (heightmap), Coast mask (heightmap).",
        "example": "Add Island / Archipelago → connect Island terrain to a compatible downstream node or output for inspection.",
        "tips": "Start with the default settings and adjust Seed, Island count, Island size, Coast irregularity one at a time while comparing previews. Keep the same Seed when comparing other settings so the generated pattern stays reproducible. Higher resolution may increase evaluation cost; check downstream compatibility.",
        "parameterNotes": {
            "resolution": "Sets the square output raster size; higher resolutions provide more samples at increased cost.",
            "seed": "Changes the deterministic island layout without changing the other controls.",
            "count": "Controls how many island centers are generated.",
            "coverage": "Adjusts how much of the map is occupied by island shapes.",
            "coastRoughness": "Controls irregularity of the coastlines rather than overall island count.",
            "relief": "Controls relief within the island shapes.",
            "seaLevel": "Threshold used to distinguish land and coast/water masks; it does not directly set the generated height field to sea level."
        }
    },
    "ridged-mountains": {
        "overview": "Generate sharp ridges and branching mountain structures with optional domain warping. Optional input: Base terrain (optional) (heightmap). Outputs: Mountain heightmap (heightmap), Ridge mask (heightmap).",
        "example": "Connect a compatible source to Base terrain (optional) → Ridged Mountains → inspect Mountain heightmap in a downstream preview.",
        "tips": "Start with the default settings and adjust Seed, Mountain scale, Detail octaves, Detail persistence one at a time while comparing previews. Base terrain (optional) is optional; compare behavior with and without the connection. Keep the same Seed when comparing other settings so the generated pattern stays reproducible. Higher resolution may increase evaluation cost; check downstream compatibility.",
        "parameterNotes": {
            "resolution": "Sets the square output raster resolution.",
            "seed": "Changes the reproducible mountain arrangement.",
            "scale": "Controls the spatial frequency of the mountain structure.",
            "octaves": "Sets the number of noise layers contributing detail.",
            "roughness": "Controls how strongly finer noise layers contribute.",
            "sharpness": "Controls how sharply the ridges are accentuated.",
            "warp": "Distorts the source coordinates to bend and vary ridge patterns.",
            "blend": "Mixes the ridge result with its underlying field."
        }
    },
    "volcano": {
        "overview": "Create one or more volcanic cones with summit craters and irregular flanks. Output: Volcanic heightmap (heightmap).",
        "example": "Add Volcano → connect Volcanic heightmap to a compatible downstream node or output for inspection.",
        "tips": "Start with the default settings and adjust Seed, Volcano count, Cone height, Cone radius one at a time while comparing previews. Keep the same Seed when comparing other settings so the generated pattern stays reproducible. Higher resolution may increase evaluation cost; check downstream compatibility."
    },
    "directional-field": {
        "overview": "Generate a constant 2D direction field. Angle in degrees. Output: Vector Field (vector-field).",
        "example": "Add Directional Field → connect Vector Field to a compatible downstream node or output for inspection.",
        "tips": "Start with the default settings and adjust Angle (degrees), Strength one at a time while comparing previews. Higher resolution may increase evaluation cost; check downstream compatibility.",
        "parameterNotes": {
            "resolution": "Sets the output field resolution.",
            "angle": "Sets the constant direction angle in degrees.",
            "strength": "Controls the magnitude of the output vectors."
        }
    },
    "reaction-diffusion": {
        "overview": "Gray-Scott reaction-diffusion patterns with deterministic seeded initialization. Output: Heightmap (heightmap).",
        "example": "Add Reaction Diffusion → connect Heightmap to a compatible downstream node or output for inspection.",
        "tips": "Start with the default settings and adjust Seed, Iterations, Feed rate, Kill rate one at a time while comparing previews. Keep the same Seed when comparing other settings so the generated pattern stays reproducible. Higher resolution may increase evaluation cost; check downstream compatibility.",
        "parameterNotes": {
            "resolution": "Sets the square simulation raster resolution.",
            "seed": "Selects the deterministic initial pattern.",
            "iterations": "Sets the number of simulation updates; more iterations can change the developed pattern and cost more time.",
            "feed": "Sets the feed parameter in the Gray–Scott reaction-diffusion system.",
            "kill": "Sets the kill parameter in the Gray–Scott reaction-diffusion system."
        }
    },
    "hex-grid": {
        "overview": "Creates a regular hexagonal grid with deterministic flat cell elevations. The heightmap, border mask and complementary cell mask share one resolution. The masks do not change the terrain height on their own.",
        "example": "Hex Grid Generator (Heightmap) → Stylized Material → Terrain Output; use Border Mask to blend a contrasting material along the edges.",
        "tips": "Set Height variation to zero for a flat strategy map. Use the Cell Mask to separate raised tiles, or the Border Mask to draw a map grid. Increase resolution if fine borders are not visible. The output is a raster field, not a collection of separate hexagonal meshes or gameplay cells.",
        "parameterNotes": {
            "resolution": "Sets the square raster resolution for all three outputs.",
            "seed": "Changes cell elevations without changing the grid or its masks.",
            "cells": "Controls the nominal number of cell widths across the map.",
            "orientation": "Switches between pointy-top and flat-top hexagons.",
            "heightVariation": "Changes the spread of cell heights around 0.5. Zero makes every cell flat at the same elevation.",
            "borderWidth": "Sets the border thickness on each side of an edge as a percentage of the cell apothem. Zero disables the border."
        }
    },
    "voronoi": {
        "overview": "Generates a cellular field using seeded feature points. The Mode parameter selects distance, cell identity, or boundary-style output; Cells per axis controls the density and Jitter controls point displacement.",
        "example": "Voronoi / Cellular → Remap → Terrain Output",
        "tips": "Start with fewer cells to see the pattern clearly. Change Mode before tuning Cells and Jitter; each mode produces a substantially different field.",
        "parameterNotes": {
            "resolution": "Sets the square output raster resolution.",
            "seed": "Selects the reproducible placement of feature points.",
            "cells": "Controls the number of Voronoi feature points or cells.",
            "jitter": "Perturbs feature-point positions to make the pattern less regular.",
            "mode": "Selects the cellular distance or region output mode."
        }
    },
    "crater-field": {
        "overview": "Creates a seeded field of overlapping impact-like depressions with raised rims. Crater count determines how many features are placed; Radius and Size variation control their dimensions; Rim height and Depth affect the vertical profile.",
        "example": "Crater Field → Combine → Terrain Output",
        "tips": "Use a low Crater count to inspect individual profiles. Many overlapping craters can obscure rims and produce a busy height field.",
        "parameterNotes": {
            "resolution": "Sets the square output raster resolution.",
            "seed": "Changes the reproducible crater placement.",
            "count": "Sets the number of generated craters.",
            "radius": "Controls the nominal crater radius.",
            "variation": "Varies crater sizes or shapes around the nominal setting.",
            "rim": "Controls the raised rim around crater depressions.",
            "depth": "Controls the depth of the crater depressions."
        }
    },
    "dunes": {
        "overview": "Builds directional, asymmetric ridge patterns resembling dunes. Frequency sets the repetition density, Wind direction rotates the pattern, Asymmetry changes ridge profile, and Irregularity disturbs the regular pattern.",
        "example": "Dune Generator → Combine → Terrain Output",
        "tips": "Begin with low Irregularity to understand ridge direction, then add variation. This is a procedural shape generator, not a physical sand simulation.",
        "parameterNotes": {
            "resolution": "Sets the square output raster resolution.",
            "seed": "Changes the reproducible dune variation.",
            "frequency": "Controls how frequently dune ridges repeat across the map.",
            "direction": "Rotates the main dune alignment.",
            "asymmetry": "Changes the difference between the two sides of dune ridges.",
            "irregularity": "Introduces variation that breaks up perfectly uniform ridges."
        }
    },
    "radial-waves": {
        "overview": "Produces concentric or spiral-like wave patterns around Center X/Y. Frequency controls repetition, Spiral turns introduces angular twisting, and Amplitude controls the strength of the result.",
        "example": "Radial / Spiral Waves → Combine → Terrain Output",
        "tips": "Set Spiral turns to zero to inspect the radial pattern first. Move the center off-axis for partial arcs; high Frequency may require a higher sampling resolution."
    },
    "tectonic-plates": {
        "overview": "Stylized plate boundaries and uplift ridges; not a physical simulation. Output: Heightmap (heightmap).",
        "example": "Add Tectonic Plates → connect Heightmap to a compatible downstream node or output for inspection.",
        "tips": "Start with the default settings and adjust Seed, Plate density, Uplift strength one at a time while comparing previews. Keep the same Seed when comparing other settings so the generated pattern stays reproducible. Higher resolution may increase evaluation cost; check downstream compatibility.",
        "parameterNotes": {
            "resolution": "Sets the square output raster resolution.",
            "seed": "Changes the reproducible plate arrangement.",
            "plates": "Controls the number of stylized tectonic regions.",
            "strength": "Controls the intensity of the generated uplift or boundary features."
        }
    },
    "strata": {
        "overview": "Generates repeating directional bands resembling layered strata. Layers sets the number of bands, Direction rotates them, and Warp bends the otherwise regular structure.",
        "example": "Strata Generator → Combine → Terrain Output",
        "tips": "Start with Warp near zero to understand the bands, then increase it gradually. The output is a height field, not a geological time simulation."
    },
    "shape": {
        "overview": "Produces a soft geometric field from a circle, rectangle, or diamond. Although it can serve as a mask, its declared output port is a heightmap.",
        "example": "Shape Generator → Combine → Terrain Output",
        "tips": "Choose Shape first, move Center X/Y to position it, adjust Size for coverage and Softness for edge transition. A sharp edge may become visible as a cliff when used directly as elevation.",
        "parameterNotes": {
            "resolution": "Sets the square output raster resolution."
        }
    },
    "fault-lines": {
        "overview": "Procedural stepped faults and fracture bands. Optional base terrain overlay and separate fault influence mask. Optional input: Base terrain (optional) (heightmap). Outputs: Faulted terrain (heightmap), Fault influence (heightmap).",
        "example": "Connect a compatible source to Base terrain (optional) → Fault Lines → inspect Faulted terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Seed, Fault count, Displacement, Softness one at a time while comparing previews. Base terrain (optional) is optional; compare behavior with and without the connection. Keep the same Seed when comparing other settings so the generated pattern stays reproducible. Higher resolution may increase evaluation cost; check downstream compatibility."
    },
    "mesa": {
        "overview": "Creates flat-topped mesas with steep cliffs and foothills.",
        "example": "Mesa Generator → Badlands Modifier → Terrain Output (Simple).",
        "tips": "Increase plateau width for broad tablelands; reduce formation count for isolated buttes."
    },
    "alluvial-fan": {
        "overview": "Generate a radial sediment fan with distributary channels.",
        "example": "Alluvial Fan → Biome Designer → Terrain Output (Simple).",
        "tips": "Procedural artistic terrain, not a physical sediment transport simulation."
    },
    "river-delta": {
        "overview": "Generate a low sediment plain with branching distributaries.",
        "example": "River Delta → Biome Designer → Terrain Output (Simple).",
        "tips": "Procedural artistic terrain, not a physical sediment transport simulation."
    },
    "fjord": {
        "overview": "Seeded mountain terrain with diverging glacial valleys. Sea level is local.",
        "example": "Connect to Terrain Output (Simple).",
        "tips": "Increase valley width for broader fjords."
    },
    "atoll-archipelago": {
        "overview": "Island chains with optional reef rings and lagoons, distinct from Island / Archipelago.",
        "example": "Combine with Coastal Erosion using the same sea level.",
        "tips": "Increase Atoll influence for ring-shaped islands."
    },
    "alien-terrain": {
        "overview": "Distorted concentric ridges with angular symmetry and seeded chaos.",
        "example": "Alien Terrain → Output",
        "tips": "Increase symmetry for angular patterns; chaos mixes fine noise."
    },
    "crystal-landscape": {
        "overview": "Seeded polygonal peaks with adjustable facets and orientation.",
        "example": "Crystal Landscape → Output",
        "tips": "Increase sharpness for narrower peaks. Height is not clamped to one."
    },
};
