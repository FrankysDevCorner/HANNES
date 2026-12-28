import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { generateHeightmap, lerp, fade } from '../src/engine/nodes/generators/noise/implementation.js';
import { listOperations, getOperation, executeOperation } from '../src/engine/nodes/registry.js';
import { evaluateGraph } from '../src/engine/core/graph.js';
import { digestFingerprint } from '../src/engine/core/graph-hash.js';
import { validateTypedResult } from '../src/engine/core/typed-results.js';
import { resampleScalarRaster } from '../src/engine/resolution/raster-resample.js';
const raster = (values) => ({width:2,height:2,data:Float32Array.from(values)});
const edge = (from,to,output='heightmap',input='heightmap') => ({from:{node:from,output},to:{node:to,input}});
const graph = () => ({nodes:[{id:'n',type:'noise',parameters:{resolution:8,seed:42}},{id:'r',type:'remap',parameters:{}},{id:'o',type:'output'}],connections:[edge('n','r'),edge('r','o')]});
test('noise is deterministic and seed-sensitive',()=>{const a=generateHeightmap({resolution:8,seed:42});assert.deepEqual(a,generateHeightmap({resolution:8,seed:42}));assert.notDeepEqual(a.data,generateHeightmap({resolution:8,seed:43}).data);});
for(const resolution of [2,8,32,256]) test(`noise dimensions and finite normalized samples: ${resolution}`,()=>{const a=generateHeightmap({resolution});assert.equal(a.width,resolution);assert.equal(a.height,resolution);assert.ok(a.data instanceof Float32Array);assert.equal(a.data.length,resolution**2);assert.ok(a.data.every(x=>Number.isFinite(x)&&x>=0&&x<=1));});
for(const parameters of [{resolution:1},{resolution:2.5},{seed:-1},{scale:NaN},{scale:Infinity},{roughness:NaN},{octaves:0}]) test(`noise rejects ${Object.entries(parameters).map(([k,v])=>`${k}=${v}`)}`,()=>assert.throws(()=>generateHeightmap(parameters),RangeError));
test('interpolation primitives',()=>{assert.equal(lerp(2,6,.25),3);assert.equal(fade(0),0);assert.equal(fade(.5),.5);assert.equal(fade(1),1);});
test('registry types and port IDs are unique',()=>{const defs=listOperations();assert.ok(defs.length>0);assert.equal(new Set(defs.map(d=>d.type)).size,defs.length);for(const d of defs)for(const ports of [d.inputs,d.outputs])assert.equal(new Set(ports.map(p=>p.id)).size,ports.length,d.type);});
test('registry returns independent port declarations',()=>{const d=getOperation('noise');d.outputs[0].id='changed';assert.equal(getOperation('noise').outputs[0].id,'heightmap');});
test('unknown operation is rejected',()=>assert.throws(()=>getOperation('not-a-node'),/unknown operation/));
test('graph evaluates in dependency order',()=>{const r=evaluateGraph(graph());assert.deepEqual(r.executionOrder,['n','r','o']);assert.ok(r.nodeOutputs.get('r').get('heightmap').data.every(Number.isFinite));});
test('graph rejects cycle',()=>{const g=graph();g.connections[0]=edge('r','r');assert.throws(()=>evaluateGraph(g),/cycle detected/);});
test('graph rejects missing input',()=>{const g=graph();g.connections.shift();assert.throws(()=>evaluateGraph(g),/missing required connection/);});
test('graph rejects unknown port',()=>{const g=graph();g.connections[0].from.output='bad';assert.throws(()=>evaluateGraph(g),/unknown port/);});
test('graph rejects duplicate input',()=>{const g=graph();g.connections.push(edge('n','r'));assert.throws(()=>evaluateGraph(g),/duplicate connection/);});
test('graph rejects incompatible port types',()=>{const g=graph();const d=listOperations().find(d=>!d.inputs.length&&d.outputs.some(p=>p.type!=='heightmap'));assert.ok(d);g.nodes[0].type=d.type;g.connections[0].from.output=d.outputs.find(p=>p.type!=='heightmap').id;assert.throws(()=>evaluateGraph(g),/port type mismatch/);});
test('cache reuse and upstream invalidation',()=>{const g=graph(),cache=new Map();const a=evaluateGraph(g,{cache,profile:true});const b=evaluateGraph(g,{cache,profile:true});assert.equal(a.profile.cacheHits,0);assert.equal(b.profile.cacheHits,3);assert.deepEqual(a.result,b.result);g.nodes[0].parameters.seed=43;const c=evaluateGraph(g,{cache,profile:true});assert.equal(c.profile.cacheHits,0);assert.notDeepEqual(a.nodeOutputs.get('n').get('heightmap').data,c.nodeOutputs.get('n').get('heightmap').data);});
for(const s of ['', 'abc','HANNES 🌍','x'.repeat(1000)])test(`SHA-256 reference: ${s.length} characters`,()=>assert.equal(digestFingerprint(s),createHash('sha256').update(s).digest('hex')));
test('typed raster rejects wrong length',()=>assert.throws(()=>validateTypedResult('heightmap',{width:2,height:2,data:new Float32Array(3)}),/invalid heightmap/));
test('typed raster accepts valid shape',()=>assert.doesNotThrow(()=>validateTypedResult('heightmap',raster([0,1,2,3]))));
test('bilinear resampling averages four samples',()=>assert.deepEqual([...resampleScalarRaster(raster([0,2,4,6]),1,1).data],[3]));
test('nearest resampling preserves source samples',()=>assert.deepEqual([...resampleScalarRaster(raster([0,1,2,3]),4,4,{method:'nearest'}).data],[0,0,1,1,0,0,1,1,2,2,3,3,2,2,3,3]));
test('resampling identity and source immutability',()=>{const a=raster([0,1,2,3]);const b=resampleScalarRaster(a,2,2);assert.deepEqual(a,b);assert.notEqual(a.data,b.data);});
test('resampling rejects invalid dimensions',()=>assert.throws(()=>resampleScalarRaster(raster([0,1,2,3]),0,2),/invalid raster dimensions/));
test('manual remap maps endpoints and midpoint',()=>{const a=executeOperation('remap',{heightmap:raster([0,.5,1,.25])},{mode:'manual',inputStart:0,inputEnd:1,outputStart:2,outputEnd:4,clamp:true});assert.deepEqual([...a.data],[2,3,4,2.5]);});

// T3: shared utility contracts.
import { escapeText } from '../src/shared/html-escape.js';
import { clampFinite01 } from '../src/engine/core/numeric.js';
test('HTML escape handles all five special characters', () => assert.equal(escapeText(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;'));
test('HTML escape preserves ordinary Unicode text', () => assert.equal(escapeText('HANNES – Gelände'), 'HANNES – Gelände'));
test('HTML escape preserves nullish and coercion behavior', () => { for (const v of [null, undefined]) assert.equal(escapeText(v), ''); assert.equal(escapeText(0), '0'); assert.equal(escapeText(false), 'false'); });
test('HTML escape encodes existing entities', () => assert.equal(escapeText('&amp;'), '&amp;amp;'));
test('finite clamp preserves bounded values and clamps extremes', () => { for (const [v, expected] of [[-1,0],[0,0],[.5,.5],[1,1],[2,1],[-0,0]]) assert.equal(clampFinite01(v),expected); });
test('finite clamp rejects nonfinite and nonnumber inputs', () => { for (const v of [NaN,Infinity,-Infinity,'0.5',null,undefined,true]) assert.equal(clampFinite01(v),0); });

// T4: global error observer, with an isolated event target and fake clock.
import { installErrorHandling } from '../src/shared/error-handling.js';
function errorHarness() {
  const target = new EventTarget(), logs = [];
  let notices = 0, time = 0;
  const uninstall = installErrorHandling({target, logger:{error:(...args)=>logs.push(args)}, report:()=>notices++, now:()=>time});
  const emit = (type, fields) => {const event = Object.assign(new Event(type,{cancelable:true}),fields); target.dispatchEvent(event); return event;};
  return {logs, emit, uninstall, advance:ms=>time+=ms, notices:()=>notices};
}
test('global observer records original exception without cancelling event',()=>{const h=errorHarness(), error=new Error('test'); const event=h.emit('error',{message:'test',error}); assert.equal(h.logs[0][1],error); assert.equal(h.notices(),1); assert.equal(event.defaultPrevented,false);});
test('global observer handles non-Error rejection reasons',()=>{const h=errorHarness();h.emit('unhandledrejection',{reason:'failure'});assert.equal(h.logs[0][1],'failure');assert.equal(h.notices(),1);});
test('global observer ignores resource load events',()=>{const h=errorHarness();h.emit('error',{});assert.equal(h.logs.length,0);assert.equal(h.notices(),0);});
test('global observer throttles notices but retains console diagnostics',()=>{const h=errorHarness();h.emit('error',{message:'a'});h.emit('unhandledrejection',{reason:'b'});h.advance(9999);h.emit('error',{message:'c'});assert.equal(h.notices(),1);h.advance(1);h.emit('error',{message:'d'});assert.equal(h.notices(),2);assert.equal(h.logs.length,4);});
test('global observer cleanup removes both listeners',()=>{const h=errorHarness();h.uninstall();h.emit('error',{message:'a'});h.emit('unhandledrejection',{reason:'b'});assert.equal(h.logs.length,0);});
test('global observer preserves source location without Error object',()=>{const h=errorHarness();h.emit('error',{message:'a',filename:'main.js',lineno:12,colno:3});assert.deepEqual(h.logs[0][1],{message:'a',filename:'main.js',line:12,column:3});});

// T5: category architecture contracts.
import { legacyExecutors } from '../src/engine/nodes/shared/category-adapters/executor-map.js';
const categoryNames = ['generators','modifiers','math-values','filters','masks','materials','compositing','output','other'];
const categoryModules = await Promise.all([...categoryNames, "game-design"].map(name => import(`../src/engine/nodes/${name}/index.js`)));
test('category definitions cover the registry exactly once', () => {
  const types = categoryModules.flatMap(m => m.definitions.map(d => d.type));
  assert.equal(types.length, new Set(types).size);
  assert.deepEqual(types.sort(), listOperations().map(d => d.type).sort());
});
test('each category has callable executors except the separately evaluated Script Node', () => {
  for (const m of categoryModules) {
    assert.deepEqual(Object.keys(m.executors).sort(), m.definitions.filter(d => d.type !== 'script-heightmap').map(d => d.type).sort());
    assert.ok(Object.values(m.executors).every(fn => typeof fn === 'function'));
  }
});
test('shared legacy executor map preserves adapter precedence and identity', async () => {
  const adapters = await Promise.all(categoryNames.map(name => import(`../src/engine/nodes/shared/category-adapters/${name}.js`)));
  const expected = Object.assign({}, ...adapters.map(m => m.executors));
  assert.deepEqual(legacyExecutors, expected);
  assert.ok(Object.isFrozen(legacyExecutors));
});
test('parameter IDs are unique within each operation', () => {
  for (const d of listOperations()) assert.equal(new Set(d.parameters.map(p => p.id)).size, d.parameters.length, d.type);
});

test('editor initialization module imports without a DOM', async () => {
  assert.equal(typeof document, 'undefined');
  const editor = await import('../src/editor/app/initialize-editor.js');
  assert.equal(typeof editor.initializeEditor, 'function');
});
test('graph anchors bind explicitly and reject incomplete mounts atomically', async () => {
  const state = await import('../src/editor/app/state.js');
  assert.equal(state.stage, undefined);
  assert.throws(() => state.initializeGraphAnchors({getElementById: () => null}), /Missing graph anchor/);
  const ids = ['graph-stage','graph-content','nodes-layer','wires','graph-minimap','frames-layer'];
  const elements = new Map(ids.map(id => [id, {id}]));
  state.initializeGraphAnchors({getElementById: id => elements.get(id)});
  assert.deepEqual([state.stage,state.content,state.nodesLayer,state.wires,state.minimap,state.framesLayer], [...elements.values()]);
  assert.throws(() => state.initializeGraphAnchors({getElementById: id => id === 'frames-layer' ? null : {id}}), /frames-layer/);
  assert.equal(state.stage, elements.get('graph-stage'));
});
test('editor event initialization registers each listener only once', async () => {
  const modules = await Promise.all([
    import('../src/editor/groups/visual-parameter-links.js'),
    import('../src/editor/graph/wires.js'),
    import('../src/editor/properties/parameters/parameter-row.js'),
    import('../src/editor/properties/terrain/material-channels.js')
  ]);
  const names = ['initializeParameterLinkEvents','initializeWireEvents','initializeParameterRowEvents','initializeMaterialChannelEvents'];
  const events = [];
  globalThis.document = {addEventListener: (type, handler) => events.push([type, handler])};
  try {
    modules.forEach((m,i) => {m[names[i]](); m[names[i]]();});
    assert.deepEqual(events.map(([type]) => type), ['hannes:node-selection-changed','keydown','hannes:node-selection-changed','hannes:graph-rendered','hannes:graph-rendered','hannes:evaluation-started']);
    assert.ok(events.every(([,handler]) => typeof handler === 'function'));
  } finally { delete globalThis.document; }
});

// Native blocking dialogs must not return to editor modules.
test('editor has no native blocking dialog calls', async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const root = new URL('../src/editor/', import.meta.url);
  for (const file of await readdir(root, { recursive: true })) {
    if (!file.endsWith('.js')) continue;
    const source = await readFile(new URL(file, root), 'utf8');
    assert.doesNotMatch(source.replace(/^\s*\/\/.*$/gm, ''), /\b(?:confirm|prompt|alert)\s*\(/, file);
  }
});

// Shared window chrome has a single owner; component styles must not override it.
test('material and asset close controls use shared window chrome', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
  const local = await read('styles/inspector/materials/dialogs/material-studio.css');
  const shared = await read('styles/shared/dialogs/dialog-actions.css');
  const html = await read('index.html');
  assert.doesNotMatch(local.replace(/\/\*[\s\S]*?\*\//g, ''), /\.(?:material-studio-close|asset-collection-close)\b/);
  assert.match(shared, /:is\([^)]*\.material-studio-close,\.asset-collection-close[^)]*\)\s*\{/);
  const component = html.indexOf('styles/inspector/materials/dialogs/material-studio.css');
  const chrome = html.indexOf('styles/shared/dialogs/dialog-actions.css');
  assert.ok(component >= 0 && chrome > component);
});

// Release metadata must agree across the runtime and static release surfaces.
test('release metadata matches editor and documentation', async () => {
  const { RELEASE } = await import('../src/shared/release-info.js');
  const { CURRENT_VERSION } = await import('../src/shared/update-check.js');
  const { readFile } = await import('node:fs/promises');
  const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
  const { version, channel, build } = RELEASE;
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(CURRENT_VERSION, version);
  const label = `v${version} · ${channel} · Build ${build}`;
  assert.ok((await read('index.html')).includes(`<title>HANNES ${label}</title>`));
  assert.ok((await read('index.html')).includes(`Version ${version} ${channel} · Build ${build}`));
  const graph = await read('src/editor/graph/panel/graph.html');
  assert.ok(graph.includes(label));
  assert.ok(graph.includes(`aria-label="HANNES version ${version}, ${channel}, Build ${build}"`));
  assert.ok((await read('README.md')).includes(`Version: **${version} ${channel}**`));
  assert.equal((await read('docs/CHANGELOG.md')).match(/^## \[([^\]]+)\]/m)?.[1], version);
  for (const path of ['docs/development/ARCHITECTURE.md', 'docs/NODE-EXPORT.md', 'docs/ACADEMY.html', 'docs/PRIVACY.html']) {
    assert.ok((await read(path)).includes(version), path);
  }
});

test('update comparison rejects current, older and prerelease tags', async () => {
  const { CURRENT_VERSION, isNewer } = await import('../src/shared/update-check.js');
  assert.equal(isNewer(`v${CURRENT_VERSION}`), false);
  assert.equal(isNewer('v1.3.9', '1.4.0'), false);
  assert.equal(isNewer('v1.4.1-rc.1', '1.4.0'), false);
  assert.equal(isNewer('v1.4.1', '1.4.0'), true);
  assert.equal(isNewer('v2.0.0', '1.4.0'), true);
});

// T12: functional node execution with small, deterministic fixtures.
for (const type of ['voronoi', 'crater-field', 'dunes', 'volcano', 'island-archipelago', 'radial-waves', 'ridged-mountains']) {
  test(`${type}: deterministic finite normalized raster`, () => {
    const parameters = {resolution: 16, seed: 42};
    const raw = executeOperation(type, {}, parameters);
    const result = raw.heightmap ?? raw;
    assert.equal(result.width, 16);
    assert.equal(result.height, 16);
    assert.equal(result.data.length, 256);
    assert.ok(result.data.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.deepEqual(raw, executeOperation(type, {}, parameters));
    for (const channel of Object.values(raw.heightmap ? raw : {heightmap:raw})) {
      assert.equal(channel.width,16);
      assert.equal(channel.height,16);
      assert.equal(channel.data.length,256);
      assert.ok(channel.data.every(Number.isFinite));
    }
    assert.ok(result.data.some(v => v !== result.data[0]));
  });
}
for (const [type, parameters, expected] of [
  ['transform', {invert:true}, [1,.75,.5,0]],
  ['mirror', {axis:'Horizontal'}, [.25,0,1,.5]],
  ['mirror', {axis:'Vertical'}, [.5,1,0,.25]],
]) {
  test(`${type}: exact samples ${JSON.stringify(parameters)}`, () => {
    const input = raster([0,.25,.5,1]);
    assert.deepEqual([...executeOperation(type,{heightmap:input},parameters).data], expected);
    assert.deepEqual([...input.data], [0,.25,.5,1]);
  });
}
test('combine: clamped addition', () => {
  const a = raster([0,.25,.5,1]);
  assert.deepEqual([...executeOperation('combine',{a,b:a},{operation:'add',clamp:true}).data],[0,.5,1,1]);
});
test('masked blend: zero, full and fractional mask weights', () => {
  const a = raster([0,0,0,0]), b = raster([1,1,1,1]), mask = raster([0,.25,.5,1]);
  assert.deepEqual([...executeOperation('masked-blend',{a,b,mask},{strength:1}).data],[0,.25,.5,1]);
});
for (const type of ['gaussian-blur','thermal-erosion']) {
  test(`${type}: preserves constant terrain and reduces sample range`, () => {
    const flat = raster([.5,.5,.5,.5]);
    const input = raster([0,.25,.5,1]);
    const parameters = {iterations:2};
    const constant = executeOperation(type,{heightmap:flat},parameters);
    assert.ok(constant.data.every(v => Math.abs(v-.5)<1e-6));
    const result = executeOperation(type,{heightmap:input},parameters);
    assert.equal(result.data.length,4);
    assert.ok(result.data.every(Number.isFinite));
    assert.ok(Math.max(...result.data)-Math.min(...result.data)<1);
    assert.deepEqual([...input.data],[0,.25,.5,1]);
  });
}
test('directional field and vector magnitude: unit horizontal vectors', () => {
  const vector = executeOperation('directional-field',{}, {resolution:8,angle:0,strength:1});
  assert.equal(vector.x.length,64);
  assert.equal(vector.y.length,64);
  assert.ok(vector.x.every(v=>v===1));
  assert.ok(vector.y.every(v=>v===0));
  const result = executeOperation('vector-magnitude',{vector},{component:'magnitude',scale:1,offset:0});
  assert.equal(result.data.length,64);
  assert.ok(result.data.every(v=>v===1));
});
test('hydraulic erosion: finite deterministic output channels', () => {
  const input = raster([0,.25,.5,1]);
  const run = () => executeOperation('hydraulic-erosion',{heightmap:input},{iterations:2});
  const result = run();
  for (const key of ['heightmap','erosion','deposition','sediment','flow','netErosion','netDeposition']) {
    assert.equal(result[key].width,2,key);
    assert.equal(result[key].height,2,key);
    for (const samples of key === "flow" ? [result[key].x,result[key].y] : [result[key].data]) {
      assert.equal(samples.length,4,key);
      assert.ok(samples.every(Number.isFinite),key);
    }
  }
  assert.deepEqual(result,run());
  assert.deepEqual([...input.data],[0,.25,.5,1]);
});

test('visual help pairs produce finite and visibly different heightmaps', async () => {
  const {visualPairs,exampleField} = await import('../src/editor/properties/parameters/engine-help.js');
  for (const [type,id,a,b] of visualPairs) {
    const x = exampleField(type,id,a), y = exampleField(type,id,b);
    assert.equal(x.data.length,4096);
    assert.ok(x.data.every(Number.isFinite) && y.data.every(Number.isFinite));
    assert.ok(x.data.some((v,i) => Math.abs(v-y.data[i]) > 1/255), type + '.' + id);
  }
});

import { normalizeSettings as projectOptions } from '../src/editor/project/project-settings.js';
import { serializeProject as makeProjectFile } from '../src/editor/project/project.js';
import { planSnapshot, encodeSnapshotProject, decodeSnapshotProject, makeSnapshot } from '../src/editor/project/snapshots.js';
const emptyFile = settings => makeProjectFile({nodes:[],connections:[]},new Map(),undefined,undefined,[],{},undefined,settings);
test('Snapshot defaults apply when protection and retention are omitted',()=>{
  const text = emptyFile();
  const entry = makeSnapshot(text,'Default');
  const data = decodeSnapshotProject(encodeSnapshotProject(text,[entry]));
  assert.equal(data.snapshots[0].name,'Default');
  assert.equal(projectOptions(data.settings ?? {}).snapshotPolicy,'ask');
});
test('resolution, retention and protection survive project round trip',()=>{
  const settings = projectOptions({terrainResolution:512,snapshotPolicy:'stop',snapshotLimit:3,snapshotWarning:75,snapshotImages:false});
  const text = emptyFile(settings);
  const entry = {...makeSnapshot(text,'Keep'),protected:true};
  const data = decodeSnapshotProject(encodeSnapshotProject(text,[entry]));
  assert.deepEqual(data.settings,settings);
  assert.equal(data.snapshots[0].protected,true);
  assert.throws(()=>encodeSnapshotProject(text,[{...entry,protected:'false'}]));
});
test('replacement skips protected entries, uses creation time and defaults to confirmation',()=>{
  const items = ['2026-03-01','2026-01-01','2026-02-01'].map((createdAt,i)=>({createdAt,protected:i===1}));
  const config = projectOptions({snapshotLimit:3});
  assert.deepEqual(planSnapshot(items,config),{victim:items[2],ask:true});
  assert.deepEqual(planSnapshot(items,{...config,snapshotPolicy:'replace'}),{victim:items[2],ask:false});
  assert.ok(planSnapshot(items,{...config,snapshotPolicy:'stop'}).blocked);
  assert.ok(planSnapshot(items.map(s=>({...s,protected:true})),config).blocked);
  assert.ok(planSnapshot(items,{...config,snapshotLimit:2,snapshotPolicy:'replace'}).blocked);
  assert.deepEqual(planSnapshot(items.slice(1),config),{});
});
test('invalid project options cannot enable replacement or bypass limits',()=>{
  for (const bad of [{terrainResolution:317},{snapshotPolicy:'delete'},{snapshotImages:1},{snapshotLimit:0},{snapshotLimit:21},{snapshotWarning:-1}])
    assert.throws(()=>projectOptions(bad));
});
test('failed size check leaves previous snapshots untouched',()=>{
  const text=emptyFile();
  const items=[makeSnapshot(text,'Keep')];
  const oversized=JSON.stringify({...JSON.parse(text),padding:'x'.repeat(32000000)});
  assert.throws(()=>encodeSnapshotProject(oversized,items),/32 MB/);
  assert.equal(items[0].name,'Keep');
});

import { authoringParameters as parametersForStorage } from '../src/editor/project/terrain-resolution.js';
import { exportPortableProject, importPortableProject, projectAssetIds } from '../src/editor/project/portable-project.js';

function storageScene(seed = 42, count = 12) {
  const nodes = Array.from({length: count}, (_, i) => ({
    id: 'n' + i, type: 'noise',
    parameters: {...parametersForStorage('noise'), seed: i ? i : seed},
  }));
  return makeProjectFile({nodes, connections: []},
    new Map(nodes.map((n, i) => [n.id, {x: 240 * i, y: 0}])));
}

test('format 3 shares unchanged nodes and preserves independent edits through cleanup', () => {
  const current = storageScene();
  const items = Array.from({length: 20}, (_, i) => makeSnapshot(storageScene(100+i), 'State ' + i));
  const compact = encodeSnapshotProject(current, items);
  const full = JSON.stringify({...JSON.parse(current), snapshots: items});
  assert.ok(compact.length < full.length / 2);
  const loaded = decodeSnapshotProject(compact);
  assert.deepEqual(loaded.snapshots, items);
  loaded.snapshots[0].project.graph.nodes[1].parameters.seed = 999;
  assert.equal(loaded.snapshots[1].project.graph.nodes[1].parameters.seed, 1);
  assert.equal(loaded.graph.nodes[1].parameters.seed, 1);
  const remaining = loaded.snapshots.slice(1).reverse();
  assert.deepEqual(decodeSnapshotProject(encodeSnapshotProject(current, remaining)).snapshots, remaining);
});

test('repeated images, previews and snapshot-only asset IDs survive compact storage', () => {
  const image = 'data:image/png;base64,' + 'AAAA'.repeat(1000);
  const state = JSON.parse(storageScene());
  const id = 'sha256:' + 'a'.repeat(64);
  state.graph.nodes[0].parameters.textureAssetId = id;
  state.assets['image-1'] = image;
  const items = ['First','Second'].map(name => makeSnapshot(JSON.stringify(state), name, '', image));
  const text = encodeSnapshotProject(emptyFile(), items);
  assert.equal(text.split(image).length - 1, 2);
  assert.deepEqual([...projectAssetIds(JSON.parse(text))], [id]);
  assert.deepEqual(decodeSnapshotProject(text).snapshots, items);
});

test('obsolete projects and invalid, chained or forward references are rejected', () => {
  const current = storageScene();
  const entries = ['A','B'].map(name => makeSnapshot(current, name));
  const doc = JSON.parse(encodeSnapshotProject(current, entries));
  assert.throws(() => decodeSnapshotProject(JSON.stringify({...doc, version: 2})), /version/);
  for (const bad of [-1, 0.1, 1, 2, 20]) {
    doc.snapshots[1].project.graph.nodes[0] = bad;
    assert.throws(() => decodeSnapshotProject(JSON.stringify(doc)), /reference/);
  }
});

test('portable project uses the same snapshot codec as JSON and recovery', async () => {
  const current = storageScene();
  const items = [{...makeSnapshot(storageScene(11), 'Protected'), protected: true}];
  const store = {addPortable: async records => assert.deepEqual(records, [])};
  const zip = await exportPortableProject(encodeSnapshotProject(current, items), store);
  const {loaded} = await importPortableProject(new Uint8Array(await zip.arrayBuffer()), store);
  assert.deepEqual(loaded.snapshots, items);
});

test('starter presets use real parameters and preserve seeds and resolution', async () => {
  const {examples} = await import('../src/editor/properties/starter-presets.js');
  assert.equal(Object.keys(examples).length, 10);
  for (const [type, presets] of Object.entries(examples)) {
    const def = getOperation(type);
    assert.equal(new Set(presets.map(row => row.name)).size, 2);
    for (const row of presets) {
      for (const [key, value] of Object.entries(row.values)) {
        const param = def.parameters.find(p => p.id === key);
        assert.ok(param && !['seed', 'resolution'].includes(key), type + '.' + key);
        assert.ok(value >= param.min && value <= param.max, type + '.' + key);
        if (param.type === 'integer') assert.ok(Number.isInteger(value));
      }
    }
  }
});

test('both learning paths can use the same focused Academy lesson', async () => {
  const {lessons, relatedLessons} = await import('../src/academy/academy-content.js');
  const order = lessons.map(l => l.id);
  assert.match(relatedLessons('noise')[0].title, /noise/i);
  assert.deepEqual(relatedLessons('group'), []);
  assert.deepEqual(lessons.map(l => l.id), order);
});

test('documentation links, images and Markdown section references resolve', async () => {
  const {readFile, readdir, stat} = await import('node:fs/promises');
  const root = new URL('../', import.meta.url);
  async function check(dir) {
    for (const entry of await readdir(dir, {withFileTypes:true})) {
      if (entry.isDirectory()) {
        if (dir !== root || ['docs','tests'].includes(entry.name))
          await check(new URL(entry.name + '/', dir));
        continue;
      }
      if (!entry.name.endsWith('.md')) continue;
      const file = new URL(entry.name, dir);
      const markdown = await readFile(file, 'utf8');
      for (const [, ref] of markdown.matchAll(/\]\(([^)]+)\)/g)) {
        const target = new URL(ref, file);
        if (target.protocol !== 'file:') continue;
        assert.ok((await stat(target)).isFile(), ref);
        if (!target.hash || !target.pathname.endsWith('.md')) continue;
        const sections = (await readFile(target, 'utf8')).split('\n')
          .filter(line => /^#+ /.test(line))
          .map(line => line.replace(/^#+ /, '').toLowerCase().replace(/[^a-z0-9 -]/g, '').replaceAll(' ', '-'));
        assert.ok(sections.includes(target.hash.slice(1)), ref);
      }
    }
  }
  await check(root);
});

test('portable ZIP restores a texture referenced only by repeated snapshots', async () => {
  const {prepareTexture} = await import('../src/editor/assets/asset-store.js');
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const decode = async () => ({width:1, height:1});
  const texture = await prepareTexture(new Blob([bytes], {type:'image/png'}), decode);
  const scene = JSON.parse(storageScene());
  scene.graph.nodes[0].parameters.textureAssetId = texture.id;
  const items = ['First','Second'].map(name => makeSnapshot(JSON.stringify(scene), name));
  const text = encodeSnapshotProject(emptyFile(), items);
  const get = async id => id === texture.id ? texture : undefined;
  const archive = await exportPortableProject(text, {get}, {decode});
  const data = new Uint8Array(await archive.arrayBuffer());
  let pending;
  const store = {get: async () => undefined, addPortable: async rows => { pending = rows; }};
  const result = await importPortableProject(data, store, {decode});
  assert.deepEqual(pending.map(r => r.id), [texture.id]);
  assert.deepEqual(result.loaded.snapshots, items);
  assert.equal((await importPortableProject(data, {...store, get}, {decode})).reused, 1);
  assert.deepEqual(pending, []);
});

test('offline Academy and current guides match the release and save workflow', async () => {
  const {readFile} = await import('node:fs/promises');
  const {RELEASE} = await import('../src/shared/release-info.js');
  const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
  const offline = await read('docs/ACADEMY.html');
  assert.ok(offline.includes(RELEASE.channel + ' · Build ' + RELEASE.build));
  for (const file of ['USER-GUIDE.md', 'QUICK-START.md']) {
    const guide = await read('docs/' + file);
    assert.ok(guide.includes(RELEASE.channel) && guide.includes(RELEASE.version));
  }
  const steps = JSON.parse(await read('src/academy/lessons.json')).flatMap(l => l.steps ?? []);
  const saves = steps.filter(s => s.includes('Project → Save Project'));
  assert.ok(saves.length >= 2 && saves.every(step => offline.includes(step)));
});

test('bad portable manifest fails before any Library write', async () => {
  const {zipFiles} = await import('../src/editor/export/shared/zip-export.js');
  const bytes = text => new TextEncoder().encode(text);
  const zip = zipFiles([{name:'project.json',data:bytes(emptyFile())},
    {name:'manifest.json',data:bytes('{')}]);
  let wrote = false;
  await assert.rejects(importPortableProject(new Uint8Array(await zip.arrayBuffer()),
    {addPortable: async () => { wrote = true; }}), /manifest/);
  assert.equal(wrote, false);
});

test('only a release candidate offers the final build of the same version', async () => {
  const {RELEASE} = await import('../src/shared/release-info.js');
  const {checkForUpdate} = await import('../src/shared/update-check.js');
  const simulate = (tag, flags = {}) => checkForUpdate({
    enabled: () => true,
    fetcher: async () => ({ok:true, json:async () => ({tag_name:tag, ...flags})}),
  });
  const stable = 'v' + RELEASE.version;
  const candidate = /^RC[1-9]\d*$/.test(RELEASE.channel);
  assert.equal((await simulate(stable))?.version, candidate ? stable : undefined);
  assert.equal(await simulate(stable, {prerelease:true}), null);
  assert.equal(await simulate(stable, {draft:true}), null);
  assert.equal(await simulate(stable + '-rc.2'), null);
  assert.equal(await simulate('v1.4.1'), null);
  assert.equal((await simulate('v2.0.0')).version, 'v2.0.0');
});

test('Game Design workshop links every control, example and offline lesson',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {lessons,relatedLessons,renderLesson,lessonTemplate}=await import('../src/academy/academy-content.js');
  const {DETAILS}=await import('../src/mascot/handbook/node-handbook-content.js');
  const lesson=lessons.find(l=>l.id==='game-design-roads-and-pads');
  for(const type of ['road-path','building-pad','sculpt-layer'])
    assert.equal(getOperation(type).category,'Game Design');
  for (const [type, category] of Object.entries({'crater-stamp':'Modifiers','normal-map-generator':'Materials','bump-map-generator':'Materials','roughness-map-generator':'Materials','color-region-extractor':'Masks'}))
    assert.equal(getOperation(type).category,category);
  const {accentForCategory}=await import('../src/editor/graph/node-categories.js');
  assert.notEqual(accentForCategory('Game Design'),accentForCategory('Modifiers'));
  assert.deepEqual(lesson.templates,['mountain-road','hillside-settlement','village-with-road-network']);
  const offline=await readFile(new URL('../docs/ACADEMY.html',import.meta.url),'utf8');
  assert.ok(offline.includes(renderLesson(lesson)));
  const river=lessons.find(l=>l.id==='river-and-slopes');
  assert.ok(offline.includes(renderLesson(river)));
  assert.deepEqual(river.templates,['river-bend','gentle-ground']);
  for(const type of ['river-path','slope-mask']){
    assert.ok(relatedLessons(type).includes(river));
    for(const spec of getOperation(type).parameters) assert.ok(DETAILS[type].parameterNotes[spec.id],spec.id);
  }
  for(const type of ['road-path','building-pad']){
    assert.equal(relatedLessons(type)[0],lesson);
    for(const spec of getOperation(type).parameters) assert.ok(DETAILS[type].parameterNotes[spec.id]);
  }
  const regions=lessons.find(l=>l.id==='game-design-regions-and-crossings');
  assert.ok(offline.includes(renderLesson(regions)));
  assert.ok(offline.includes('href="#game-design-regions-and-crossings"'));
  assert.deepEqual(regions.templates,['protected-area','river-crossing','meadow-settlement']);
  for(const type of ['exclusion-zone','bridge-anchors','settlement']){
    assert.equal(relatedLessons(type)[0],regions);
    for(const spec of getOperation(type).parameters) assert.ok(DETAILS[type].parameterNotes[spec.id],spec.id);
  }
  for(const id of [...lesson.templates,...river.templates,...regions.templates]){
    const t=lessonTemplate(id);
    assert.equal(t.category,'Game Design');
    assert.equal(t.defaultInsertionMode,'nodes');
    const png=await readFile(new URL('../assets/template-thumbnails/'+t.rootGroupId+'.png',import.meta.url));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[128,128]);
  }
});

test('Game Design recipes produce finite editable terrain at three resolutions',async()=>{
  const {starterTemplates,materializeTemplateResolution}=await import('../src/editor/library/starter-templates.js');
  const {templateTerminal}=await import('../src/editor/library/template-terminal.js');
  const {validateLibraryEntry}=await import('../src/editor/library/library.js');
  const entries=starterTemplates.filter(t=>t.category==='Game Design');
  assert.equal(entries.length,11);
  for(const entry of entries) for(const n of [256,512,1024]){
    const template=materializeTemplateResolution(entry,n);
    validateLibraryEntry(template);
    const root=template.groups.find(g=>g.id===template.rootGroupId);
    const terminal=templateTerminal(template,root,'out',b=>b.from);
    const graph={nodes:[...root.nodes,terminal.node],connections:[...root.connections,...terminal.connections]};
    const {result, nodeOutputs}=evaluateGraph(graph,{outputNodeId:'out'});
    assert.deepEqual([result.width,result.height],[n,n]);
    assert.ok(result.data.every(Number.isFinite));
    const layout=root.nodes.find(n=>n.type==='settlement-layout');
    if(layout){
      const terrain=root.connections.find(c=>c.to.node===layout.id&&c.to.input==='heightmap').from;
      const original=nodeOutputs.get(terrain.node).get(terrain.output).data;
      if(entry.rootGroupId.endsWith('coastal-village-layout')){
        assert.ok(result.data.every((v,i)=>Math.abs(v-original[i]*.5)<1e-6),entry.name);
      }else assert.deepEqual(result.data,original,entry.name);
      const fields=nodeOutputs.get(layout.id);
      for(const port of ['buildings','roads','plaza','settlement']){
        const field=fields.get(port);
        assert.equal(field.width,n);
        assert.ok(field.data.includes(1)&&field.data.includes(0),entry.name+' '+port);
      }
      assert.ok(result.metadata.materialWeightMaps?.length>=3,entry.name);
      const blocked=root.connections.find(c=>c.to.node===layout.id&&c.to.input==='exclusion')?.from;
      const area=root.connections.find(c=>c.to.node===layout.id&&c.to.input==='area')?.from;
      if(blocked) assert.ok(fields.get('settlement').data.every((v,i)=>!v||!nodeOutputs.get(blocked.node).get(blocked.output).data[i]));
      if(area) assert.ok(fields.get('settlement').data.every((v,i)=>!v||nodeOutputs.get(area.node).get(area.output).data[i]>=.5));
      assert.ok(graph.nodes.length<=10&&graph.nodes.every(n=>n.type!=='script-heightmap'&&n.type!=='group'));
    }
    for(const node of root.nodes.filter(n=>['road-path','building-pad','river-path','exclusion-zone','bridge-anchors','settlement'].includes(n.type))){
      const mask=nodeOutputs.get(node.id).get('mask').data;
      assert.ok(mask.includes(1) && mask.includes(0),entry.name);
      const outputs=nodeOutputs.get(node.id);
      if(node.type==='exclusion-zone'&&!layout){
        const source=root.nodes.find(n=>n.type==='noise');
        assert.ok(result.data.every((v,i)=>Math.abs(v-nodeOutputs.get(source.id).get('heightmap').data[i]*.5)<1e-6));
        assert.ok(mask.every((v,i)=>v+outputs.get('allowed').data[i]===1));
        assert.ok(result.metadata.sourceColorImage.data.length);
      }
      if(node.type==='bridge-anchors'){
        const pads=outputs.get('heightmap').metadata.bridgePads;
        assert.equal(pads.length,2);
        assert.equal(pads[0].height,pads[1].height);
        const mid=Math.floor(n/2)*n+Math.floor(n/2);
        const river=root.nodes.find(n=>n.type==='river-path');
        assert.equal(result.data[mid],nodeOutputs.get(river.id).get('heightmap').data[mid]);
      }
      if(node.type==='settlement'){
        assert.equal(outputs.get('heightmap').metadata.settlementPads.length,node.parameters.count);
      }
    }
  }
});

test('3D tools follow the focused input branch and ignore insertion order', async () => {
  const {terrainTools} = await import('../src/viewer/tool-context.js');
  const nodes = ['noise','sculpt-layer','field-painter','mask-painter','spline',
    'crater-stamp','road-path','building-pad','output','road-path'].map((type,id)=>({type,id}));
  const wire = (node,to,input='heightmap')=>({from:{node},to:{node:to,input}});
  const connections = [wire(0,1),wire(1,2),wire(2,3),wire(3,4),wire(4,5),wire(5,6),wire(6,7),wire(7,8)];
  for (const graph of [{nodes,connections},{nodes:[...nodes].reverse(),connections:[...connections].reverse()}]) {
    const ids = focus=>terrainTools(graph,focus,8).map(n=>n.id);
    assert.deepEqual(ids(8),[7,6,5,4,3,2,1]);
    assert.deepEqual(ids(3),[3,2,1]);
    assert.deepEqual(ids(0),[]);
    assert.deepEqual(ids(9),[]);
  }
});

test('3D tools deduplicate joined branches and respect bypass and output changes', async () => {
  const {terrainTools} = await import('../src/viewer/tool-context.js');
  const nodes=['sculpt-layer','road-path','road-path','combine','output','output'].map((type,id)=>({id,type}));
  const connections=[[0,1],[0,2],[2,3,'b'],[1,3,'a'],[3,4],[2,5]].map(([node,id,input='heightmap'])=>({from:{node},to:{node:id,input}}));
  const graph={nodes,connections};
  const ids=(focus,out)=>terrainTools(graph,focus,out).map(n=>n.id);
  assert.deepEqual(ids(4,4),[1,2,0]);
  assert.deepEqual(ids(1,4),[1,0]);
  assert.deepEqual(ids(1,5),[1]);
  assert.deepEqual(ids(5,5),[2,0]);
  nodes[1].bypassed=true;
  assert.deepEqual(ids(4,4),[2,0]);
  connections.splice(1,1);
  assert.deepEqual(ids(5,5),[2]);
});


test('Mask tools expose local editing without a Terrain Output', async () => {
  const {terrainTools} = await import('../src/viewer/tool-context.js');
  const nodes = ['noise','road-path','river-path','building-pad','spline','field-painter','mask-painter','sculpt-layer','crater-stamp','road-path'].map((type,id)=>({type,id}));
  const graph = {nodes,connections:[1,2,3,6,7,8].map(node=>({from:{node:0,output:'heightmap'},to:{node,input:'heightmap'}}))};
  for (const id of [1,2,3,4,5,6]) assert.deepEqual(terrainTools(graph,id,null).map(n=>n.id),[id]);
  for (const id of [0,7,8,9]) assert.deepEqual(terrainTools(graph,id,null),[]);
  nodes[1].bypassed=true;
  assert.deepEqual(terrainTools(graph,1,null),[]);
});

test('Terrain Wizard recipes evaluate as ordinary editable graphs with bounded previews', async()=>{
  const {WIZARD_PROFILES,WIZARD_SURFACES,wizardDefaults,wizardRecipe,evaluateWizard,wizardPreviewPixels,wizardNodeNames}=await import('../src/editor/project/wizard-model.js');
  const {validateLibraryEntry}=await import('../src/editor/library/library.js');
  for(const p of WIZARD_PROFILES){
    const settings=wizardDefaults(p.id,512);
    const draft=evaluateWizard(settings),recipe=wizardRecipe(settings);
    assert.deepEqual([draft.result.width,draft.result.height],[128,128],p.id);
    assert.equal(wizardPreviewPixels(draft.result).length,128*128*4);
    validateLibraryEntry(recipe.entry);
    assert.equal(recipe.graph.nodes[0].parameters.resolution,512);
    assert.equal(recipe.graph.nodes[0].parameters.seed,p.seed);
    assert.ok(recipe.graph.nodes.every(n=>n.type!=='group'&&getOperation(n.type)),p.id);
    assert.equal(recipe.graph.connections.length,recipe.graph.nodes.length-1);
    assert.deepEqual(wizardNodeNames(draft),wizardNodeNames(recipe));
    const {result}=evaluateGraph(recipe.graph,{outputNodeId:recipe.outputNodeId});
    assert.deepEqual([result.width,result.height],[512,512],p.id);
    assert.ok(result.data.every(Number.isFinite));
    if(p.id==='sites') assert.equal(result.metadata.settlementPads.length,8);
    if(p.surface!=='Terrain only') assert.ok(result.metadata.materialLayers.length);
  }
  for(const surface of WIZARD_SURFACES){
    const draft=evaluateWizard({...wizardDefaults('hills',128),surface});
    assert.equal(Boolean(draft.result.metadata.materialLayers),surface!=='Terrain only');
    assert.ok(wizardPreviewPixels(draft.result).some(v=>v>0&&v<255));
  }
});

test('Terrain Wizard customization affects real graph data and validates settings', async()=>{
  const {wizardDefaults,wizardRecipe,evaluateWizard}=await import('../src/editor/project/wizard-model.js');
  const s=wizardDefaults('hills',2048),base=evaluateWizard(s);
  assert.deepEqual(base.graph,evaluateWizard(s).graph);
  assert.deepEqual(base.result.data,evaluateWizard(s).result.data);
  for(const patch of [{seed:42},{featureSize:5},{relief:30}]){
    const variant=evaluateWizard({...s,...patch});
    assert.notDeepEqual(variant.result.data,base.result.data,JSON.stringify(patch));
  }
  for(const values of [{seed:-1},{seed:1.2},{featureSize:0},{relief:Infinity},{resolution:4096},{surface:'Unknown'},{profile:'unknown'}])
    assert.throws(()=>wizardRecipe({...s,...values}),/Invalid|Unknown/);
  const final=wizardRecipe(s);
  assert.equal(final.graph.nodes[0].parameters.resolution,2048);
  assert.equal(base.graph.nodes[0].parameters.resolution,128);
  assert.equal(final.graph.nodes.at(-1).parameters.outputResolution,'Input');
  assert.equal(final.settings.seed,s.seed);
});

test('Game Worlds are featured and contain self-contained editable terrain at each level', async()=>{
  const {starterTemplates,TEMPLATE_CATEGORIES,materializeTemplateResolution}=await import('../src/editor/library/starter-templates.js');
  const {templateTerminal}=await import('../src/editor/library/template-terminal.js');
  const {validateLibraryEntry}=await import('../src/editor/library/library.js');
  const entries=starterTemplates.filter(t=>t.category==='Game Worlds');
  assert.equal(TEMPLATE_CATEGORIES[0],'Game Worlds');
  assert.deepEqual(starterTemplates.slice(0,6),entries);
  assert.deepEqual(entries.map(t=>t.learningLevel),['Beginner','Beginner','Intermediate','Intermediate','Advanced','Advanced']);
  assert.equal(new Set(starterTemplates.map(t=>t.rootGroupId)).size,starterTemplates.length);
  for(const entry of entries){
    assert.equal(entry.defaultInsertionMode,'nodes');
    assert.ok(JSON.stringify(entry).length<970000,'Template must fit the current library import limit');
    for(const n of [256,512,1024]){
      const t=materializeTemplateResolution(entry,n);
      validateLibraryEntry(t);
      const root=t.groups.find(g=>g.id===t.rootGroupId);
      const terminal=templateTerminal(t,root,'out',b=>b.from);
      const graph={nodes:[...root.nodes,terminal.node],connections:[...root.connections,...terminal.connections]};
      const {result}=evaluateGraph(graph,{outputNodeId:'out'});
      assert.deepEqual([result.width,result.height],[n,n]);
      assert.ok(result.data.every(h=>Number.isFinite(h)&&h>=0&&h<=1),entry.name);
      const materials=result.metadata.materialLayers;
      assert.ok(materials?.length>=3);
      assert.ok(materials.some(l=>['texture','normalMap','roughnessMap'].every(k=>l[k]?.startsWith('data:image/webp;base64,'))));
      assert.ok(materials.every(l=>!l.pbrSetId),'No external Library assets');
      assert.ok(materials.filter(l=>l.texture).every(l=>l.textureScale>=14&&l.textureScale<=18),entry.name+' texture density');
    }
  }
});

test('all 93 supplied templates keep finite terrain relief between zero and one half',async()=>{
  const {starterTemplates,materializeTemplateResolution}=await import('../src/editor/library/starter-templates.js');
  const {templateTerminal}=await import('../src/editor/library/template-terminal.js');
  const {expandGroups}=await import('../src/engine/groups/groups.js');
  const {validateLibraryEntry}=await import('../src/editor/library/library.js');
  const {evaluateScriptGraph}=await import('../src/engine/script/script-graph-evaluation.js');
  assert.equal(starterTemplates.length,93);
  const resolution=Number(process.env.HANNES_TEMPLATE_RELIEF_RESOLUTION??256);
  assert.ok([256,512,1024,2048].includes(resolution),"Unsupported template audit resolution");
  // Exercise the real isolated QuickJS worker without depending on browser Worker APIs.
  const prior=globalThis.self;
  let response,compiled;
  globalThis.self={postMessage(value){response=value;}};
  try{
    await import('../src/engine/script/script-heightmap-worker.js');
    const runScript=async(field,source,parameters,options)=>{
      response=null;
      await self.onmessage({data:{source,parameters,compiled,field:{width:field.width,height:field.height,values:field.data},
        extraFields:Object.fromEntries(Object.entries(options.extraFields).map(([name,value])=>[name,{width:value.width,height:value.height,values:value.data}])),outputPorts:options.outputPorts}});
      assert.ok(response?.values instanceof Float32Array,response?.error);
      compiled=response.compiled??compiled;
      return {...field,data:response.values,metadata:{...field.metadata,operation:'script-heightmap'}};
    };
    for(const entry of starterTemplates){
      const template=materializeTemplateResolution(entry,resolution);
      validateLibraryEntry(template);
      const root=template.groups.find(g=>g.id===template.rootGroupId);
      const end=templateTerminal(template,root,'relief-check-output',b=>b.from);
      const graph=expandGroups({nodes:[...root.nodes,...end.stages,end.node],connections:[...root.connections,...end.connections]},
        template.groups.filter(g=>g.id!==root.id));
      const {result}=graph.nodes.some(n=>n.type==='script-heightmap')
        ? await evaluateScriptGraph(graph,{outputNodeId:end.node.id,runScript})
        : evaluateGraph(graph,{outputNodeId:end.node.id});
      assert.ok(result?.data?.length,entry.name+' returned no terrain');
      assert.ok(result.data.every(h=>Number.isFinite(h)&&h>=-1e-6&&h<=.500001),entry.name+' exceeded relief bounds');
      const finalRemaps=graph.nodes.filter(n=>n.title==='Template Height');
      assert.ok(finalRemaps.length<=1,entry.name+' has duplicate height stages');
      if(finalRemaps.length)assert.equal(finalRemaps[0].parameters.clamp,false,entry.name+' clips peaks');
      if(result.metadata?.materialWeightMaps)assert.equal(result.metadata.materialWeightMaps.length,result.metadata.materialLayers.length,entry.name+' stale material channels');
      assert.ok(!result.metadata?.materialWeightMaps||result.metadata.materialWeightMaps.every(m=>m.length===result.data.length),entry.name+' lost material weights');
    }
  }finally{
    if(prior===undefined)delete globalThis.self;
    else globalThis.self=prior;
  }
});

test('experimental evaluation scheduler cancels once and dispatches only latest', async () => {
  const { EvaluationScheduler } = await import('../src/editor/evaluation/evaluation-scheduler.js');
  const sent = [], received = [];
  const scheduler = new EvaluationScheduler(message => sent.push(message));
  const run = name => scheduler.request({name, cancelSuperseded:true}, results => received.push([name, results]));
  const first = run('first');
  run('middle');
  const last = run('last');
  assert.deepEqual(sent, [{name:'first',cancelSuperseded:true,id:first}, {cancel:first}]);
  assert.equal(scheduler.busy, true);
  assert.equal(scheduler.receive({id:first,cancelled:true,results:[]}), true);
  assert.equal(sent.at(-1).id,last);
  assert.deepEqual(received,[]);
  scheduler.receive({id:last,results:['latest']});
  assert.deepEqual(received,[['last',['latest']]]);
  assert.equal(scheduler.busy,false);
});

test('default evaluation scheduling finishes old work without cancellation', async () => {
  const { EvaluationScheduler } = await import('../src/editor/evaluation/evaluation-scheduler.js');
  const sent = [], received = [];
  const scheduler = new EvaluationScheduler(message => sent.push(message));
  const first = scheduler.request({name:'old'}, () => received.push('old'));
  const last = scheduler.request({name:'new',cancelSuperseded:false}, () => received.push('new'));
  assert.equal(sent.length,1);
  scheduler.receive({id:first,results:[]});
  assert.equal(sent.at(-1).id,last);
  scheduler.receive({id:last,results:[]});
  assert.deepEqual(received,['new']);
  const stopped = scheduler.request({name:'abandon',cancelSuperseded:true}, () => received.push('abandon'));
  scheduler.cancel();
  assert.deepEqual(sent.at(-1),{cancel:stopped});
  scheduler.receive({id:stopped,cancelled:true,results:[]});
  assert.deepEqual(received,['new']);
});

test('cooperative cancellation retains completed upstream cache and skips unfinished nodes', async () => {
  const { evaluateGraphCooperatively } = await import('../src/engine/core/graph.js');
  const { DiagnosticCache } = await import('../src/editor/evaluation/diagnostic-cache.js');
  const g = graph();
  g.nodes[0].parameters.resolution=256;
  const cache = new DiagnosticCache();
  const controller = new AbortController();
  let yields=0;
  await assert.rejects(evaluateGraphCooperatively(g,{cache,profile:true},{
    signal:controller.signal,sliceMs:0,yieldControl:async()=>{
      if (++yields===1) controller.abort();
    },
  }),{name:'AbortError'});
  assert.equal(cache.size,1,'only completed generator is cached');
  g.nodes[1].parameters.outputEnd=.5;
  const result=await evaluateGraphCooperatively(g,{cache,profile:true});
  assert.deepEqual(result.profile.timings.map(t=>[t.id,t.cached]),[['n',true],['r',false],['o',false]]);
  assert.deepEqual(result.result,evaluateGraph(g).result);
  assert.equal(cache.stats().entries,3);
  g.nodes[0].parameters.seed=43;
  const upstreamChanged=await evaluateGraphCooperatively(g,{cache,profile:true});
  assert.equal(upstreamChanged.profile.cacheHits,0);
  assert.deepEqual(upstreamChanged.result,evaluateGraph(g).result);
});

test('cooperative graph output is identical and cached when only a downstream parameter changes', async () => {
  const { evaluateGraphCooperatively } = await import('../src/engine/core/graph.js');
  const { DiagnosticCache } = await import('../src/editor/evaluation/diagnostic-cache.js');
  const g=graph(),cache=new DiagnosticCache();
  g.nodes[0].parameters.resolution=512;
  const first=await evaluateGraphCooperatively(g,{cache,profile:true});
  assert.deepEqual(first.result,evaluateGraph(g).result);
  g.nodes[1].parameters.outputEnd=.75;
  const next=await evaluateGraphCooperatively(g,{cache,profile:true});
  assert.deepEqual(next.profile.timings.map(t=>[t.id,t.cached]),[['n',true],['r',false],['o',false]]);
  assert.deepEqual(next.result,evaluateGraph(g).result);
  assert.notDeepEqual(next.result,first.result);
  const controller=new AbortController();
  controller.abort();
  const entries=cache.size;
  await assert.rejects(evaluateGraphCooperatively(g,{cache},{signal:controller.signal}),{name:'AbortError'});
  assert.equal(cache.size,entries);
});

test('evaluation worker acknowledges cancellation and keeps its warm cache', async t => {
  const { Worker } = await import('node:worker_threads');
  const entry = new URL('../src/editor/evaluation/evaluation-worker.js',import.meta.url).href;
  // Bridge only the browser Worker transport to a real isolated Node worker.
  const source = `
    const {parentPort,workerData}=require("node:worker_threads");
    globalThis.self={postMessage:message=>parentPort.postMessage(message)};
    import(workerData).then(()=>parentPort.on("message",data=>self.onmessage({data}))).catch(error=>{throw error;});
  `;
  const worker=new Worker(source,{eval:true,workerData:entry});
  t.after(()=>worker.terminate());
  const progress=[];
  function reply(id) {
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{cleanup();reject(Error('worker timed out'));},15000);
      function cleanup(){clearTimeout(timer);worker.off('message',onMessage);worker.off('error',onError);}
      function onMessage(message){if(message.id===id){if(message.progress) progress.push(message.progress); else {cleanup();resolve(message);}}}
      function onError(error){cleanup();reject(error);}
      worker.on('message',onMessage);worker.on('error',onError);
    });
  }
  const g=graph();g.nodes[0].parameters.resolution=256;
  const job=graph=>({key:'main',phase:'Main graph',graph,outputNodeId:'o'});
  let wait=reply(1);
  worker.postMessage({id:1,jobs:[job(g)],cancelSuperseded:true,reportProgress:true});
  const first=await wait;
  assert.ok(first.results[0].result);
  assert.equal(first.results[0].profile.cacheHits,0);
  assert.deepEqual(progress.map(p=>p.node?.id??null),[null,'n','r','o']);
  progress.length=0;
  wait=reply(2);
  worker.postMessage({id:2,jobs:[job(g),job(g)],cancelSuperseded:true});
  worker.postMessage({cancel:2});
  const cancelled=await wait;
  assert.equal(cancelled.cancelled,true);
  assert.deepEqual(cancelled.results,[]);
  g.nodes[1].parameters.outputEnd=.5;
  wait=reply(3);
  worker.postMessage({id:3,jobs:[job(g)],cancelSuperseded:true,reportProgress:true});
  const latest=await wait;
  assert.deepEqual(latest.results[0].profile.timings.map(t=>[t.id,t.cached]),[['n',true],['r',false],['o',false]]);
  assert.deepEqual(latest.results[0].result,evaluateGraph(g).result);
  assert.deepEqual(progress.map(p=>p.node?.id??null),[null,'r','o']);
});

test('experimental evaluation preference defaults off and is device-local', async () => {
  const original=globalThis.localStorage;
  const values=new Map();
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}});
    const { CANCEL_SUPERSEDED_KEY,cancelSupersededEvaluations,setCancelSupersededEvaluations }=await import('../src/editor/evaluation/evaluation-preferences.js');
    assert.equal(cancelSupersededEvaluations(),false);
    setCancelSupersededEvaluations(true);
    assert.equal(values.get(CANCEL_SUPERSEDED_KEY),'true');
    assert.equal(cancelSupersededEvaluations(),true);
    setCancelSupersededEvaluations(false);
    assert.equal(values.get(CANCEL_SUPERSEDED_KEY),'false');
    assert.equal(cancelSupersededEvaluations(),false);
  } finally {
    if(original===undefined) delete globalThis.localStorage;
    else Object.defineProperty(globalThis,'localStorage',{configurable:true,value:original});
  }
});

test('view refresh retains only the selected settled main and reports actual work', async () => {
  const {retainedMainRecord}=await import('../src/editor/evaluation/previews/view-cache.js');
  const {evaluationProgressMessage}=await import('../src/editor/evaluation/previews/preview-refresh.js');
  const result={width:256,height:256};
  const record={outputId:'o',result,entry:{result}};
  assert.equal(retainedMainRecord(record,'o',result),record);
  assert.equal(retainedMainRecord(record,'different',result),null);
  assert.equal(retainedMainRecord(record,'o',{...result}),null);
  assert.equal(retainedMainRecord(null,'o',result),null);
  const failed={outputId:'o',result:null,entry:{error:'Missing input'}};
  assert.equal(retainedMainRecord(failed,'o',null),failed);
  assert.equal(evaluationProgressMessage({phase:'Node preview'},0,1,{label:'Noise'}),'Calculating Node preview · Noise');
  assert.equal(evaluationProgressMessage({phase:'Main graph (worker)'},1,2,null),'Calculating Main graph (2/2)');
});

test('preview branch reuses upstream cache and reports only uncached work', async () => {
  const {nodePreviewGraph}=await import('../src/editor/graph/node-preview-graph.js');
  const {DiagnosticCache}=await import('../src/editor/evaluation/diagnostic-cache.js');
  const g=graph(),cache=new DiagnosticCache(),reported=[];
  g.nodes[0].parameters.resolution=256;
  const report=node=>reported.push(node.id);
  const main=evaluateGraph(g,{cache,profile:true,onProgress:report});
  assert.deepEqual(reported,['n','r','o']);
  reported.length=0;
  const preview=evaluateGraph(nodePreviewGraph(g,'n'),{outputNodeId:'__preview_output__',cache,profile:true,onProgress:report});
  assert.deepEqual(preview.profile.timings.map(t=>[t.id,t.cached]),[['n',true],['__preview_output__',false]]);
  assert.deepEqual(reported,['__preview_output__']);
  reported.length=0;
  assert.deepEqual(evaluateGraph(g,{cache,onProgress:report}).result,main.result);
  assert.deepEqual(reported,[]);
});

test('evaluation scheduler forwards current progress without completing a task', async () => {
  const {EvaluationScheduler}=await import('../src/editor/evaluation/evaluation-scheduler.js');
  const sent=[],updates=[],results=[];
  const scheduler=new EvaluationScheduler(message=>sent.push(message));
  const run=name=>scheduler.request({name},result=>results.push(result),progress=>updates.push([name,progress]));
  const first=run('first');
  scheduler.receive({id:first,progress:{jobIndex:0,node:{label:'Noise'}}});
  assert.equal(scheduler.busy,true);
  assert.deepEqual(results,[]);
  const latest=run('latest');
  scheduler.receive({id:first,progress:{jobIndex:0,node:{label:'Obsolete'}}});
  assert.equal(updates.length,1);
  scheduler.receive({id:first,results:['old']});
  assert.equal(sent.at(-1).id,latest);
  scheduler.receive({id:latest,progress:{jobIndex:0,node:{label:'Remap'}}});
  assert.equal(updates.length,2);
  assert.equal(scheduler.busy,true);
  scheduler.receive({id:latest,results:['new']});
  assert.deepEqual(results,[['new']]);
  assert.equal(scheduler.busy,false);
});

test('view cache isolates group occurrences and clears retained views on terrain edits', async () => {
  const {ViewCache,compactComparison}=await import('../src/editor/evaluation/previews/view-cache.js');
  const cache=new ViewCache(3),root={},group={};
  const a=cache.get(['group-instance-a'],group), b=cache.get(['group-instance-b'],group);
  assert.notEqual(a,b);
  a.previews.set('noise',{signature:'stable'});
  a.previews.set('world',{signature:null});
  const result={width:2,height:2,data:new Float32Array([0,.2,.6,1])};
  a.comparison={frames:{before:compactComparison({result})}};
  assert.equal(a.comparison.frames.before.pixels.length,256*256*4);
  assert.equal(a.comparison.frames.before.width,2);
  assert.equal(a.comparison.frames.before.result,undefined);
  assert.deepEqual(compactComparison({error:'missing'}),{error:'missing'});
  assert.equal(cache.get(['group-instance-a'],group),a);
  cache.get([],root);
  cache.get(['third'],group);
  assert.equal(cache.scopes.size,3);
  assert.notEqual(cache.get(['group-instance-b'],group),b,'least recently used entry evicted');
  const current=cache.get(['group-instance-a'],group);
  current.previews.set('noise',{signature:'stable'});
  current.previews.set('world',{signature:null});
  current.comparison={frames:{}};
  const fresh=cache.invalidate(['group-instance-a'],group);
  assert.equal(fresh,current);
  assert.equal(cache.scopes.size,1);
  assert.equal(fresh.comparison,null);
  assert.equal(fresh.previews.has('world'),false);
  assert.equal(fresh.previews.has('noise'),true);
  assert.notEqual(cache.get([],root),a);
});

test('view-only events coalesce during a pending main without invalidating the request', async () => {
  const {deferViewRefresh}=await import('../src/editor/evaluation/previews/view-cache.js');
  const pending={requestId:11,refresh:null};
  assert.equal(deferViewRefresh(pending,11,'navigation'),true);
  assert.equal(deferViewRefresh(pending,11,'preview'),true);
  assert.equal(pending.refresh,'preview');
  assert.equal(deferViewRefresh(pending,12,'comparison'),false);
  assert.equal(pending.refresh,'preview');
  assert.equal(deferViewRefresh(null,11,'navigation'),false);
});

test('unchanged views may retain context-sensitive preview canvases but actual edits may not', async () => {
  const {partitionPreviews}=await import('../src/editor/evaluation/previews/preview-retention.js');
  const jobs=[{key:'preview:world'}];
  const old={signature:null,mode:'Arrows',holder:{}};
  const retained=new Map([['world',old]]);
  const reused=partitionPreviews(jobs,retained,()=>null,(id,preview)=>preview.mode==='Arrows');
  assert.equal(reused.pending.length,0);
  assert.equal(reused.reused[0][1],old);
  const changed=partitionPreviews(jobs,retained,()=>null);
  assert.deepEqual(changed.pending,jobs);
  assert.equal(retained.size,0);
});

// Shared chrome must continue to consume the common palette instead of
// quietly reintroducing literal copies in component-specific stylesheets.
test('design tokens are the single source for shared colors and window layers', async () => {
  const {readdir, readFile} = await import('node:fs/promises');
  const path = await import('node:path');
  const {fileURLToPath} = await import('node:url');
  const root = fileURLToPath(new URL('../', import.meta.url));
  const relative = 'styles/foundation/design-tokens.css';
  const read = name => readFile(path.join(root, name), 'utf8');
  const tokens = await read(relative);
  const defs = new Map([...tokens.matchAll(/(--[\w-]+):\s*([^;]+);/g)]
    .map(([, name, value]) => [name, value.trim()]));
  assert.equal(defs.get('--hannes-dialog-bg'), '#192631');
  assert.equal(defs.get('--hannes-dialog-border'), '#526b7e');
  assert.equal(defs.get('--accent'), '#8dc7a3');
  assert.equal(defs.get('--hannes-focus-width'), '2px');
  assert.equal(defs.get('--hannes-focus-color'), 'var(--accent)');
  const editor = await read('index.html');
  assert.ok(editor.indexOf(relative) >= 0);
  assert.ok(editor.indexOf(relative) < editor.indexOf('styles/foundation/base.css'));
  const monitor = await read('tools/task-monitor/index.html');
  assert.ok(monitor.indexOf(relative) >= 0);
  assert.ok(monitor.indexOf(relative) < monitor.indexOf('./task-monitor.css'));
  async function checkDir(dir) {
    for (const entry of await readdir(path.join(root, dir), {withFileTypes:true})) {
      const file = path.posix.join(dir, entry.name);
      if (entry.isDirectory()) await checkDir(file);
      if (!entry.isFile() || !file.endsWith('.css') || file === relative) continue;
      const css = (await read(file)).replace(/\/\*[\s\S]*?\*\//g, '');
      assert.doesNotMatch(css, /#(?:192631|526b7e|8dc7a3)\b/i, file);
      assert.doesNotMatch(css, /\bz-index\s*:\s*\d{4,}\b/, file);
      for (const [, token] of css.matchAll(/var\((--hannes-z-[\w-]+)/g)) {
        assert.match(defs.get(token) ?? '', /^\d+$/, `${file}: ${token}`);
      }
    }
  }
  for (const dir of ['src','styles','tools/task-monitor']) await checkDir(dir);
  const ranks = ['--hannes-z-studio','--hannes-z-library','--hannes-z-handbook',
    '--hannes-z-context-menu','--hannes-z-context-submenu','--hannes-z-blocking-overlay',
    '--hannes-z-export-zoom','--hannes-z-notice','--hannes-z-mascot-excavation'];
  for (let i = 1; i < ranks.length; i++) {
    assert.ok(Number(defs.get(ranks[i])) > Number(defs.get(ranks[i - 1])), ranks[i]);
  }
});
