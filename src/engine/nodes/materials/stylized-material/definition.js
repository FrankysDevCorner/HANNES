import { styles } from "./presets.js";
export const definition = {
    native: { category: 'C', implemented: true, status: 'native', generator: false },
    type: 'stylized-material', label: 'Stylized Material', category: 'Materials',
    description: 'Stylized elevation and slope colors with adjustable surface finish. Does not change terrain geometry.',
    inputs: [{ id: 'heightmap', label: 'Heightmap', type: 'heightmap' }],
    outputs: [{ id: 'heightmap', label: 'Textured terrain', type: 'heightmap' }, { id: 'material', label: 'Material data', type: 'material' }],
    parameters: [
        { id: 'style', label: 'Style', type: 'enum', default: 'Diorama', options: Object.keys(styles) },
        { id: 'palette', label: 'Palette', type: 'enum', default: 'Alpine', options: ['Alpine', 'Desert', 'Arctic', 'Fantasy', 'Autumn', 'Custom'] },
        ...[['lowland', 'Lowland color', '#367c91'], ['highland', 'Highland color', '#83a953'], ['rock', 'Rock color', '#938a76'], ['snow', 'Snow color', '#f5f2df']].map(([id, label, value]) => ({ id, label, type: 'color', default: value })),
        ...[['roughness', 'Roughness', .38, .04, 1], ['metallic', 'Metallic', 0, 0, 1], ['rockSlope', 'Rock slope', .62, 0, 1], ['snowLine', 'Snow line', .8, 0, 1], ['variation', 'Color variation', .15, 0, 1], ['transition', 'Color transition', .35, 0, 1]].map(([id, label, value, min, max]) => ({ id, label, type: 'number', default: value, min, max })),
        { id: 'bands', label: 'Color bands', type: 'integer', default: 4, min: 2, max: 12 },
        { id: 'cells', label: 'Facet grid', type: 'integer', default: 16, min: 4, max: 64 }
    ]
};
