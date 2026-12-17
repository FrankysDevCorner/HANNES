import test from 'node:test';
import assert from 'node:assert/strict';
import { executeOperation, getOperation } from '../src/engine/nodes/registry.js';
import { evaluateGraph } from '../src/engine/core/graph.js';
import { nativeEligibility } from '../src/engine/resolution/native-capabilities.js';
import { scaleGraphForGrid } from '../src/engine/nodes/shared/algorithms/seamless/density-scaling.js';
import { serializeProject, parseProject } from '../src/editor/project/project.js';
import { starterTemplates, materializeTemplateResolution } from '../src/editor/library/starter-templates.js';
import { validateLibraryEntry } from '../src/editor/library/library.js';
import { templateTerminal } from '../src/editor/library/template-terminal.js';

const defaults=type=>Object.fromEntries(getOperation(type).parameters.map(p=>[p.id,p.default]));
const run=parameters=>executeOperation('hex-grid',{},parameters);
const at=(field,x,y)=>field.data[y*field.width+x];
const fields=['heightmap','border','cell'];
const node=(id,type,parameters={})=>({id,type,parameters:{...defaults(type),...parameters}});
const edge=(a,output,b,input='heightmap')=>({from:{node:a,output},to:{node:b,input}});
const output=node('out','terrain-output-simple');

test('Hex Grid exposes three normalized deterministic equal-resolution outputs',()=>{
  const def=getOperation('hex-grid');
  assert.equal(def.category,'Generators');
  assert.equal(def.inputs.length,0);
  assert.deepEqual(def.outputs.map(p=>p.id),fields);
  for(const resolution of [2,128,256,512])for(const orientation of ['Pointy top','Flat top']){
    const a=run({resolution,orientation}),b=run({resolution,orientation});
    for(const k of fields){
      assert.deepEqual([a[k].width,a[k].height],[resolution,resolution]);
      assert.ok(a[k].data instanceof Float32Array);
      assert.equal(a[k].data.length,resolution**2);
      assert.ok(a[k].data.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
      assert.deepEqual(a[k].data,b[k].data);
    }
    assert.ok(a.border.data.every((v,i)=>Math.abs(v+a.cell.data[i]-1)<1e-7));
  }
});

test('Hex Grid uses regular hexagons with constant heights inside each cell',()=>{
  const a=run({resolution:201,cells:5,borderWidth:8});
  const center=at(a.heightmap,100,100);
  assert.equal(center,at(a.heightmap,106,108));
  assert.equal(center,at(a.heightmap,94,92));
  assert.equal(at(a.border,100,100),0);
  assert.equal(at(a.cell,100,100),1);
  // One nominal cell width is .2; the midpoint between two centres is an edge.
  assert.equal(at(a.border,120,100),1);
  assert.equal(at(a.cell,120,100),0);
  assert.equal(at(a.border,140,100),0);
  assert.notEqual(center,at(a.heightmap,140,100));
  // Distance to the slanted edge: x=.05, y=.0866 from centre.
  assert.ok(at(a.border,110,117)>.8);
});

test('Hex Grid seed, orientation, border width and height variation are independent',()=>{
  const p={resolution:201,cells:5};
  const a=run(p),b=run({...p,seed:77}),flat=run({...p,orientation:'Flat top'});
  assert.notDeepEqual(a.heightmap.data,b.heightmap.data);
  assert.deepEqual(a.border.data,b.border.data);
  assert.deepEqual(a.cell.data,b.cell.data);
  assert.notDeepEqual(a.border.data,flat.border.data);
  assert.ok(at(flat.border,140,100)>.8); // vertical symmetry line crosses neighbouring flat-top cells
  const thin=run({...p,borderWidth:2}),wide=run({...p,borderWidth:15});
  assert.deepEqual(thin.heightmap.data,wide.heightmap.data);
  assert.ok(wide.border.data.reduce((x,y)=>x+y)>thin.border.data.reduce((x,y)=>x+y));
  const zero=run({...p,borderWidth:0,heightVariation:0});
  assert.ok(zero.heightmap.data.every(v=>v===.5));
  assert.ok(zero.border.data.every(v=>v===0));
  assert.ok(zero.cell.data.every(v=>v===1));
});

test('Hex Grid rejects invalid parameters instead of silently clamping',()=>{
  for(const p of [{resolution:1},{resolution:4097},{resolution:4.5},{seed:-1},{seed:2.5},{cells:0},{cells:129},{orientation:'Random'},{borderWidth:-1},{heightVariation:Infinity},{heightVariation:1.1},{borderWidth:null}])
    assert.throws(()=>run(p),/Invalid Hex Grid/);
});

test('Hex Grid shared sample positions keep the same elevations at different resolutions',()=>{
  for(const orientation of ['Pointy top','Flat top']){
    const low=run({resolution:65,orientation}),high=run({resolution:129,orientation});
    for(let y=0;y<65;y++)for(let x=0;x<65;x++)
      assert.equal(at(low.heightmap,x,y),at(high.heightmap,x*2,y*2));
  }
});

test('Hex Grid all ports connect to ordinary graph consumers and survive project save and load',()=>{
  const hex=node('hex','hex-grid',{resolution:128,orientation:'Flat top',seed:123});
  for(const port of fields){
    const graph={nodes:[hex,output],connections:[edge('hex',port,'out')]};
    const saved=serializeProject(graph,new Map([['hex',{x:0,y:0}],['out',{x:300,y:0}]]));
    const loaded=parseProject(saved);
    const {result}=evaluateGraph(loaded.graph);
    assert.deepEqual(result.data,run(hex.parameters)[port].data);
  }
});

test('Hex Grid Native Resample regenerates masks without changing sibling resolution',()=>{
  const hex=node('hex','hex-grid',{resolution:64});
  const graph={nodes:[hex,node('res','resolution-resample',{resolution:128,mode:'native'}),output],
    connections:[edge('hex','border','res'),edge('res','heightmap','out')]};
  assert.equal(nativeEligibility(graph,'res').allowed,true);
  const a=evaluateGraph(graph).result;
  assert.deepEqual(a.data,run({resolution:128}).border.data);
  assert.equal(hex.parameters.resolution,64);
});

test('Hex Grid continuous terrain scales density and guards the density limit',()=>{
  const graph={nodes:[node('hex','hex-grid',{resolution:129,cells:10})],connections:[]};
  const scaled=scaleGraphForGrid(graph,2);
  assert.equal(scaled.nodes[0].parameters.resolution,257);
  assert.equal(scaled.nodes[0].parameters.cells,20);
  assert.equal(graph.nodes[0].parameters.cells,10);
  assert.throws(()=>scaleGraphForGrid({nodes:[node('hex','hex-grid',{resolution:129,cells:80})],connections:[]},2),/limit 128/);
});

test('Both Hex Grid showcase recipes evaluate at three authoring resolutions',()=>{
  const entries=starterTemplates.filter(t=>['hannes-starter-hex-kingdoms','hannes-starter-hex-highlands'].includes(t.rootGroupId));
  assert.equal(entries.length,2);
  for(const entry of entries)for(const resolution of [128,256,512]){
    assert.equal(entry.showcase,true);
    const template=materializeTemplateResolution(entry,resolution);
    validateLibraryEntry(template);
    const root=template.groups.find(g=>g.id===template.rootGroupId);
    const terminal=templateTerminal(template,root,'out',b=>b.from);
    const graph={nodes:[...root.nodes,terminal.node],connections:[...root.connections,...terminal.connections]};
    const {result}=evaluateGraph(graph);
    assert.deepEqual([result.width,result.height],[resolution,resolution]);
    assert.ok(result.data.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(result.metadata.materialLayers.length>=2);
    if(entry.rootGroupId.endsWith('kingdoms'))assert.ok(result.data.every(v=>v===.5));
    else assert.ok(result.data.some(v=>v===0)&&result.data.some(v=>v>.3));
  }
});

test('Hexagonal Cells script preserves the original QuickJS raster without changing the timeout policy',async()=>{
  const {scriptExamples}=await import('../src/editor/properties/script/script-examples.js');
  const {scriptTimeoutMs}=await import('../src/engine/script/script-heightmap-client.js');
  const example=scriptExamples.find(e=>e.title==='Hexagonal Cells');
  assert.equal(example.id,'example-14');
  assert.deepEqual([256,512,1024,2048].map(n=>scriptTimeoutMs(n*n)),[2000,2000,2000,8000]);
  const legacy=`const u=x*10,v=y*10/Math.sqrt(3);
const a=Math.hypot(u-Math.round(u),(v-Math.round(v))*Math.sqrt(3));
const b=Math.hypot(u-0.5-Math.round(u-0.5),(v-0.5-Math.round(v-0.5))*Math.sqrt(3));
return 0.2+0.6*Math.min(a,b);`;
  // Execute the actual isolated QuickJS worker entrypoint under Node. No guest
  // code runs in the host, and no browser-only timeout guarantee is asserted.
  const prior=globalThis.self;
  let response;
  globalThis.self={postMessage(value){response=value;}};
  try {
    await import('../src/engine/script/script-heightmap-worker.js');
    const n=257,field={width:n,height:n,values:new Float32Array(n*n)};
    await self.onmessage({data:{source:legacy,field}});
    assert.ok(response.values instanceof Float32Array,response.error);
    const expected=response.values;
    const compiled=response.compiled;
    await self.onmessage({data:{source:example.source,field,compiled}});
    assert.ok(response.values instanceof Float32Array,response.error);
    assert.deepEqual(response.values,expected);
  }finally{
    if(prior===undefined)delete globalThis.self;
    else globalThis.self=prior;
  }
});
