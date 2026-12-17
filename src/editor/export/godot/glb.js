import * as THREE from '../../../../vendor/three-0.160.0/three.module.js';
export const TERRAIN_CHUNK_GRIDS = Object.freeze([1, 2, 4, 8, 16]);

// Small or low-poly terrains cannot have more nonempty chunks than cells.
export function terrainMeshLayout(terrain, chunkGrid = 1) {
    if (!TERRAIN_CHUNK_GRIDS.includes(chunkGrid))
        throw new Error('Choose a supported terrain mesh layout.');
    const { width, height, metadata = {} } = terrain;
    const low = Number.isInteger(metadata.lowPolyCells) && metadata.lowPolyCells >= 4 && metadata.lowPolyCells <= 64;
    const segmentsX = Math.min(width - 1, low ? metadata.lowPolyCells : 1024);
    const segmentsY = Math.min(height - 1, low ? metadata.lowPolyCells : 1024);
    return { segmentsX, segmentsY, columns: Math.min(chunkGrid, segmentsX), rows: Math.min(chunkGrid, segmentsY) };
}

// Split the already sampled global mesh. Border vertices deliberately share identical
// positions, normals and UVs; independent chunks must not recompute normals or UVs.
function* meshParts(geometry, { segmentsX, segmentsY, columns, rows }) {
    const { position, normal, uv } = geometry.attributes;
    if (columns === 1 && rows === 1) {
        yield { name: 'Terrain', position: position.array, normal: normal.array, uv: uv.array, indices: geometry.index.array };
        return;
    }
    const stride = segmentsX + 1;
    const sourceIndices = geometry.index.array;
    for (let row = 0; row < rows; row++) {
        const y0 = Math.floor(row * segmentsY / rows), y1 = Math.floor((row + 1) * segmentsY / rows);
        for (let col = 0; col < columns; col++) {
            const x0 = Math.floor(col * segmentsX / columns), x1 = Math.floor((col + 1) * segmentsX / columns);
            const width = x1 - x0 + 1, height = y1 - y0 + 1, count = width * height;
            const p = new Float32Array(count * 3), n = new Float32Array(count * 3), t = new Float32Array(count * 2);
            for (let y = y0; y <= y1; y++) {
                const from = y * stride + x0, to = (y - y0) * width;
                p.set(position.array.subarray(from * 3, (from + width) * 3), to * 3);
                n.set(normal.array.subarray(from * 3, (from + width) * 3), to * 3);
                t.set(uv.array.subarray(from * 2, (from + width) * 2), to * 2);
            }
            // glTF reserves the maximum component value for primitive restart.
            const indices = count <= 65535 ? new Uint16Array((width - 1) * (height - 1) * 6)
                : new Uint32Array((width - 1) * (height - 1) * 6);
            let i = 0;
            for (let y = y0; y < y1; y++) {
                const begin = (y * segmentsX + x0) * 6, end = (y * segmentsX + x1) * 6;
                for (let j = begin; j < end; j++) {
                    const v = sourceIndices[j];
                    indices[i++] = (Math.floor(v / stride) - y0) * width + v % stride - x0;
                }
            }
            yield { name: `Terrain_${String(row).padStart(2, '0')}_${String(col).padStart(2, '0')}`, position: p, normal: n, uv: t, indices };
        }
    }
}

// glTF uses +Y up, UV origin at the upper left and counter-clockwise faces.
export function terrainGlb(terrain, { size = 100, amplitude = 1, collision = true, images = {}, chunkGrid = 1 } = {}) {
    const { width: w, height: h, data, metadata = {} } = terrain;
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || data?.length !== w * h || !Number.isFinite(size) || size <= 0 || !Number.isFinite(amplitude) || amplitude <= 0)
        throw new Error('Invalid terrain dimensions');
    if (metadata.spherical || ['mask', 'material-weight'].includes(metadata.fieldPainter?.mode))
        throw new Error('Godot export requires a planar terrain heightmap.');
    const layout = terrainMeshLayout(terrain, chunkGrid);
    const geometry = new THREE.PlaneGeometry(size, size, layout.segmentsX, layout.segmentsY);
    geometry.rotateX(-Math.PI / 2);
    const pos = geometry.attributes.position, uv = geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i), v = 1 - uv.getY(i);
        const sample = data[Math.min(h - 1, Math.floor(v * h)) * w + Math.min(w - 1, Math.floor(u * w))];
        if (!Number.isFinite(sample))
            throw new Error('Non-finite terrain sample');
        pos.setY(i, (sample - .5) * size * .4 * amplitude);
        uv.setY(i, v);
    }
    geometry.computeVertexNormals();
    const json = { asset: { version: '2.0', generator: 'HANNES' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [{ name: 'Terrain Material', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } }], buffers: [{ byteLength: 0 }], bufferViews: [], accessors: [] };
    const chunks = [];
    let offset = 0;
    const append = (array, target) => { const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength); const index = json.bufferViews.length; json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target ? { target } : {}) }); chunks.push({ offset, bytes }); offset += (bytes.length + 3) & ~3; return index; };
    const accessor = (array, type, componentType, target, bounds = false) => { const n = type === 'SCALAR' ? 1 : type === 'VEC2' ? 2 : 3; const a = { bufferView: append(array, target), componentType, count: array.length / n, type }; if (bounds) {
        a.min = Array(n).fill(Infinity);
        a.max = Array(n).fill(-Infinity);
        for (let i = 0; i < array.length; i++) {
            const k = i % n;
            a.min[k] = Math.min(a.min[k], array[i]);
            a.max[k] = Math.max(a.max[k], array[i]);
        }
    } return json.accessors.push(a) - 1; };
    for (const part of meshParts(geometry, layout)) {
        const name = collision ? part.name + '-col' : part.name;
        const primitive = { attributes: { POSITION: accessor(part.position, 'VEC3', 5126, 34962, true), NORMAL: accessor(part.normal, 'VEC3', 5126, 34962), TEXCOORD_0: accessor(part.uv, 'VEC2', 5126, 34962) }, indices: accessor(part.indices, 'SCALAR', part.indices instanceof Uint32Array ? 5125 : 5123, 34963), material: 0 };
        const mesh = json.meshes.push({ name, primitives: [primitive] }) - 1;
        json.scenes[0].nodes.push(json.nodes.push({ name, mesh }) - 1);
    }
    const mat = json.materials[0], pbr = mat.pbrMetallicRoughness;
    for (const [key, bytes] of Object.entries(images)) {
        if (!bytes?.length)
            continue;
        json.images ??= [];
        json.textures ??= [];
        const source = json.images.push({ bufferView: append(bytes), mimeType: 'image/png' }) - 1;
        const index = json.textures.push({ source }) - 1;
        if (key === 'albedo')
            pbr.baseColorTexture = { index };
        if (key === 'normal')
            mat.normalTexture = { index };
        if (key === 'metallicRoughness') {
            pbr.metallicRoughnessTexture = { index };
            pbr.metallicFactor = 1;
        }
    }
    if (!images.albedo)
        pbr.baseColorFactor = [.32, .42, .25, 1];
    json.buffers[0].byteLength = offset;
    const text = new TextEncoder().encode(JSON.stringify(json)), jlen = (text.length + 3) & ~3;
    const out = new Uint8Array(12 + 8 + jlen + 8 + offset), dv = new DataView(out.buffer);
    [0x46546c67, 2, out.length, jlen, 0x4e4f534a].forEach((v, i) => dv.setUint32(i * 4, v, true));
    out.fill(32, 20, 20 + jlen);
    out.set(text, 20);
    dv.setUint32(20 + jlen, offset, true);
    dv.setUint32(24 + jlen, 0x004e4942, true);
    for (const chunk of chunks)
        out.set(chunk.bytes, 28 + jlen + chunk.offset);
    geometry.dispose();
    return out;
}
