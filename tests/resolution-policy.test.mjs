import test from 'node:test';
import assert from 'node:assert/strict';
import { executeOperation, getOperation, listOperations } from '../src/engine/nodes/registry.js';
import { evaluateGraph } from '../src/engine/core/graph.js';
import { evaluateScriptGraph } from '../src/engine/script/script-graph-evaluation.js';
import { alignNodeInputs, hasResolutionPolicy, resizeRaster, hybridGenerators } from '../src/engine/resolution/node-resolution-policy.js';
import { bakePbrPair } from '../src/engine/materials/pbr-bake.js';

const raster = (width,height=width,value=.5, metadata) => ({width,height,data:new Float32Array(width*height).fill(value),...(metadata?{metadata}:{})});
const dims = f => [f.width,f.height];
const material = (n,v=255) => ({kind:'material',width:n,height:n,metadata:{materialLayers:[{name:'Layer',height:0,color:'#888888'}],materialWeightMaps:[new Uint8Array(n*n).fill(v)]}});
const node = (id,type,parameters={}) => ({id,type,parameters});
const edge = (from,to,input='heightmap',output='heightmap') => ({from:{node:from,output},to:{node:to,input}});

test('every multi-input node has an explicit resolution policy',()=>{
  for (const d of listOperations().filter(d=>d.inputs.length>1)) assert.ok(hasResolutionPolicy(d.type),d.type);
  for (const d of listOperations().filter(d=>d.parameters.some(p=>p.id==='resolution')))
    assert.ok(d.native.generator || ['spherical-map','resolution-resample'].includes(d.type),d.type);
});

test('equal terrain inputs use the largest grid with stable ties and keep source branches unchanged',()=>{
  const a=raster(8,8,.2), b=raster(16,16,.8), small=raster(4,4,.5);
  for (const type of ['combine','masked-blend','combine-masks','field-interference','height-select','slope-blend']) {
    const aligned=alignNodeInputs(type,{a,b,mask:small});
    assert.deepEqual(dims(aligned.a),[16,16],type);
    assert.deepEqual(dims(aligned.mask),[16,16],type);
    assert.equal(aligned.b,b);
    const result=executeOperation(type,{a,b,mask:small});
    assert.deepEqual(dims(result),[16,16],type);
  }
  assert.equal(alignNodeInputs('combine',{a:raster(4,8),b:raster(8,4)}).b.width,4);
  assert.deepEqual(dims(a),[8,8]);
  assert.deepEqual(dims(small),[4,4]);
});

test('auxiliary masks and vectors adapt to the primary terrain only',()=>{
  const terrain=raster(16), mask=raster(32), vector={width:4,height:4,x:new Float32Array(16).fill(.25),y:new Float32Array(16)};
  for(const [type,inputs] of [
    ['inverse-erosion',{heightmap:terrain,rivers:mask}],['vector-warp',{heightmap:terrain,vector}],
    ['procedural-material-distribution',{heightmap:terrain,slope:mask,river:mask,noise:mask}],
    ['biome-designer',{heightmap:terrain,mask1:mask}],['domain-warp',{a:terrain,b:mask}],
    ['advanced-biome-designer',{heightmap:terrain,material1:material(4),mask1:mask}],
    ['biome-material-blend',{base:terrain,materials:raster(8),mask}],
    ['material-apply',{heightmap:terrain,material:material(4)}]
  ]) {
    const aligned=alignNodeInputs(type,inputs);
    for(const f of Object.values(aligned)) assert.deepEqual(dims(f),[16,16],type);
  }
  assert.deepEqual(dims(executeOperation('vector-warp',{heightmap:terrain,vector})),[16,16]);
  assert.deepEqual(dims(executeOperation('material-apply',{heightmap:terrain,material:material(4)})),[16,16]);
  assert.deepEqual(dims(mask),[32,32]);
});

test('material distribution weights resize with their grid, not image textures',()=>{
  const source=material(4,128), image={width:16,height:16,data:new Uint8Array(16*16*4)};
  source.metadata.sourceColorImage=image;
  const aligned=resizeRaster(source,8,8);
  assert.ok(aligned.metadata.materialWeightMaps[0] instanceof Uint8Array);
  assert.equal(aligned.metadata.materialWeightMaps[0].length,64);
  assert.ok(aligned.metadata.materialWeightMaps[0].every(v=>v===128));
  assert.equal(aligned.metadata.sourceColorImage,image);
  assert.equal(source.metadata.materialWeightMaps[0].length,16);
  const merged=executeOperation('material-merge',{a:source,b:material(8),mask:raster(2)});
  assert.deepEqual(dims(merged),[8,8]);
  const masked=executeOperation('material-mask',{material:source,mask:raster(8)});
  assert.deepEqual(dims(masked),[4,4]);
});

test('PBR map sizes stay independent when blending with a coarse mask',()=>{
  const image=n=>({width:n,height:n,rgba:new Uint8Array(n*n*4).fill(128)});
  const a={kind:'pbr-material',sourceColorImage:{width:16,height:16,data:image(16).rgba},maps:{normal:image(8)}};
  const b={kind:'pbr-material',sourceColorImage:{width:32,height:32,data:image(32).rgba},maps:{normal:image(4)}};
  const result=bakePbrPair(a,b,raster(2));
  assert.deepEqual(dims(result.sourceColorImage),[32,32]);
  assert.deepEqual(dims(result.maps.normal),[8,8]);
  assert.equal(result.sourceColorImage.data.length,32*32*4);
});

test('hybrid nodes inherit connected resolution unless Custom is selected',()=>{
  const field=raster(16);
  for(const type of hybridGenerators) {
    const inputs={heightmap:field};
    assert.equal(alignNodeInputs(type,inputs,{resolution:32}).heightmap,field,type);
    assert.deepEqual(dims(alignNodeInputs(type,inputs,{resolutionMode:'Custom',resolution:32}).heightmap),[32,32],type);
  }
  for(const type of ['ridged-mountains','fault-lines','spline','field-painter','math-expression']) {
    const result=executeOperation(type,{heightmap:field},{resolution:32});
    const custom=executeOperation(type,{heightmap:field},{resolutionMode:'Custom',resolution:32});
    for(const [value,n] of [[result,16],[custom,32]]) {
      const outputs=getOperation(type).outputs;
      for(const port of outputs) assert.deepEqual(dims(outputs.length>1?value[port.id]:value),[n,n],type);
    }
  }
});

test('game masks and Mask Painter can use an independent grid without altering terrain',()=>{
  const terrain=raster(256);
  for(const type of ['building-pad','road-path','river-path']) {
    const parameters = type==='building-pad' ? {placed:true,target:'Manual',height:.25} : {points:[{x:.2,y:.5},{x:.8,y:.5}],width:10};
    const legacy=executeOperation(type,{heightmap:terrain},parameters);
    const custom=executeOperation(type,{heightmap:terrain},{...parameters,maskResolution:'128'});
    assert.deepEqual(custom.heightmap,legacy.heightmap,type);
    assert.deepEqual(dims(custom.mask),[128,128],type);
    assert.deepEqual(dims(legacy.mask),[256,256],type);
    assert.ok(custom.mask.data.some(v=>v>.5),type);
    assert.ok(custom.mask.data.some(v=>v===0),type);
  }
  const painted=executeOperation('mask-painter',{heightmap:terrain},{maskResolution:'128'});
  assert.deepEqual(dims(painted),[128,128]);
  assert.deepEqual(dims(terrain),[256,256]);
});

test('output target affects final terrain only, preserves aspect and independent PBR images',()=>{
  const terrain=raster(16,8,.5,{materialWeightMaps:[new Uint8Array(16*8).fill(255)],seamlessTerrain:{gridSize:2}});
  const map={width:32,height:32,rgba:new Uint8Array(32*32*4)};
  for(const type of ['output','terrain-output-simple','terrain-output-material']) {
    assert.equal(executeOperation(type,{heightmap:terrain}),terrain);
    const result=executeOperation(type,{heightmap:terrain},{outputResolution:'128'});
    assert.deepEqual(dims(result),[128,64]);
    assert.equal(result.metadata.materialWeightMaps[0].length,128*64);
    assert.equal(result.metadata.seamlessTerrain,undefined);
  }
  const result=executeOperation('output',{heightmap:terrain,normal:raster(32,32,.5,{normalMap:map})},{outputResolution:'128'});
  assert.equal(result.metadata.terrainOutputPbr.normal,map);
  const color={width:256,height:256,data:new Uint8Array(256*256*4)};
  const textured=raster(32,32,.5,{sourceColorImage:color,materialWeightMaps:[new Uint8Array(32*32).fill(255)]});
  const albedo=executeOperation('output',{heightmap:terrain,albedo:textured},{outputResolution:'128'});
  assert.equal(albedo.metadata.sourceColorImage,color);
  assert.equal(albedo.metadata.materialWeightMaps[0].length,128*64);
  assert.ok(terrain.metadata.seamlessTerrain);
});

test('graph evaluation caches aligned branches without contaminating other outputs',()=>{
  const g={nodes:[node('a','noise',{resolution:16}),node('b','noise',{resolution:32}),node('m','radial-mask',{resolution:8}),node('blend','masked-blend'),node('o','output',{outputResolution:'128'}),node('other','output')],connections:[edge('a','blend','a'),edge('b','blend','b'),edge('m','blend','mask'),edge('blend','o'),edge('m','other')]};
  const cache=new Map();
  const first=evaluateGraph(g,{outputNodeId:'o',cache});
  assert.deepEqual(dims(first.result),[128,128]);
  assert.deepEqual(dims(evaluateGraph(g,{outputNodeId:'other',cache}).result),[8,8]);
  const second=evaluateGraph(g,{outputNodeId:'o',cache});
  assert.deepEqual(second.result,first.result);
  g.nodes.find(n=>n.id==='b').parameters.resolution=64;
  assert.deepEqual(dims(evaluateGraph(g,{outputNodeId:'blend',outputPort:'heightmap',cache}).result),[64,64]);
});

test('script inputs align before execution while an explicit custom grid is honored',async()=>{
  const g={nodes:[node('a','noise',{resolution:16}),node('b','noise',{resolution:32}),node('s','script-heightmap',{scriptInputMode:'custom',scriptResolution:64,scriptInputs:[{id:'script-in-one',name:'one',optional:true},{id:'script-in-two',name:'two',optional:true}]}),node('o','output')],connections:[edge('a','s','script-in-one'),edge('b','s','script-in-two'),edge('s','o')]};
  const runScript=async (input,source,params,{extraFields})=>{
    for(const f of Object.values(extraFields)) assert.deepEqual(dims(f),dims(input));
    return input;
  };
  const evaluated=await evaluateScriptGraph(g,{runScript,profile:true});
  assert.deepEqual(dims(evaluated.result),[32,32]);
  const scriptRow=evaluated.profile.timings.find(row=>row.id==='s');
  assert.deepEqual(scriptRow.inputResolution['script-in-one'],{width:16,height:16});
  assert.deepEqual(scriptRow.outputResolution.heightmap,{width:32,height:32});
  g.nodes[2].parameters.resolutionMode='Custom';
  assert.deepEqual(dims((await evaluateScriptGraph(g,{runScript})).result),[64,64]);
});

test('grid resampling preserves vertex endpoints and legacy pixel interpolation remains available',()=>{
  const source={width:2,height:2,data:Float32Array.of(0,1,1,0)};
  const result=resizeRaster(source,4,4);
  assert.equal(result.data[0],0);
  assert.equal(result.data[3],1);
  assert.ok(Math.abs(result.data[1]-1/3)<1e-6);
  assert.equal(executeOperation('resolution-resample',{heightmap:source},{resolution:4}).data[1],.25);
});

test('format 3 projects without the new settings open and explicit choices survive saving',async()=>{
  const {parseProject,serializeProject} = await import('../src/editor/project/project.js');
  // Legacy format-3 projects omitted these new settings. Exercise every
  // affected node with its original parameter set, independently of wiring.
  const legacyNodes=listOperations().filter(d=>d.parameters.some(p=>['resolutionMode','maskResolution','outputResolution'].includes(p.id))).map((d,i)=>
    node('legacy'+i,d.type,Object.fromEntries(d.parameters.filter(p=>!['resolutionMode','maskResolution','outputResolution'].includes(p.id)).map(p=>[p.id,p.default]))));
  const legacyPositions=new Map(legacyNodes.map((n,i)=>[n.id,{x:i*20,y:10}]));
  const legacy=parseProject(serializeProject({nodes:legacyNodes,connections:[]},legacyPositions));
  assert.equal(legacy.graph.nodes.length,legacyNodes.length);
  const graph={nodes:[node('n','noise',Object.fromEntries(getOperation('noise').parameters.map(p=>[p.id,p.default]))),node('o','output',{outputResolution:'128'})],connections:[edge('n','o')]};
  const text=serializeProject(graph,new Map([['n',{x:0,y:0}],['o',{x:300,y:0}]]));
  assert.equal(parseProject(text).graph.nodes[1].parameters.outputResolution,'128');
  delete graph.nodes[1].parameters.outputResolution;
  assert.ok(parseProject(serializeProject(graph,new Map([['n',{x:0,y:0}],['o',{x:300,y:0}]]))));
});

test('measured profiles preserve port dimensions, bypass masks and final output size',()=>{
  const graph={
    nodes:[node('n','noise',{resolution:256}),node('r','road-path',{points:[{x:.2,y:.5},{x:.8,y:.5}],maskResolution:'128'}),node('o','output',{outputResolution:'512'})],
    connections:[edge('n','r'),edge('r','o')],
  };
  for(const bypassed of [false,true]) {
    graph.nodes[1].bypassed=bypassed;
    const result=evaluateGraph(graph,{profile:true});
    const rows=new Map(result.profile.timings.map(row=>[row.id,row]));
    assert.deepEqual(rows.get('r').inputResolution.heightmap,{width:256,height:256});
    assert.deepEqual(rows.get('r').outputResolution.heightmap,{width:256,height:256});
    assert.deepEqual(rows.get('r').outputResolution.mask,{width:128,height:128});
    assert.deepEqual(rows.get('o').inputResolution.heightmap,{width:256,height:256});
    assert.deepEqual(rows.get('o').terminalResolution,{width:512,height:512});
  }
});

test('readout profiles distinguish material maps and omit unevaluated raster sizes',async()=>{
  const {resolutionDescriptor}=await import('../src/engine/resolution/resolution-descriptor.js');
  const {formatReadout}=await import('../src/editor/graph/resolution-readout-model.js');
  const mixed=resolutionDescriptor({kind:'pbr-material',sourceColorImage:{width:2048,height:2048},maps:{normal:{width:1024,height:1024}}});
  assert.equal(formatReadout(mixed).text,'Mixed sizes');
  assert.match(formatReadout(mixed).detail,/albedo: 2048 × 2048/);
  assert.match(formatReadout(mixed).detail,/normal: 1024 × 1024/);
  assert.equal(formatReadout(resolutionDescriptor(undefined)),null);
  assert.equal(formatReadout(resolutionDescriptor({width:512,height:256})).text,'512 × 256');
});

test('readout indexing maps nested group ports and prefers the actual instance over local previews',async()=>{
  const {indexResolutionProfiles,measuredPort}=await import('../src/editor/graph/resolution-readout-model.js');
  const group={id:'g',nodes:[node('n','noise')],inputs:[],outputs:[{id:'heightmap',from:{node:'n',output:'heightmap'}}]};
  const instance={id:'instance',type:'group',groupId:'g'};
  const root={key:'main',profile:{timings:[{id:'parent/instance/n',outputResolution:{heightmap:{width:512,height:512}}}]}};
  const local={key:'preview:instance',resolutionProfile:{timings:[{id:'instance/n',outputResolution:{heightmap:{width:128,height:128}}}]}};
  const index=indexResolutionProfiles([root,local]);
  assert.deepEqual(measuredPort(index,instance,'heightmap','output',[group],'parent'),{size:{width:512,height:512},context:'Evaluated'});
  assert.deepEqual(measuredPort(index,instance,'heightmap','output',[group],'unmeasured'),{size:{width:128,height:128},context:'Local preview'});
  assert.equal(measuredPort(index,node('missing','noise'),'heightmap','output',[group],''),null);
});

test('Albedo and PBR outputs use the incoming layer distribution on the final terrain grid',async()=>{
  const {validMaterial}=await import('../src/engine/core/contracts/material.js');
  const {materialExportData}=await import('../src/editor/export/materials/material-export.js');
  const layers=[{height:0,color:'#ff0000'},{height:1,color:'#0000ff'}];
  const base=raster(16,8,.5,{materialLayers:[layers[0]],materialWeightMaps:[new Uint8Array(128).fill(255)]});
  const mask=Uint8Array.from({length:12},(_,i)=>(i%4)*85);
  const maps=[mask,Uint8Array.from(mask,v=>255-v)];
  const normalMap={width:3,height:5,rgba:new Uint8Array(60)};
  const normal=raster(3,5,.25,{normalMap});
  for(const explicit of [true,false]){
    const albedo=raster(4,3,.25,{materialLayers:layers,...(explicit?{materialWeightMaps:maps}:{})});
    const material=executeOperation('pbr-material',{albedo,normal});
    assert.ok(validMaterial(material));
    const direct=executeOperation('output',{heightmap:base,albedo,normal},{outputResolution:'128'});
    const bundled=executeOperation('terrain-output-material',{heightmap:base,material},{outputResolution:'128'});
    for(const target of [direct,bundled]){
      assert.deepEqual(dims(target),[128,64]);
      assert.equal(target.metadata.terrainOutputPbr.normal,normalMap);
      const weights=target.metadata.materialWeightMaps;
      if(explicit){
        assert.equal(weights.length,2);
        assert.ok(weights.every(w=>w.length===128*64));
        assert.deepEqual([weights[0][0],weights[0][127]],[0,255]);
        assert.equal(validMaterial({...material,weightGrid:{...material.weightGrid,width:5}}),false);
      }else assert.equal(weights,undefined);
      const first=materialExportData(target).colors.slice(0,4);
      assert.deepEqual([...first],explicit?[0,0,255,255]:[128,0,128,255]);
    }
    assert.deepEqual(direct.metadata.materialWeightMaps,bundled.metadata.materialWeightMaps);
  }
  assert.equal(base.metadata.materialWeightMaps.length,1);
  assert.equal(maps[0].length,12);
});
