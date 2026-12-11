import * as THREE from '../../../../vendor/three-0.160.0/three.module.js';
// glTF uses +Y up, UV origin at the upper left and counter-clockwise faces.
export function terrainGlb(terrain, { size = 100, amplitude = 1, collision = true, images = {} } = {}) {
    const { width: w, height: h, data, metadata = {} } = terrain;
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || data?.length !== w * h || !Number.isFinite(size) || size <= 0 || !Number.isFinite(amplitude) || amplitude <= 0)
        throw new Error('Invalid terrain dimensions');
    if (metadata.spherical || ['mask', 'material-weight'].includes(metadata.fieldPainter?.mode))
        throw new Error('Godot export requires a planar terrain heightmap.');
    const low = Number.isInteger(metadata.lowPolyCells) && metadata.lowPolyCells >= 4 && metadata.lowPolyCells <= 64;
    const geometry = new THREE.PlaneGeometry(size, size, Math.min(w - 1, low ? metadata.lowPolyCells : 1024), Math.min(h - 1, low ? metadata.lowPolyCells : 1024));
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
    const name = collision ? 'Terrain-col' : 'Terrain';
    const json = { asset: { version: '2.0', generator: 'HANNES' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name, mesh: 0 }], meshes: [{ name, primitives: [] }], materials: [{ name: 'Terrain Material', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } }], buffers: [{ byteLength: 0 }], bufferViews: [], accessors: [] };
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
    const primitive = { attributes: { POSITION: accessor(pos.array, 'VEC3', 5126, 34962, true), NORMAL: accessor(geometry.attributes.normal.array, 'VEC3', 5126, 34962), TEXCOORD_0: accessor(uv.array, 'VEC2', 5126, 34962) }, indices: accessor(geometry.index.array, 'SCALAR', geometry.index.array instanceof Uint32Array ? 5125 : 5123, 34963), material: 0 };
    json.meshes[0].primitives.push(primitive);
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
