import test from 'node:test';
import assert from 'node:assert/strict';
import { terrainGlb, terrainMeshLayout, TERRAIN_CHUNK_GRIDS } from '../src/editor/export/godot/glb.js';

function field(width, height, metadata = {}) {
    const data = Float32Array.from({ length: width * height }, (_, i) =>
        .5 + .21 * Math.sin(i % width * .13) * Math.cos(Math.floor(i / width) * .17));
    return { width, height, data, metadata };
}
function parse(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    assert.equal(view.getUint32(0, true), 0x46546c67);
    assert.equal(view.getUint32(4, true), 2);
    assert.equal(view.getUint32(8, true), bytes.length);
    const length = view.getUint32(12, true);
    assert.equal(view.getUint32(16, true), 0x4e4f534a);
    const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)));
    const binary = bytes.subarray(28 + length);
    assert.equal(view.getUint32(20 + length, true), binary.length);
    assert.equal(view.getUint32(24 + length, true), 0x004e4942);
    assert.equal(json.buffers[0].byteLength, binary.length);
    for (const v of json.bufferViews) {
        assert.equal(v.byteOffset % 4, 0);
        assert.ok(v.byteOffset + v.byteLength <= binary.length);
    }
    const read = index => {
        const a = json.accessors[index], b = json.bufferViews[a.bufferView];
        const Type = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
        const size = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
        assert.equal(b.byteLength, a.count * size * Type.BYTES_PER_ELEMENT);
        return new Type(binary.buffer, binary.byteOffset + b.byteOffset, a.count * size);
    };
    return { json, binary, read };
}
function compare(terrain, grid, single, chunks) {
    const { segmentsX: sx, segmentsY: sy, columns, rows } = terrainMeshLayout(terrain, grid);
    const base = single.json.meshes[0].primitives[0], stride = sx + 1;
    const attrs = Object.entries(base.attributes).map(([name, index]) =>
        [name, single.read(index), name === 'TEXCOORD_0' ? 2 : 3]);
    const baseIndices = single.read(base.indices);
    assert.equal(chunks.json.meshes.length, columns * rows);
    assert.equal(chunks.json.nodes.length, columns * rows);
    assert.deepEqual(chunks.json.scenes[0].nodes, Array.from({ length: columns * rows }, (_, i) => i));
    let total = 0;
    for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
        const index = row * columns + col, mesh = chunks.json.meshes[index], p = mesh.primitives[0];
        assert.equal(chunks.json.nodes[index].mesh, index);
        assert.equal(mesh.primitives.length, 1);
        assert.equal(p.material, 0);
        const x0 = Math.floor(col * sx / columns), x1 = Math.floor((col + 1) * sx / columns);
        const y0 = Math.floor(row * sy / rows), y1 = Math.floor((row + 1) * sy / rows);
        const width = x1 - x0 + 1, count = width * (y1 - y0 + 1);
        for (const [name, source, components] of attrs) {
            const values = chunks.read(p.attributes[name]);
            assert.equal(values.length, count * components);
            for (let y = y0; y <= y1; y++) {
                const from = (y * stride + x0) * components, to = (y - y0) * width * components;
                assert.deepEqual(values.subarray(to, to + width * components), source.subarray(from, from + width * components));
            }
            if (name === 'POSITION') {
                const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
                for (let i = 0; i < values.length; i++) {
                    min[i % 3] = Math.min(min[i % 3], values[i]);
                    max[i % 3] = Math.max(max[i % 3], values[i]);
                }
                const a = chunks.json.accessors[p.attributes[name]];
                assert.deepEqual(a.min, min);
                assert.deepEqual(a.max, max);
            }
        }
        const indices = chunks.read(p.indices);
        assert.equal(indices.length, (x1 - x0) * (y1 - y0) * 6);
        assert.equal(indices.BYTES_PER_ELEMENT, count <= 65535 ? 2 : 4);
        let i = 0;
        for (let y = y0; y < y1; y++) for (let j = (y * sx + x0) * 6; j < (y * sx + x1) * 6; j++) {
            const v = indices[i++];
            assert.ok(v < count);
            assert.equal((Math.floor(v / width) + y0) * stride + v % width + x0, baseIndices[j]);
        }
        total += indices.length;
    }
    assert.equal(total, baseIndices.length);
}

test('Godot single mesh remains the default and preserves collision naming', () => {
    const terrain = field(18, 13);
    const bytes = terrainGlb(terrain);
    assert.deepEqual(bytes, terrainGlb(terrain, { chunkGrid: 1 }));
    assert.equal(parse(bytes).json.nodes[0].name, 'Terrain-col');
    assert.equal(parse(terrainGlb(terrain, { collision: false })).json.nodes[0].name, 'Terrain');
    assert.deepEqual(TERRAIN_CHUNK_GRIDS, [1, 2, 4, 8, 16]);
});

test('Godot chunks retain every triangle, normal and global UV on uneven rectangular grids', () => {
    const terrain = field(18, 13), before = terrain.data.slice();
    const single = parse(terrainGlb(terrain, { size: 235, amplitude: 1.7 }));
    for (const grid of [2, 4, 8, 16]) {
        const chunks = parse(terrainGlb(terrain, { size: 235, amplitude: 1.7, chunkGrid: grid }));
        compare(terrain, grid, single, chunks);
        const { columns, rows } = terrainMeshLayout(terrain, grid);
        assert.equal(new Set(chunks.json.nodes.map(n => n.name)).size, columns * rows);
        assert.ok(chunks.json.nodes.every(n => n.name.endsWith('-col')));
    }
    assert.deepEqual(terrain.data, before);
});

test('Godot chunks share one embedded PBR material and texture set', () => {
    const terrain = field(17, 15);
    const image = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAHUlEQVR4nGNkYEgRZGAgHrEwCDKQBEY1jGoYOhoAC/ECoGoffgAAAAAASUVORK5CYII=', 'base64'));
    const images = { albedo: image, normal: image, metallicRoughness: image };
    const single = parse(terrainGlb(terrain, { collision: false, images }));
    const chunks = parse(terrainGlb(terrain, { collision: false, images, chunkGrid: 8 }));
    assert.deepEqual(chunks.json.materials, single.json.materials);
    assert.deepEqual(chunks.json.textures, single.json.textures);
    assert.equal(chunks.json.images.length, 3);
    for (const entry of chunks.json.images) {
        const v = chunks.json.bufferViews[entry.bufferView];
        assert.deepEqual(chunks.binary.subarray(v.byteOffset, v.byteOffset + v.byteLength), image);
    }
    assert.ok(chunks.json.nodes.every(n => !n.name.endsWith('-col')));
    compare(terrain, 8, single, chunks);
});

test('Godot chunk grid clamps to tiny and low-poly terrain cells', () => {
    for (const terrain of [field(3, 5), field(93, 65, { lowPolyCells: 4 }), field(2, 2)]) {
        const single = parse(terrainGlb(terrain));
        const layout = terrainMeshLayout(terrain, 16);
        const chunks = parse(terrainGlb(terrain, { chunkGrid: 16 }));
        assert.equal(layout.columns, Math.min(16, layout.segmentsX));
        assert.equal(layout.rows, Math.min(16, layout.segmentsY));
        compare(terrain, 16, single, chunks);
    }
    for (const grid of [0, 3, 32, 2.5, '8', NaN])
        assert.throws(() => terrainGlb(field(3, 3), { chunkGrid: grid }), /layout/);
});

test('Godot 2048 terrain retains the capped mesh and switches to compact indices with 64 chunks', () => {
    const terrain = field(2048, 2048);
    const single = parse(terrainGlb(terrain, { collision: false }));
    const chunks = parse(terrainGlb(terrain, { collision: false, chunkGrid: 8 }));
    assert.deepEqual(terrainMeshLayout(terrain, 8), { segmentsX: 1024, segmentsY: 1024, columns: 8, rows: 8 });
    assert.equal(single.json.accessors[single.json.meshes[0].primitives[0].indices].count, 2097152 * 3);
    compare(terrain, 8, single, chunks);
    assert.ok(chunks.binary.length < single.binary.length);
    const medium = parse(terrainGlb(terrain, { collision: false, chunkGrid: 4 }));
    compare(terrain, 4, single, medium);
    assert.ok(medium.json.meshes.every(m => medium.json.accessors[m.primitives[0].indices].componentType === 5125));
});

test('Godot 4096 terrain offers 256 chunks without changing the existing mesh cap or topology', () => {
    const terrain = field(4096, 4096);
    const single = parse(terrainGlb(terrain, { collision: false }));
    const coarse = parse(terrainGlb(terrain, { collision: false, chunkGrid: 8 }));
    const fine = parse(terrainGlb(terrain, { collision: true, chunkGrid: 16 }));
    assert.deepEqual(terrainMeshLayout(terrain, 16), { segmentsX: 1024, segmentsY: 1024, columns: 16, rows: 16 });
    assert.equal(fine.json.meshes.length, 256);
    assert.ok(fine.json.nodes.every(n => n.name.endsWith('-col')));
    assert.ok(fine.json.meshes.every(m => fine.json.accessors[m.primitives[0].indices].componentType === 5123));
    compare(terrain, 8, single, coarse);
    compare(terrain, 16, single, fine);
    assert.equal(fine.json.meshes.reduce((sum,m)=>sum+fine.json.accessors[m.primitives[0].indices].count/3,0),2097152);
});
