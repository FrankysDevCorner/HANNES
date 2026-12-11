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
const categoryModules = await Promise.all(categoryNames.map(name => import(`../src/engine/nodes/${name}/index.js`)));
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
    assert.deepEqual(events.map(([type]) => type), ['terraforge:node-selection-changed','keydown','terraforge:node-selection-changed','terraforge:graph-rendered','terraforge:graph-rendered','terraforge:evaluation-started']);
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
  assert.equal((await read('CHANGELOG.md')).match(/^## \[([^\]]+)\]/m)?.[1], version);
  for (const path of ['docs/ARCHITECTURE.md', 'docs/NODE-EXPORT.md', 'docs/ACADEMY.html', 'docs/PRIVACY.html']) {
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
