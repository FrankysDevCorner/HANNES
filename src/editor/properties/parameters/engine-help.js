import { executeOperation, getOperation } from '../../../engine/nodes/registry.js';
// Explicitly scoped examples: identical parameter IDs need not mean identical things.
const extra = {
    'ridged-mountains': {
        sharpness:[1,5,'Higher values narrow the crests and deepen the spaces between ridges.'],
        warp:[0,1.3,'Bends the underlying pattern to break up regular ridgelines.'],
    },
    dunes: {
        asymmetry:[0,1,'Shifts the crest to give each dune a steeper side.'],
        frequency:[4,20,'Controls how many dune crests fit across the terrain.'],
        direction:[0,75,'Rotates the dune field in degrees.'],
        irregularity:[0,1,'Distorts the repeating bands of sand.'],
    },
    'island-archipelago': {
        coastRoughness:[0,1,'Adds smaller inlets and outcrops along the coast.'],
        relief:[0.1,1,'Changes the height variation inside the islands.'],
        count:[1,10,'Sets how many islands the generator attempts to place.'],
        coverage:[0.2,0.8,'Higher coverage allows islands to grow and merge.'],
    },
    mesa: {
        count:[1,8,'Sets how many mesas are placed across the map.'],
        steepness:[0,1,'Changes the slope between the summit and the surrounding plain.'],
        plateau:[0.1,0.8,'Sets the flat portion of the summit.'],
        radius:[0.1,0.45,'Controls the footprint of each mesa.'],
    },
    fjord: {
        meander:[0,1,'Controls how far the inlet bends away from a straight path.'],
        depth:[0.1,0.9,'Sets how deeply the inlet cuts into the terrain.'],
        branches:[1,7,'Controls the number of side channels.'],
        width:[0.015,0.12,'Sets the width of the carved inlet.'],
    },
    'crater-field': {
        rim:[0,0.8,'Raises the ring around each impact.'],
        variation:[0,1,'Varies crater sizes around the chosen radius.'],
        count:[4,60,'Sets how many impacts are scattered across the surface.'],
        radius:[0.03,0.15,'Sets the typical radius of an impact.'],
    },
    'atoll-archipelago': {
        count:[1,12,'Sets the number of atolls placed in the region.'],
        size:[0.08,0.32,'Controls the footprint of each atoll.'],
        atoll:[0,1,'Carves out the centre of each island to form a lagoon.'],
    },
    'river-delta': {
        width:[0.006,0.05,'Widens the channels while keeping the branching pattern fixed.'],
        meander:[0,1,'Adds bends to the channels.'],
        spread:[0.2,1,'Controls how widely the channels fan out.'],
        branches:[2,12,'Sets the number of branching channels.'],
    },
    'river-carving': {depth:[0.05,0.75,'Controls how far the river cuts into the surface.']},
    badlands: {density:[4,32,'Sets the frequency of fine erosion features.']},
    'slope-mask': {low:[0.05,0.65,'Raises the lower slope threshold to exclude gentler terrain.']},
};
export const visualPairs = Object.entries(extra).flatMap(([type,items]) =>
    Object.entries(items).map(([id,[a,b]]) => [type,id,a,b]));
const examples = {
    'voxel-terrain': { blockSize: [2, 12], levels: [4, 24] },
    noise: { scale: [2, 12], octaves: [1, 6], roughness: [0.15, 0.85], seed: [42, 123] },
    shape: { shape: ['circle', 'diamond'], size: [0.18, 0.4], softness: [0.01, 0.2], centerX: [0.3, 0.7], centerY: [0.3, 0.7] },
    voronoi: { jitter: [0, 1], cells: [3, 7], mode: ['cells', 'edges'] },
    'gaussian-blur': { radius: [0, 6], strength: [0, 1] },
    terrace: { steps: [3, 12], strength: [0, 1], softness: [0, 0.8] },
    'thermal-erosion': { iterations: [1, 40], strength: [0, 1], talus: [0, 0.04] },
    'hydraulic-erosion': { iterations: [1, 25], strength: [0, 1], rainfall: [0.02, 0.2], evaporation: [0.05, 0.7] },
    remap: { outputStart: [0, 0.5], outputEnd: [0.4, 1], inputStart: [0, 0.4], inputEnd: [0.6, 1], clamp: [false, true] },
    'height-material-layers': { elevation: [0.25, 0.75] },
    'pbr-material-layers': { elevation: [0.25, 0.75] }
};
const descriptions = {
    blockSize: 'Width and height of each averaging block in samples.', levels: 'Number of discrete elevation levels.', scale: 'Higher values fit more noise features into the same area.', roughness: 'Controls the relative amplitude of finer noise layers.', octaves: 'Controls the number of combined noise layers.', seed: 'Changes the deterministic random pattern.', shape: 'Selects the outline of the generated mask.', size: 'Changes the extent of the shape.', softness: 'Controls the softness of the transition.', centerX: 'Moves the shape horizontally.', centerY: 'Moves the shape vertically.', radius: 'Controls the neighborhood used for smoothing.', steps: 'Controls the number of terrace levels.', strength: 'Controls the intensity of this operation.', iterations: 'Controls the number of simulation steps.', talus: 'Controls the height difference needed for downhill redistribution.', rainfall: 'Controls water added during simulation.', evaporation: 'Controls water removed during simulation.', outputStart: 'Sets the lower output endpoint.', outputEnd: 'Sets the upper output endpoint.', inputStart: 'Sets the lower input endpoint in manual mode.', inputEnd: 'Sets the upper input endpoint in manual mode.', clamp: 'Controls whether values outside the input range are clipped.', mode: 'Selects the type of cellular output.', jitter: 'Moves seed points away from their regular positions.', cells: 'Controls the number of cells per axis.', elevation: 'Moves a material layer to a different elevation; neighboring layers blend between their elevation stops.', height1: 'Sets the sand layer elevation.', height2: 'Sets the grass layer elevation.', height3: 'Sets the rock layer elevation.', height4: 'Sets the snow layer elevation.'
};
export function engineHelp(type, id) {
    const pair = extra[type]?.[id];
    if (pair) return {values:pair.slice(0,2), labels:pair.slice(0,2).map(String), text:pair[2]};
    const values = examples[type]?.[id]; return values ? { values, labels: values.map(String), text: descriptions[id] } : null; }
export function exampleField(type, id, value) {
    if (type === 'pbr-material-layers')
        type = 'height-material-layers';
    const def = getOperation(type);
    const params = Object.fromEntries(def.parameters.map(p => [p.id, p.default]));
    if ('resolution' in params)
        params.resolution = 64;
    if (type === 'voronoi')
        params.mode = 'cells';
    if (type === 'remap')
        Object.assign(params, { mode: 'manual', inputStart: 0.2, inputEnd: 0.8 });
    params[id] = value;
    if (type === 'height-material-layers')
        params.layers = [{ height: 0, color: '#c9b486' }, { height: value, color: '#608a50' }, { height: 1, color: '#e6ebee' }];
    const base = executeOperation('noise', {}, { resolution: 64, seed: 42, scale: 5, octaves: 5, roughness: 0.7 });
    const result = executeOperation(type, def.inputs.length ? { heightmap: base } : {}, params);
    const field = result.heightmap ?? result;
    if (type === 'height-material-layers') {
        const maps = result.material.metadata.materialWeightMaps;
        const keys = Object.keys(maps);
        const colors = result.material.metadata.materialLayers.map(l => [1, 3, 5].map(i => parseInt(l.color.slice(i, i + 2), 16)));
        const rgb = new Uint8ClampedArray(field.data.length * 3);
        for (let i = 0; i < field.data.length; i++)
            for (let c = 0; c < 3; c++)
                rgb[i * 3 + c] = keys.reduce((sum, k, j) => sum + (maps[k].data ?? maps[k])[i] / 255 * colors[j][c], 0);
        return { ...field, rgb };
    }
    return field;
}
export function engineIllustration(type, id, value) {
    const field = exampleField(type, id, value);
    const canvas = document.createElement('canvas');
    canvas.width = field.width;
    canvas.height = field.height;
    const ctx = canvas.getContext('2d'), pixels = ctx.createImageData(field.width, field.height);
    for (let i = 0; i < field.data.length; i++) {
        const shade = Math.round(Math.max(0, Math.min(1, field.data[i])) * 255);
        pixels.data.set(field.rgb ? [...field.rgb.subarray(i * 3, i * 3 + 3), 255] : [shade, shade, shade, 255], i * 4);
    }
    ctx.putImageData(pixels, 0, 0);
    canvas.style.cssText = 'width:100%;height:auto;display:block;border-radius:4px';
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
}
