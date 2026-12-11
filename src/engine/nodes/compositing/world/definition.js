export const worldResolutions = ['256', '512', '1024', '2048', '4096'];
export const worldGrids = ['1', '2', '4', '8', '16', '32', '64'];
export function worldDimensions(resolution = '4096', gridSize = '8') {
    if (!worldResolutions.includes(String(resolution)) || !worldGrids.includes(String(gridSize)))
        throw new RangeError('Invalid World dimensions');
    const size = Number(resolution), grid = Number(gridSize), tile = size / grid;
    if (tile < 32)
        throw new RangeError('World tiles require at least 32 pixels');
    return { size, grid, tile, count: grid * grid };
}
export const definition = {
    native: { category: "B", implemented: false, status: "special", generator: false }, type: 'world', label: 'World', category: 'Compositing', description: 'A world authored in the independent World Studio. Empty worlds produce a flat heightmap.', inputs: [], outputs: [{ id: 'heightmap', label: 'Heightmap', type: 'heightmap' }], parameters: [{ id: 'worldResolution', label: 'World Resolution', type: 'enum', default: '4096', options: worldResolutions }, { id: 'worldGrid', label: 'World Grid', type: 'enum', default: '8', options: worldGrids }, { id: 'worldBlend', label: 'Blend Width', type: 'number', default: 20, min: 0, max: 50 }, { id: 'worldLayout', label: 'World Layout', type: 'text', default: '{}' }, { id: 'worldStudioSettings', label: 'World Studio Settings', type: 'text', default: '{}' }]
};
export const worldTileSizes = ['32', '64', '128', '256', '512', '1024', '2048', '4096'];
export function availableWorldTileSizes(resolution) { return worldTileSizes.filter(t => worldGrids.includes(String(Number(resolution) / Number(t)))); }
