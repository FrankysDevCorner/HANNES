export const definition = {
    native: { category: "C", implemented: true, status: "native", generator: false },
    type: 'material-blend', label: 'Material Blend', category: 'Advanced Materials',
    description: 'Blend two distribution materials with an optional scalar mask. Chain for additional materials.',
    inputs: [{ id: 'a', label: 'Material A', type: 'material' }, { id: 'b', label: 'Material B', type: 'material' }, { id: 'mask', label: 'Mask (optional)', type: 'heightmap', optional: true }],
    outputs: [{ id: 'material', label: 'Material', type: 'material' }],
    parameters: [{ id: 'strength', label: 'Strength', type: 'number', default: 1, min: 0, max: 1 }, { id: 'mode', label: 'Blend mode', type: 'enum', default: 'Linear', options: ['Linear', 'Smooth', 'Hard'] }, { id: 'threshold', label: 'Hard threshold', type: 'number', default: .5, min: 0, max: 1 }, { id: 'invert', label: 'Invert mask', type: 'enum', default: 'No', options: ['No', 'Yes'] }]
};
