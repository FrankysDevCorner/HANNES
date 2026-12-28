import { workshopNotes } from "./workshop-notes.js";
// Editorial notes from the v40 handbook, grouped by node family.
import { compositingNotes } from "./compositing.js";
import { filtersNotes } from "./filters.js";
import { generatorsNotes } from "./generators.js";
import { masksNotes } from "./masks.js";
import { materialsNotes } from "./materials.js";
import { mathValuesNotes } from "./math-values.js";
import { modifiersNotes } from "./modifiers.js";
import { otherNotes } from "./other.js";
import { outputNotes } from "./output.js";
export const DETAILS = {
    ...compositingNotes,
    ...filtersNotes,
    ...generatorsNotes,
    ...masksNotes,
    ...materialsNotes,
    ...mathValuesNotes,
    ...modifiersNotes,
    ...otherNotes,
    ...outputNotes,
};
for (const [type, notes] of Object.entries(workshopNotes)) {
    const previous = DETAILS[type] ?? {};
    DETAILS[type] = { ...previous, ...notes, parameterNotes: { ...previous.parameterNotes, ...notes.parameterNotes } };
}
DETAILS['stylized-material'] = {
    overview: 'Applies stylized elevation and slope colors without changing the source height samples. Low Poly also controls the preview mesh density.',
    example: 'Noise → Stylized Material → Terrain Output',
    tips: 'Choose a style and palette first. Use Custom to edit individual colors. Low Poly preview geometry is not a reduction of the exported heightmap.',
    parameterNotes: {
        style: 'Selects a stylized shading approach and applies its surface presets.',
        palette: 'Selects a coordinated set of colors. Custom uses the four editable colors.',
        lowland: 'Color for lower elevations in the Custom palette.', highland: 'Color for higher elevations in the Custom palette.',
        rock: 'Color for steep surfaces in the Custom palette.', snow: 'Color for summit areas in the Custom palette.',
        roughness: 'Controls surface reflection roughness; higher values produce a more matte appearance.',
        metallic: 'Controls the metallic response of the material.',
        rockSlope: 'Slope threshold for rock coloration; higher values restrict rock to steeper surfaces.',
        snowLine: 'Elevation threshold for summit coloration.',
        variation: 'Amount of procedural variation in the elevation used for coloring; ignored for Low Poly and voxel block shading.',
        transition: 'Controls the width of the color blending transitions.',
        bands: 'Number of quantized elevation and slope bands in Toon style.',
        cells: 'Number of facet cells per axis in Low Poly style; affects the preview mesh and facet colors, not source height samples.'
    }
};
DETAILS['voxel-terrain'] = {
    overview: 'Averages height samples in square blocks and quantizes their elevations. Produces a block-style heightfield, not a volumetric voxel mesh.',
    example: 'Noise → Voxel Terrain → Stylized Material → Terrain Output',
    tips: 'Use larger blocks for a coarser horizontal grid and fewer height levels for stronger vertical steps.',
    parameterNotes: {
        blockSize: 'Width and height of each averaging block in samples (pixels).',
        levels: 'Number of discrete elevation levels between zero and one.'
    }
};
// Parameter notes checked against the generator implementations.
const generatorParameterNotes = {
    mesa: { count: 'Number of mesa formations, including the central formation.', height: 'Peak elevation of the central plateau.', radius: 'Controls the horizontal extent of each formation.', plateau: 'Fraction of the formation radius occupied by the flat top.', steepness: 'Higher values narrow the cliff transition.', irregularity: 'Amount of noise applied to the radial outline.' },
    'alluvial-fan': { radius: 'Controls the distance from the fan apex to its outer edge.', angle: 'Opening angle of the fan in degrees.', elevation: 'Maximum elevation at the fan apex.', direction: 'Rotates the fan in degrees.', channels: 'Controls the number of angular grooves across the fan.' },
    'river-delta': { branches: 'Number of distributary channels.', width: 'Controls the width of each carved channel.', depth: 'Elevation subtracted at the channel center.', spread: 'Controls how far the branches fan out downstream.', meander: 'Amount of noise-driven sideways channel displacement.' },
    fjord: { seaLevel: 'Reference elevation from which valleys and mountains are measured.', depth: 'Amount carved below the reference elevation at valley centers.', branches: 'Number of valley centerlines.', width: 'Controls the distance from the valley center to the steep walls.', height: 'Maximum mountain elevation added above the reference level.', meander: 'Amount of sideways variation in the valley centerlines.' },
    'atoll-archipelago': { seaLevel: 'Reference elevation added to the island and lagoon relief.', count: 'Number of island centers generated.', size: 'Controls the base radius of the islands.', height: 'Controls the elevation of island peaks and atoll rims.', distribution: 'Controls how widely island centers are scattered.', irregularity: 'Amount of noise applied to island outlines.', atoll: 'Blends solid island cones toward ring-shaped atolls.' },
    'alien-terrain': { scale: 'Controls the coordinate scale of the entire pattern.', symmetry: 'Number of angular repetitions in the distorted ring pattern.', rings: 'Controls radial ring frequency.', distortion: 'Amount of angular and noise-based distortion of the rings.', chaos: 'Blends the ring pattern toward fine-scale noise.' },
    'crystal-landscape': { density: 'Controls the number of crystal grid cells across the terrain.', height: 'Scales crystal peak elevations.', facets: 'Number of sides in the polygonal crystal profile.', sharpness: 'Higher values make the peak profile narrower.', orientation: 'Rotates the polygonal crystal profiles in degrees.' },
    'material-definition': { name: 'Name assigned to the generated material layer.', color: 'Base color of the material layer.', roughness: 'Controls the surface reflection roughness.', metallic: 'Controls the metallic response of the surface.', normalStrength: 'Controls the strength of the material normal effect.' }
};
for (const [type, notes] of Object.entries(generatorParameterNotes)) {
    const previous = DETAILS[type] ?? {};
    DETAILS[type] = { ...previous, parameterNotes: { ...previous.parameterNotes, ...notes } };
}
// Modifier controls not covered by the original handbook notes.
const modifierParameterNotes = {
    'reality-warp': { twist: 'Rotates sampling coordinates around the center.', stretch: 'Stretches one sampling axis while compressing the other.', folding: 'Controls sinusoidal folding of the sampling coordinates.', distortion: 'Controls noise-driven coordinate displacement.', frequency: 'Controls the frequency of folds and noise distortion.' },
    'coastal-erosion': { seaLevel: 'Sets the reference water elevation.', strength: 'Scales the amount removed near the shoreline.', cliff: 'Changes the falloff of the coastal cut.', irregularity: 'Varies the local shoreline elevation using noise.', beach: 'Sets the elevation band above sea level affected by erosion.' },
    'sediment-deposition': { amount: 'Sets the amount of added sediment.', strength: 'Scales the deposition effect.', slope: 'Higher values reduce deposition on steep slopes.', distribution: 'Higher values favor lower elevations.', roughness: 'Adds noise variation to the deposited thickness.' },
    badlands: { strength: 'Scales the erosion effect.', density: 'Controls the frequency of gullies.', depth: 'Scales the depth of the cut.', layers: 'Sets the frequency of elevation-based sediment bands; zero disables them.', weathering: 'Controls the contribution of fine noise to erosion.' },
    'crater-stamp': { x: 'Horizontal crater position.', y: 'Vertical crater position.', radius: 'Controls crater size.', depth: 'Controls the depth of the depression.', rimHeight: 'Controls the raised crater rim.', strength: 'Scales the crater effect.' },
    'geological-evolution': { steps: 'Number of repeated evolution steps.', process1: 'Selects the first process in each step.', process2: 'Selects the second process in each step.', process3: 'Selects the third process in each step.', forceMode: 'Selects the geological deformation mode.', forceStrength: 'Controls the geological deformation strength.', erosionIterations: 'Number of erosion iterations per step.', erosionStrength: 'Controls erosion intensity.', rainfall: 'Controls water supplied to hydraulic erosion.', thermalStrength: 'Controls thermal relaxation strength.' },
    'geological-forces': { mode: 'Selects the deformation pattern.', strength: 'Controls deformation intensity.', direction: 'Sets the orientation in degrees.', centerX: 'Horizontal center of the deformation.', centerY: 'Vertical center of the deformation.', width: 'Controls the width of the affected region.', folds: 'Controls the number of folds.' },
    'glacier-carver': { angle: 'Sets the valley orientation in degrees.', center: 'Offsets the valley centerline.', width: 'Controls the valley half-width.', depth: 'Controls the carving depth.', flatness: 'Controls the flatness of the valley floor.', meander: 'Controls sideways variation of the valley.', frequency: 'Controls the frequency of valley meanders.' },
    'inverse-erosion': { strength: 'Controls the amount of ridge growth.', threshold: 'Sets the threshold for the connected river or flow mask.', spread: 'Controls ridge spread in pixels.' },
    'karst-sinkholes': { count: 'Number of sinkholes.', radius: 'Controls sinkhole size.', depth: 'Controls depression depth.', irregularity: 'Controls variation of the sinkhole outline.', rim: 'Controls the raised rim.' },
    'path-carver': { startX: 'Horizontal start coordinate.', startY: 'Vertical start coordinate.', midX: 'Horizontal curve control coordinate.', midY: 'Vertical curve control coordinate.', endX: 'Horizontal end coordinate.', endY: 'Vertical end coordinate.', width: 'Controls the path half-width.', depth: 'Controls the cut depth.', flatten: 'Controls flattening inside the corridor.', shoulder: 'Controls the transition at the path edges.' },
    plateau: { level: 'Sets the target plateau elevation.', range: 'Controls the affected elevation range.', softness: 'Controls the transition at the edges of the range.', strength: 'Controls how strongly heights approach the target.' },
    'reality-fracture': { fractures: 'Controls the number of fracture zones.', strength: 'Controls displacement across fracture zones.', sharpness: 'Controls the sharpness of fracture edges.', uplift: 'Controls block uplift.' },
    'repulsive-craters': { count: 'Number of craters.', radius: 'Controls crater size.', repulsion: 'Controls separation of crater centers.', depth: 'Controls crater depth.', rim: 'Controls raised rim height.' },
    'river-carving': { threshold: 'Sets the slope threshold for carving.', depth: 'Controls carving depth.' },
    'sculpt-layer': { clamp: 'Limits the resulting heights to the 0–1 interval when enabled.' },
    'seamless-terrain': { gridSize: 'Number of tiles along each grid axis.', mode: 'Selects continuous evaluation or independent legacy tiles.', blendWidth: 'Sets the blending width as a percentage for legacy tile blending.', wrapOuterEdges: 'Controls blending across the outer grid edges in legacy tile mode.', interpolation: 'Selects the legacy tile blending method.' },
    'terrain-ecosystem': { cycles: 'Number of climate cycles.', iterations: 'Number of erosion iterations per cycle.', rainfall: 'Controls average rainfall.', seasonality: 'Controls variation between wet and dry seasons.', strength: 'Controls erosion intensity.', evaporation: 'Controls water evaporation.', thermal: 'Controls thermal relaxation.' },
    'vector-warp': { strength: 'Scales vector-field displacement in pixels; negative values reverse displacement.' },
    'script-heightmap': { source: 'JavaScript source that returns a height value for each sample.' }
};
for (const [type, notes] of Object.entries(modifierParameterNotes)) {
    const previous = DETAILS[type] ?? {};
    DETAILS[type] = { ...previous, parameterNotes: { ...notes, ...previous.parameterNotes } };
}
// Additional parameter guidance for the remaining registered operations.
const remainingParameterNotes = {
    "spherical-map": {
        "sourceBlend": "Controls how strongly the connected heightmap influences the generated spherical map.",
        "resolution": "Sets the width in samples of the spherical map.",
        "scale": "Controls the spatial frequency of generated terrain features.",
        "roughness": "Controls the contribution of finer noise layers."
    },
    "image-to-heightmap": {
        "image": "Selects the image used to derive elevation values.",
        "resolution": "Sets the number of samples along each axis of the generated heightmap. Higher values increase detail and processing cost.",
        "mode": "Selects how image colors are converted to heights: brightness, channel values or color mapping.",
        "invert": "Reverses the converted elevation values.",
        "contrast": "Changes the separation between dark and bright elevation values.",
        "heightMin": "Sets the lower endpoint of the mapped height range.",
        "heightMax": "Sets the upper endpoint of the mapped height range.",
        "colorBlue": "Blue reference elevation in color-map conversion mode.",
        "colorGreen": "Green reference elevation in color-map conversion mode.",
        "colorYellow": "Yellow reference elevation in color-map conversion mode.",
        "colorBrown": "Brown reference elevation in color-map conversion mode.",
        "colorWhite": "White reference elevation in color-map conversion mode."
    },
    "image-guided-terrain": {
        "image": "Selects the image that guides terrain generation.",
        "resolution": "Sets the generated field resolution when no input is connected.",
        "mode": "Selects brightness, color regions or contours as the guide signal.",
        "targetColor": "Selects the color to identify in color-region mode.",
        "tolerance": "Controls how far colors may differ from the selected color and still match.",
        "softness": "Softens the boundary between matching and nonmatching regions.",
        "contourStrength": "Controls sensitivity to image edges in contour mode.",
        "strength": "Controls how strongly the guide affects the terrain.",
        "blend": "Selects how the guide combines with the terrain: add, mix or maximum.",
        "invert": "Reverses the guide signal."
    },
    "color-region-extractor": {
        "image": "Selects the image from which color regions are extracted.",
        "resolution": "Sets the number of samples along each axis of the generated heightmap. Higher values increase detail and processing cost.",
        "targetColor": "Selects the color to extract as a mask.",
        "tolerance": "Controls the permitted color difference from the target.",
        "softness": "Softens the transition at the edge of matching regions.",
        "invert": "Swaps selected and unselected mask regions."
    },
    "math-expression": {
        "expression": "Defines the mathematical expression evaluated for each sample; x and y represent sample coordinates.",
        "resolution": "Sets the generated field resolution when no input is connected.",
        "clamp": "Limits the result to the interval from zero to one."
    },
    "volcano": {
        "resolution": "Sets the number of samples along each axis of the generated heightmap. Higher values increase detail and processing cost.",
        "cones": "Sets the number of volcanic cones.",
        "height": "Controls the elevation of the cones.",
        "radius": "Controls the footprint of each cone.",
        "steepness": "Changes the slope profile of the cone flanks.",
        "craterRadius": "Controls the size of the summit crater.",
        "craterDepth": "Controls the depth of the summit depression.",
        "distortion": "Adds irregularity to the idealized volcanic shape."
    },
    "normal-map-generator": {
        "strength": "Controls how strongly elevation differences affect surface normals.",
        "invertX": "Reverses the horizontal normal component in the red channel.",
        "invertY": "Reverses the vertical normal component in the green channel."
    },
    "bump-map-generator": {
        "strength": "Controls the intensity of the generated bump detail.",
        "invert": "Reverses the bump map values."
    },
    "roughness-map-generator": {
        "minRoughness": "Sets the lower roughness endpoint.",
        "maxRoughness": "Sets the upper roughness endpoint.",
        "contrast": "Controls the contrast of the generated roughness pattern.",
        "invert": "Reverses the roughness pattern."
    },
    "sculpt-layer": {
        "coordinateSpace": "Selects whether sculpt coordinates refer to each tile individually or the entire terrain."
    },
    "mask-painter": {
        "background": "Sets the initial mask value.",
        "useInput": "Uses connected height values as the starting field for painting.",
        "invert": "Reverses the resulting mask."
    },
    "spline": {
        "resolution": "Sets the number of samples along each axis of the generated heightmap. Higher values increase detail and processing cost."
    },
    "field-painter": {
        "fieldMode": "Selects the semantic type of the painted field.",
        "resolution": "Sets the generated field resolution when no input is connected.",
        "background": "Sets the initial field value when no input is connected.",
        "clamp": "Limits painted values to zero through one.",
        "invert": "Reverses field values using one minus the value."
    },
    "terrain-aspect": {
        "flatThreshold": "Sets the slope threshold below which terrain is treated as flat."
    },
    "gradient-field": {
        "strength": "Scales the vectors derived from the terrain gradient."
    },
    "curl-field": {
        "strength": "Scales the generated curl vectors."
    },
    "vector-magnitude": {
        "component": "Selects the vector quantity to extract as a scalar field.",
        "scale": "Multiplies the extracted scalar values.",
        "offset": "Adds an offset to the extracted scalar values."
    },
    "height-material-layers": {
        "height1": "Sets the elevation stop for the sand material layer.",
        "height2": "Sets the elevation stop for the grass material layer.",
        "height3": "Sets the elevation stop for the rock material layer.",
        "height4": "Sets the elevation stop for the snow material layer."
    },
    "procedural-material-distribution": {
        "slopeScale": "Controls the sensitivity of material distribution to terrain slope."
    },
    "texture-projection": {
        "offsetX": "Shifts texture sampling horizontally.",
        "offsetY": "Shifts texture sampling vertically.",
        "scale": "Controls the spatial scale of the projected texture.",
        "rotation": "Rotates texture sampling coordinates in degrees.",
        "wrap": "Selects repeating or edge-clamped sampling outside the image."
    },
    "material-merge": {
        "blend": "Controls the contribution of material B.",
        "mode": "Selects a linear, smooth or hard mask transition.",
        "threshold": "Sets the cutoff used by the hard transition.",
        "invert": "Reverses the mask used for merging materials."
    },
    "material-mask": {
        "channels": "Specifies the material channels affected by the mask operation.",
        "operation": "Selects how the mask modifies material weights: multiply, add, replace or erase.",
        "strength": "Controls the intensity of the mask operation.",
        "normalize": "Normalizes the resulting material weight distribution."
    },
    "radial-waves": {
        "resolution": "Sets the number of samples along each axis of the generated heightmap. Higher values increase detail and processing cost.",
        "frequency": "Controls the frequency of radial wave rings.",
        "spiral": "Adds angular variation to turn rings into spiral patterns.",
        "centerX": "Moves the wave center horizontally.",
        "centerY": "Moves the wave center vertically.",
        "amplitude": "Controls the height variation of the waves."
    },
    "strata": {
        "resolution": "Sets the number of samples along each axis of the generated heightmap. Higher values increase detail and processing cost.",
        "layers": "Controls the number of repeating strata.",
        "angle": "Sets the direction of the strata in degrees.",
        "warp": "Controls distortion of the regular layer pattern."
    },
    "curvature-analysis": {
        "radius": "Sets the neighborhood radius in pixels used to estimate curvature.",
        "strength": "Scales the curvature response.",
        "mode": "Selects signed curvature, ridges or valleys."
    },
    "terrain-cavity": {
        "radius": "Sets the neighborhood radius in pixels used to detect local cavities.",
        "strength": "Scales the cavity or exposure response.",
        "mode": "Selects cavity or exposure output."
    },
    "biome-designer": {
        "biome1Name": "Sets the display name of biome 1.",
        "biome1Height": "Sets the reference elevation for biome 1.",
        "biome1Temp": "Sets the reference temperature for biome 1.",
        "biome1Moist": "Sets the reference moisture for biome 1.",
        "biome2Name": "Sets the display name of biome 2.",
        "biome2Height": "Sets the reference elevation for biome 2.",
        "biome2Temp": "Sets the reference temperature for biome 2.",
        "biome2Moist": "Sets the reference moisture for biome 2.",
        "biome3Name": "Sets the display name of biome 3.",
        "biome3Height": "Sets the reference elevation for biome 3.",
        "biome3Temp": "Sets the reference temperature for biome 3.",
        "biome3Moist": "Sets the reference moisture for biome 3."
    },
    "field-interference": {
        "mode": "Selects the interference, beat or phase pattern.",
        "frequency": "Controls the spatial frequency of the pattern.",
        "phase": "Shifts the wave phase in degrees.",
        "mix": "Controls the contribution of the interference pattern.",
        "amplitude": "Controls the amplitude of the wave pattern."
    },
    "fault-lines": {
        "resolution": "Sets the number of samples along each axis of the generated heightmap. Higher values increase detail and processing cost.",
        "count": "Sets the number of fault lines.",
        "offset": "Controls the displacement across fault lines.",
        "softness": "Controls the width of the transition across faults.",
        "blend": "Controls the contribution of fault displacement to the terrain."
    },
    "seamless-terrain-output": {
        "gridSize": "Sets the number of tiles along each grid axis.",
        "mode": "Selects continuous evaluation or independent legacy tiles.",
        "blendWidth": "Sets the legacy tile blending width as a percentage.",
        "wrapOuterEdges": "Enables blending across the outer grid edges in legacy mode.",
        "interpolation": "Selects the legacy tile blending algorithm."
    },
    "reroute-heightmap": {
        "enabled": "Enables passing the connected input through this reroute node."
    },
    "reroute-vector-field": {
        "enabled": "Enables passing the connected input through this reroute node."
    },
    "reroute-material": {
        "enabled": "Enables passing the connected input through this reroute node."
    },
    "advanced-biome-designer": {
        "mode": "Selects priority-based or normalized handling of overlapping biome weights.",
        "transition": "Selects linear, smooth or hard transitions between biome regions.",
        "threshold": "Sets the cutoff for hard transitions.",
        "weight1": "Controls the relative contribution of biome 1.",
        "weight2": "Controls the relative contribution of biome 2.",
        "weight3": "Controls the relative contribution of biome 3."
    }
};
for (const [type, notes] of Object.entries(remainingParameterNotes)) {
    const previous = DETAILS[type] ?? {};
    DETAILS[type] = { ...previous, parameterNotes: { ...notes, ...previous.parameterNotes } };
}
// Vector learning notes, shared with the Academy lesson.
DETAILS["directional-field"] = { ...DETAILS["directional-field"], overview: "Creates the same two-component arrow at every sample. Angle rotates the arrow; Strength controls its length.", example: "Directional Field \u2192 Vector Magnitude (Extract: x or y).", tips: "At 0\u00b0 positive strength points right; at 90\u00b0 it points down in raster coordinates." };
DETAILS["gradient-field"] = { ...DETAILS["gradient-field"], overview: "Estimates local height derivatives along X and Y. Arrows point uphill for positive strength.", example: "Noise \u2192 Gradient Field \u2192 Vector Magnitude.", tips: "Flat regions have zero gradient; this is not a downhill water-flow map." };
DETAILS["curl-field"] = { ...DETAILS["curl-field"], overview: "Rotates the scalar gradient by 90 degrees: (\u2212Y, X). Arrows locally follow contours.", example: "Noise \u2192 Curl Field \u2192 Vector Warp (Vector Field); also connect Noise to Heightmap.", tips: "At equal strength its magnitude matches Gradient Field." };
DETAILS["vector-warp"] = { ...DETAILS["vector-warp"], overview: "Samples a heightmap at coordinates displaced by the vector components times Displacement (pixels).", example: "Noise \u2192 Vector Warp (Heightmap); Directional Field \u2192 Vector Warp (Vector Field).", tips: "Zero displacement preserves the source. Positive X samples to the right; features can appear to shift left." };
DETAILS["vector-magnitude"] = { ...DETAILS["vector-magnitude"], overview: "Extracts a scalar from each vector: length, signed X/Y, angle in degrees, divergence or curl. Scale and Offset are applied without clamping.", example: "Noise \u2192 Gradient Field \u2192 Vector Magnitude (Extract: magnitude).", tips: "Use Remap or Normalize for signed values when needed. Magnitude discards direction." };
DETAILS["reroute-vector-field"] = { ...DETAILS["reroute-vector-field"], overview: "Routes a vector connection without converting it to a heightmap.", example: "Directional Field \u2192 Reroute (vector-field) \u2192 Vector Magnitude.", tips: "Use it to organize long connections." };

DETAILS['river-path'] = {
    overview: 'Cut a channel from source to mouth. Select Edit river in 3D View. River mask is white across the bed and fades across the banks.',
    example: 'Math Expression → River Path → Terrain Output (Simple)',
    tips: 'Use + to insert a bend. Avoid crossings and very tight turns. A low valley can deepen upstream cuts or reduce the drop to zero. The channel never fills depressions. This is terrain shaping, not a water simulation.',
    parameterNotes: {
        shape: 'Straight connects points directly. Smooth rounds bends through the same points.',
        width: 'Full bed width as a percentage of the shorter terrain span.',
        shoulder: 'Blend on each bank as a percentage of the shorter span. Zero gives a hard edge.',
        depth: 'Minimum cut at sampled centreline positions as a fraction of the full height range, limited by zero.',
        fall: 'Requested source-to-mouth drop as a fraction of the height range. Distributed by distance along the curve.',
        points: 'Place 2–64 points downstream. Drag or edit X and Y from 0 to 1. Remove a point in Properties.'
    }
};
DETAILS['road-path'] = {
    overview: 'Cut or fill a corridor on a heightmap. Connect Terrain to your output and select Edit path in 3D View. Tap twice to start, then drag points. Road mask is 1 on the road and fades to 0 across the shoulder.',
    example: 'Noise → Road / Path → Building Pad → Terrain Output (Simple)',
    tips: 'Tap a plus to insert a point or drag the plus into position. Choose Remove point in Properties to shorten the route. Use Done to see downstream nodes. A crossing shares one ground height. Inspect steep grades before export.',
    parameterNotes: {
        shape: 'Straight connects points with line segments. Smooth bends through the same points. Two points always form a straight line.',
        width: 'Full road width as a percentage of the shorter terrain span.',
        shoulder: 'Blend distance on each side in the same units as width. Zero makes a hard edge.',
        profile: 'Follow terrain samples the centreline. Grade between points interpolates endpoint heights along the road.',
        offset: 'Raise or lower the road by a fraction of the full height range. Heights are limited to 0–1.',
        points: 'Start with no points. Add up to 64 in order. Select a control point to refine Point X and Point Y from 0 to 1. Adjacent points must differ. Fewer than two leave the input unchanged and the mask empty.'
    }
};
DETAILS['building-pad'] = {
    overview: 'Level a rectangular foundation. Connect Terrain to the output, select Place pad in 3D View and tap the surface. Pad mask is 1 on the floor and fades to 0 outside the transition.',
    example: 'Noise → Building Pad → Terrain Output (Simple)',
    tips: 'Choose Edit pad to drag the centre, resize with the squares or rotate with the ring. Choose Done to check the final terrain. Place the pad after a road to keep the building floor level.',
    parameterNotes: {
        placed: 'Turn off to pass the terrain through with an empty mask while retaining the placement.',
        x: 'Centre along the horizontal heightmap axis, from left (0) to right (1).',
        y: 'Centre along the vertical heightmap axis, from top (0) to bottom (1).',
        width: 'Full width as a percentage of the shorter terrain span.',
        length: 'Full length as a percentage of the shorter terrain span.',
        rotation: 'Clockwise angle in degrees around the centre in plan view.',
        target: 'Auto samples the incoming terrain at the centre. Manual keeps a fixed floor height when the pad moves.',
        height: 'Manual floor elevation from 0 to 1. This field appears when Manual is selected.',
        transition: 'Blend distance outside the floor as a percentage of the shorter terrain span. Zero creates a hard edge. The footprint stays flat.'
    }
};

DETAILS['exclusion-zone'] = {
    example: 'Noise → Exclusion Zone → Combine Masks',
    tips: 'Choose Edit region in 3D View, place at least three boundary points, and drag or insert points to refine the region. The polygon closes automatically. White in Exclusion mask marks excluded areas; Allowed area mask is the inverse. The source terrain stays unchanged. These masks do not automatically remove objects in a game engine.',
    parameterNotes: {points:'Boundary points in normalized terrain coordinates. Self-crossing outlines use the even-odd fill rule.'}
};
DETAILS['bridge-anchors'] = {
    example: 'Noise → River Path → Bridge Anchors → Terrain Output (Simple)',
    tips: 'Choose Edit anchors in 3D View and place an anchor on each bank. Drag either to reposition it. Only the two landing footprints and transitions are changed. This does not create a bridge mesh.',
    parameterNotes: {width:'Width across the bridge, as a percentage of the shorter terrain span.',
      length:'Length along the bridge direction, as a percentage of the shorter span.',
      transition:'Blend distance around each landing, as a percentage of the shorter terrain span.',
      target:'Same height uses the higher endpoint for both pads. Follow terrain uses each endpoint independently. If the two transitions would overlap along the span, no pads are applied.',
      points:'Two endpoints define the span and orientation.'}
};
DETAILS['settlement'] = {
    example:'Noise → Settlement → Terrain Output (Simple)',
    tips:'Choose Edit region in 3D View and outline the buildable region. The seed shuffles candidate sites, and the node reports how many fit. Only suitable, non-overlapping sites are flattened; there are no buildings or roads.',
    parameterNotes:{count:'Maximum number of sites requested. Fewer may fit.',
      seed:'Reproducible selection of candidate sites.',width:'Site width as a percentage of the shorter terrain span.',
      length:'Site length as a percentage of the shorter terrain span.',
      spacing:'Empty distance between the transition borders, relative to the shorter terrain span.',
      transition:'Blend distance outside the flat footprint.',
      maxSlope:'Maximum terrain gradient over a candidate site, in degrees, using the height/span ratio below.',
      heightSpan:'Physical terrain relief as a percentage of the shorter terrain width. For 100 m width and 40 m relief, use 40.',
      points:'Editable polygon boundary; sites and transitions stay inside it on the sampled grid.'}
};

DETAILS['settlement-layout'] = {
    example:'Noise → Settlement Layout → Terrain Output (Simple)',
    tips:'Start with only a Terrain connection. Inspect the four outputs separately; white means selected. Area Mask (white is allowed) positions the settlement using the bounding box of the selected area; Exclusion Mask (white is blocked) removes roads, plaza and lots. The plaza and roads can be clipped or disconnected by these masks. Building footprints are accepted only if completely inside the permitted sampled area. Heights are unchanged: use existing slope or terrain masks to avoid unsuitable sites.',
    parameterNotes:{
        seed:'Reproducible street layout and lot selection.',
        style:'Organic uses curved streets and varied, rotated footprints. Regular uses straight streets and aligned footprints.',
        size:'Diameter relative to the shorter terrain span, or the shorter side of the Area Mask bounding box.',
        density:'Fraction of candidate lots to attempt. Fewer may fit; zero leaves only streets and the plaza.',
        buildingSize:'Nominal building width as a percentage of the settlement diameter. Also changes the block spacing.',
        roadWidth:'Nominal street width as a percentage of the settlement diameter.',
        maskResolution:'All four masks use the same grid. Input inherits terrain resolution, or choose an independent mask width. The terrain itself is unchanged.'
    }
};

// Resolution is a shared contract, with distinct roles for terrain and masks.
for (const type of ['building-pad','road-path','river-path','exclusion-zone','bridge-anchors','settlement']) {
    DETAILS[type].parameterNotes.maskResolution = type==='exclusion-zone'
        ? 'From input keeps the reference terrain grid. Choose a separate size for both complementary masks.'
        : 'From input keeps the terrain grid. Choose a smaller or larger grid for the exported mask only; the Terrain output remains unchanged.';
}
for (const type of ['math-expression','field-painter','spline','image-guided-terrain','ridged-mountains','fault-lines','script-heightmap']) {
    if (!DETAILS[type]) continue;
    DETAILS[type].parameterNotes = {...DETAILS[type].parameterNotes,
        resolutionMode: 'From input inherits the connected grid. Custom deliberately generates on the selected resolution. Without an input, the configured resolution is used.'};
}
for (const type of ['output','terrain-output-simple','terrain-output-material']) {
    if (!DETAILS[type]) continue;
    DETAILS[type].parameterNotes = {...DETAILS[type].parameterNotes,
        outputResolution: 'From input preserves the incoming terrain. Choose a target width to resample the final terrain while preserving its aspect ratio. Texture images retain their own resolution.'};
}

if (DETAILS['mask-painter']) DETAILS['mask-painter'].parameterNotes = {
    ...DETAILS['mask-painter'].parameterNotes,
    maskResolution: 'From input uses the terrain grid. Choose a separate mask width to paint at a different resolution; the original terrain is not changed.'
};

DETAILS['water-body'] = {
  overview: 'Detect closed depressions and independent spill elevations or draw a manual region. Terrain heights are preserved. Water Body records are exported with HANNES Game World ZIP; the mask can drive materials.',
  example: 'Connect terrain to Water Body, then Terrain to Terrain Output. Choose Edit water in 3D View. In Automatic (selected), click a lake to select or deselect it. Use Show Water (wave icon) to toggle the actual water preview; selections remain visible after leaving Edit water. Leave the global water level off for independent inland lakes.',
  parameterNotes: {
    mode:'Automatic (all) includes detected basins; Automatic (selected) includes only basins containing a control point. Manual region automatically fills enclosed basins inside the drawn polygon. Its boundary is treated as an outlet, not a dam.',
    minArea:'Minimum wet area as a percentage of the entire analysis grid. Larger values remove tiny puddles.',
    minDepth:'Minimum water depth in terrain height units after applying the fill fraction.',
    fill:'Percentage of the vertical range between the analysed basin floor and its lowest spill. Lower values can separate a basin into several ponds.',
    points:'Click basins to toggle selection, or outline a manual region with at least three points. Right-click a region point to remove it; Clear region removes all points.',
    maskResolution:'Controls the separate output mask only. The original terrain stays unchanged. Basin analysis is bounded to 256 cells per axis.'
  }
};

DETAILS['vegetation'] = {
  overview: 'Non-destructive planting coverage for HANNES Game. Terrain passes through unchanged. White areas allow trees, black areas exclude them; gray weights reduce density.',
  example: 'Connect terrain to Vegetation, then Terrain to Terrain Output. Activate the brush icon in 3D View, choose Paint in its Brush menu and drag around your forest. Use Erase to clear fields or paths. Click the same brush icon again to finish. Top view is available in the 3D View toolbar. Export Game Source (.world.zip). No Generate trees checkbox is needed when a Vegetation node is on the supported terrain path.',
  parameterNotes: {
    startArea:'Empty starts with no vegetation. Entire terrain starts with full coverage. A connected Mask overrides this setting. Brush edits apply afterward.',
    density:'Scales the final planting probability. 0% produces no trees; 100% permits all otherwise valid locations in white areas.',
    seed:'Repeatable tree distribution. Change it for a different arrangement. The preview shows coverage, not final tree positions.'
  }
};

DETAILS['player-spawn'] = {
  overview: 'Set one optional player start for HANNES Game. The heightmap, materials and resolution pass through unchanged.',
  example: 'Connect terrain to Player Spawn, then its Terrain to Terrain Output. Choose Place spawn in 3D View, click the terrain and drag the direction arrow. Click the same toolbar button (Done) when finished. Play World starts at the authored position if the ground is walkable. Game can move the start to nearby valid ground when necessary.',
  parameterNotes: {
    placed:'Uncheck to clear the authored start. Without a placed spawn, Game uses its automatic start.',
    x:'Normalized position along the terrain X axis.',
    y:'Normalized position along the terrain Z axis (map Y).',
    yaw:'Godot Y-axis rotation in degrees. 0 faces the top of the map; 90 faces left, -90 faces right.'
  }
};

DETAILS['asset-placement'] = {
  overview: 'Place neutral asset anchors for HANNES Game without modifying terrain.',
  example: 'Connect terrain to Asset Anchors, then Terrain to Terrain Output. Choose the cube icon (Edit anchors) in 3D View. Click to add, click a marker to select, drag it to move, drag its arrow to rotate, or right-click to remove. Set Rotation and Scale in Properties. Game selects the object itself. Choose the same toolbar button (Done) when finished. Play World requires Game R16.',
  parameterNotes: {
    points:'Up to 64 objects per node and 256 per world. Markers are placement guides; Game creates the final geometry on the actual terrain. Uniform scale is 0.25–4.'
  }
};
