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

test('Per-chunk PBR bake samples original layer images and matches neighbouring core edges', async () => {
    const {godotChunkTextures}=await import('../src/editor/export/godot/chunk-textures.js');
    const {encodePNG,raster}=await import('./chunk-texture-fixture.mjs');
    const source=raster(8,8,(x,y)=>[x*32,y*32,(x+y)%2*200,255]);
    const normal=raster(8,8,(x,y)=>[110+x*4,120+y*3,245,255]);
    const terrain=field(12,10,{materialLayers:[{height:0,color:'#ffffff',texture:'test',normalMap:'normal',textureScale:7}]});
    const captured=[];
    let decodes=0;
    const bundle=await godotChunkTextures(terrain,{chunkGrid:2,textureResolution:256},{
        decode:async(_,key)=>{decodes++;return key==='texture'?{...source,pixels:source.rgba}:key==='normalMap'?{...normal,pixels:normal.rgba}:null;},
        encode:(w,h,rgba)=>{captured.push(rgba);return encodePNG(w,h,rgba);},yieldTile:async()=>{}
    });
    assert.equal(decodes,5);
    assert.equal(bundle.tiles.length,4);
    const g=8,n=256,s=272;
    const pixel=(data,x,y)=>Array.from(data.subarray((y*s+x)*4,(y*s+x)*4+4));
    for(let channel=0;channel<3;channel++){
        for(let i=0;i<n;i++){
            assert.deepEqual(pixel(captured[channel],g+n-1,g+i),pixel(captured[3+channel],g,g+i));
            assert.deepEqual(pixel(captured[channel],g+i,g+n-1),pixel(captured[6+channel],g+i,g));
        }
    }
    assert.ok(new Set(captured[0]).size>32,'material source is genuinely sampled at higher resolution');
    const shared=parse(terrainGlb(terrain,{chunkGrid:2}));
    const tiled=parse(terrainGlb(terrain,{chunkGrid:2,chunkTextures:bundle}));
    assert.equal(tiled.json.images.length,12);
    assert.equal(tiled.json.materials.length,4);
    for(let i=0;i<4;i++){
        const a=shared.json.meshes[i].primitives[0], b=tiled.json.meshes[i].primitives[0];
        assert.equal(b.material,i);
        for(const name of ['POSITION','NORMAL'])assert.deepEqual(shared.read(a.attributes[name]),tiled.read(b.attributes[name]));
        assert.deepEqual(shared.read(a.indices),tiled.read(b.indices));
        const uv=tiled.read(b.attributes.TEXCOORD_0);
        assert.ok(Math.abs(uv[0]-(g+.5)/s)<1e-6);
        assert.ok(Math.abs(uv[1]-(g+.5)/s)<1e-6);
        assert.ok(Math.abs(Math.max(...uv)-(g+n-.5)/s)<1e-6);
    }
});

test('Per-chunk texture budget is checked before work and explicit baked maps take precedence', async () => {
    const {godotChunkTextures,inspectChunkTextures}=await import('../src/editor/export/godot/chunk-textures.js');
    const {checkChunkTextureBudget,recommendedResolution,validateChunkTextureResolution}=await import('../src/editor/export/godot/chunk-texture-options.js');
    const {encodePNG,raster}=await import('./chunk-texture-fixture.mjs');
    const color=raster(2,2,()=>[21,43,65,255]);
    const terrain=field(17,17,{sourceColorImage:color,materialLayers:[{height:0,color:'#ff0000'}]});
    for(const [grid,expected] of [[1,2048],[2,2048],[4,1024],[8,512],[16,256]]) {
        for(const count of [1,2,3]) {
            assert.equal(recommendedResolution(grid,grid,count),expected);
            assert.ok(checkChunkTextureBudget(grid,grid,expected,count)<=64*1024*1024);
        }
    }
    assert.equal(recommendedResolution(16,16,0),0);
    assert.throws(()=>validateChunkTextureResolution('auto')); // No symbolic choice in GLB.
    assert.equal(await godotChunkTextures(field(17,17),{chunkGrid:16,textureResolution:'auto'}),null);
    const low=field(64,64,{lowPolyCells:4,sourceColorImage:color,terrainOutputPbr:{metallic:color,roughness:color,normal:color}});
    const profile=inspectChunkTextures(low,16);
    assert.equal(profile.channels,3);
    assert.equal(profile.layout.columns,4);
    assert.equal(profile.layout.rows,4);
    assert.equal(inspectChunkTextures(terrain,8).channels,2);
    assert.equal(recommendedResolution(6,6,1),1024);
    assert.equal(recommendedResolution(6,6,3),512);
    // Stop at the first encoded image so the fast suite does not bake 48 large PNGs.
    let encoded=0;
    await assert.rejects(godotChunkTextures(low,{chunkGrid:16,textureResolution:'auto'},{
        encode:(w,h)=>{assert.deepEqual([w,h],[1040,1040]);encoded++;throw Error('sampled first tile');}
    }),/sampled first tile/);
    assert.equal(encoded,1);
    let calls=0;
    for(const [chunkGrid,textureResolution,alternative] of [[16,512,256],[8,1024,512],[8,2048,512]]) {
        await assert.rejects(godotChunkTextures(terrain,{chunkGrid,textureResolution},{decode:async()=>{calls++;return null;}}),
            err=>err.message.includes('64 Mi pixels') && err.message.includes('Auto ('+alternative+' px)'));
    }
    assert.equal(calls,0);
    assert.ok(checkChunkTextureBudget(8,8,512,3)<64*1024*1024);
    let first;
    const bundle=await godotChunkTextures(terrain,{chunkGrid:1,textureResolution:256},{decode:async()=>null,encode:(w,h,rgba)=>{first??=rgba;return encodePNG(w,h,rgba);},yieldTile:async()=>{}});
    assert.deepEqual(Array.from(first.subarray(0,4)),[21,43,65,255]);
    assert.throws(()=>terrainGlb(terrain,{chunkGrid:2,chunkTextures:bundle}),/chunk/i);
});

test('Height and PBR Material Layers replace upstream masks before shared and chunk texture export',async()=>{
    const {executeOperation}=await import('../src/engine/nodes/registry.js');
    const {materialExportData}=await import('../src/editor/export/materials/material-export.js');
    const {godotChunkTextures}=await import('../src/editor/export/godot/chunk-textures.js');
    const {encodePNG}=await import('./chunk-texture-fixture.mjs');
    const base=field(17,9);
    const uniform=executeOperation('material-definition',{heightmap:base}).heightmap;
    const original=uniform.metadata.materialWeightMaps;
    const layers=[{name:'Low',height:0,color:'#ff0000'},{name:'High',height:1,color:'#0000ff'}];
    for(const type of ['height-material-layers','pbr-material-layers']){
        const params=type==='height-material-layers'?{}:{layers};
        const clean=executeOperation(type,{heightmap:base},params).heightmap;
        const {heightmap,material}=executeOperation(type,{heightmap:uniform},params);
        assert.equal(heightmap.metadata.materialWeightMaps,undefined);
        assert.equal(material.metadata.materialWeightMaps.length,clean.metadata.materialLayers.length);
        assert.deepEqual(materialExportData(heightmap).colors,materialExportData(clean).colors);
        assert.deepEqual(heightmap.data,base.data);
        // Texture pixels are independent of both source vertices and mesh cells.
        const chunks=await godotChunkTextures(heightmap,{chunkGrid:2,textureResolution:256},{
            encode:encodePNG,yieldTile:async()=>{}
        });
        assert.equal(chunks.tiles.length,4);
        const {json}=parse(terrainGlb(heightmap,{chunkGrid:2,chunkTextures:chunks}));
        assert.equal(json.images.length,8);
        assert.equal(json.materials.length,4);
    }
    assert.equal(uniform.metadata.materialWeightMaps,original);
    assert.ok(original[0].every(v=>v===255));
    const sameCount={...base,metadata:{materialLayers:layers,materialWeightMaps:[original[0],new Uint8Array(base.data.length)]}};
    const next=executeOperation('pbr-material-layers',{heightmap:sameCount},{layers}).heightmap;
    assert.equal(next.metadata.materialWeightMaps,undefined);
    assert.ok(materialExportData(next).colors[2]>0);
    // Invalid explicit masks are still rejected, never silently dropped by the exporter.
    assert.throws(()=>materialExportData({...base,metadata:{materialLayers:layers,materialWeightMaps:original}}),/one weight map/);
    assert.throws(()=>materialExportData({...base,metadata:{materialLayers:layers,materialWeightMaps:[original[0],new Uint8Array(2)]}}),/layer 2.*17 × 9/);
});
