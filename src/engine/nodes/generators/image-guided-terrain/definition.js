import { generateGuidedTerrain } from './implementation.js';
export const definition = {
    native: { category: "C", implemented: true, generator: true },
    type: 'image-guided-terrain', label: 'Image Guided Terrain', category: "Generators",
    description: 'Use image brightness, color regions or contours to guide an existing terrain. Connect a base heightmap or use a flat base. Without an image, the base is unchanged. Negative Mix targets the inverted guide; negative Max lowers terrain using a guide-based cap. Add supports signed, unclamped displacement. Image pixels are saved with the project.',
    inputs: [{ id: 'heightmap', label: 'Base terrain (optional)', type: 'heightmap', optional: true }],
    outputs: [{ id: 'heightmap', label: 'Guided terrain', type: 'heightmap' }, { id: 'guide', label: 'Guide mask', type: 'heightmap' }],
    parameters: [
        { id: 'image', label: 'Guide image', type: 'image', default: '' },
        { id: 'resolution', label: 'Resolution (without input)', type: 'integer', default: 256, min: 2, max: 4096 },
        { id: 'mode', label: 'Guide mode', type: 'enum', default: 'luminance', options: ['luminance', 'color-region', 'contours'] },
        { id: 'targetColor', label: 'Region color', type: 'color', default: '#32a852' },
        { id: 'tolerance', label: 'Color tolerance', type: 'number', default: 0.12, min: 0, max: 1 },
        { id: 'softness', label: 'Region softness', type: 'number', default: 0.1, min: 0, max: 1 },
        { id: 'contourStrength', label: 'Contour sensitivity', type: 'number', default: 3, min: 0, max: 20 },
        { id: 'strength', label: 'Terrain influence', type: 'number', default: 0.5, min: -2, max: 2 },
        { id: 'blend', label: 'Blend mode', type: 'enum', default: 'add', options: ['add', 'mix', 'max'] },
        { id: 'invert', label: 'Invert guide', type: 'boolean', default: false }
    ]
};
export const execute = (inputs, parameters) => generateGuidedTerrain(inputs, parameters);
