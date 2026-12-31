import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { planNodeExport } from '../src/editor/export/packages/node-export-evaluation.js';
import { evaluateWorld, buildWorldZip } from '../src/editor/export/world/world-package.js';
import { readZipFiles } from '../src/editor/export/shared/zip-export.js';
import { evaluateGraph } from '../src/engine/core/graph.js';
import { terrainGlb } from '../src/editor/export/godot/glb.js';

const make = (...entries) => {
  const nodes = entries.map(([type, parameters = {}, extra = {}], i) => ({ id: 'n'+i, type, parameters, ...extra }));
  const connections = nodes.slice(1).map((n,i) => ({ from:{ node:nodes[i].id, output:'heightmap' }, to:{ node:n.id, input:'heightmap' } }));
  return { nodes, connections };
};
const base = ['math-expression', { expression:'0.2 + 0.5 * smoothstep(0.06, 0.17, abs(x - 0.5))', resolution:128 }];
const pad = ['building-pad',{placed:true,x:.2,y:.2,width:10,length:8,rotation:30}];
const pad2 = ['building-pad',{placed:true,x:.8,y:.8,width:10,length:8}];
const bridge = ['bridge-anchors',{width:8,length:5,points:[{x:.31,y:.5},{x:.69,y:.5}]}];
const settlement = ['settlement',{count:3, width:7,length:6,maxSlope:45,points:[{x:.05,y:.55},{x:.32,y:.55},{x:.32,y:.95},{x:.05,y:.95}]}];
const output = ['output'];
const options = {size:100,name:'Studio River Valley',amplitude:1,chunkGrid:8};
const run = graph => evaluateWorld(planNodeExport(graph,[],graph.nodes.at(-1).id),options);

test('World ZIP preserves authored buildings, bridge and original chunk grid',async()=>{
  const result = run(make(base,pad,pad2,bridge,output));
  assert.equal(result.manifest.buildings.length,2);
  assert.deepEqual(result.manifest.buildings[1],{center:[.2,.2],width:10,depth:8,rotation:30});
  assert.deepEqual(result.manifest.bridges,[{a:[.31,.5],b:[.69,.5],width:8}]);
  const zip = await buildWorldZip(result,options).arrayBuffer();
  const files = await readZipFiles(zip);
  assert.deepEqual([...files.keys()],['world.json','terrain.glb']);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(files.get('world.json'))),result.manifest);
  const bytes = files.get('terrain.glb'),view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+view.getUint32(12,true))));
  assert.equal(gltf.meshes.length,64);
  if (process.env.HANNES_WORLD_FIXTURE) await writeFile(process.env.HANNES_WORLD_FIXTURE,new Uint8Array(zip));
});
test('World export uses evaluated Settlement placements and excludes bypassed and unconnected pads',()=>{
  const graph = make(base,pad,settlement,['building-pad',{...pad2[1]},{bypassed:true}],output);
  graph.nodes.splice(1,0,{id:'unused',type:'building-pad',parameters:pad2[1]});
  const result=run(graph);
  assert.equal(result.manifest.buildings.length,4);
  assert.ok(result.manifest.buildings.some(b=>b.center[0]===.2 && b.center[1]===.2));
  assert.ok(result.manifest.buildings.every(b=>b.center[0]<.4));
});
test('World export does not infer placements from a mask branch',()=>{
  const graph=make(base,pad,output);
  graph.connections[1].from.output='mask';
  const result=run(graph);
  assert.equal(result.manifest.buildings.length,0);
  assert.equal(result.warnings.length,1);
});
test('World export rejects unsupported bridge dimensions and reachable scripts',()=>{
  const graph=make(base,['bridge-anchors',{...bridge[1],width:1}],output);
  assert.throws(()=>run(graph),/Bridge deck width/);
  const plan=planNodeExport(make(base,output),[],'n1');
  assert.throws(()=>evaluateWorld({...plan,usesScript:true},options),/Bake reachable Script/);
});
test('Building pads tolerate five centimetres at both bounds and skip larger deviations without changing terrain',()=>{
  const graph=make(base,
    ['building-pad',{...pad[1],width:2.95,length:40.05}],
    ['building-pad',{...pad2[1],width:3,length:40}],
    ['building-pad',{...pad[1],width:2.949,length:8}],
    ['building-pad',{...pad2[1],width:40.051,length:8}],output);
  graph.nodes[1].title='Nearly valid';
  graph.nodes[3].title='Too narrow';
  graph.nodes[4].title='Too wide';
  const original=structuredClone(graph);
  const result=run(graph);
  assert.equal(result.manifest.buildings.length,2);
  assert.ok(result.manifest.buildings.every(b=>b.width===3&&b.depth===40));
  assert.equal(result.warnings.length,3);
  assert.ok(result.warnings.some(w=>w.includes('Nearly valid')&&w.includes('2.95 × 40.05 m to 3.00 × 40.00 m')));
  assert.ok(result.warnings.some(w=>w.includes('Too narrow')&&w.includes('skipped')));
  assert.ok(result.warnings.some(w=>w.includes('Too wide')&&w.includes('skipped')));
  assert.deepEqual(graph,original);
  assert.deepEqual(result.terrain.data,evaluateGraph(graph,{outputNodeId:graph.nodes.at(-1).id}).result.data);
});
test('Undersized Settlement pads warn individually and leave other placements available',()=>{
  const graph=make(base,settlement,pad,output);
  const result=evaluateWorld(planNodeExport(graph,[],'n3'),{...options,size:40});
  assert.equal(result.manifest.buildings.length,1);
  assert.equal(result.manifest.buildings[0].width,4);
  assert.equal(result.warnings.length,3);
  assert.ok(result.warnings.every(w=>w.includes('Settlement')&&w.includes('pad')&&w.includes('skipped')));
});

test('World export samples authored curved rivers and optional horizontal water level',async()=>{
  const river=['river-path',{shape:'Smooth',points:[{x:.43,y:.05},{x:.5,y:.5},{x:.57,y:.95}],width:5,shoulder:4,depth:.03,fall:.01}];
  const graph=make(base,river,pad,pad2,bridge,output);
  const result=evaluateWorld(planNodeExport(graph,[],graph.nodes.at(-1).id),{...options,waterLevel:.1});
  assert.equal(result.manifest.rivers.length,1);
  const r=result.manifest.rivers[0];
  assert.ok(r.points.length>3 && r.points.length<=257);
  assert.deepEqual(r.points[0],[.43,.05]);
  assert.ok(Math.abs(r.points.at(-1)[0]-.57)<1e-8 && Math.abs(r.points.at(-1)[1]-.95)<1e-8);
  assert.equal(r.width,5);assert.equal(r.shoulder,4);
  assert.ok(Math.abs(r.depth-.72)<1e-8);
  assert.equal(result.manifest.water_level,-16);
  const bytes=new Uint8Array(await buildWorldZip(result,options).arrayBuffer());
  if(process.env.HANNES_WATER_FIXTURE) await writeFile(process.env.HANNES_WATER_FIXTURE,bytes);
});

test('World export omits bypassed, mask-only and unplaced rivers',()=>{
  const river=['river-path',{points:[{x:.5,y:.1},{x:.5,y:.9}]}];
  const bypass=make(base,[...river,{bypassed:true}],output);
  assert.equal(run(bypass).manifest.rivers.length,0);
  const graph=make(base,river,output);
  graph.connections[1].from.output='mask';
  assert.equal(run(graph).manifest.rivers.length,0);
  assert.equal(run(make(base,['river-path',{points:[]}],output)).manifest.rivers.length,0);
});

// A World uses painted source references, not the regular incoming raster.
// Its tile width is 128 samples in a 256-sample GLB.
const compose = (sourceEntries, layout, {legacy=false, tail=[], terminal=output}={}) => {
  const graph=make(...sourceEntries);
  graph.nodes.push({id:'unused',type:'building-pad',parameters:pad2[1]});
  graph.connections.push({from:{node:'n0',output:'heightmap'},to:{node:'unused',input:'heightmap'}});
  const source='n'+(sourceEntries.length-1);
  graph.nodes.push({id:'world',type:'world',parameters:{
    worldResolution:'256',worldGrid:'2',worldBlend:0,
    worldLayout:JSON.stringify(Object.fromEntries(layout.map(([key,rules])=>[key,{node:source,output:'heightmap',...(rules?{rules}: {})}]))),
    ...(!legacy?{worldInputs:['source-1','source-2']}:{})
  }});
  if(!legacy) graph.connections.push(
    {from:{node:source,output:'heightmap'},to:{node:'world',input:'source-1'}},
    {from:{node:'unused',output:'heightmap'},to:{node:'world',input:'source-2'}});
  let previous='world';
  for(const [i,[type,parameters={}]] of [...tail,terminal].entries()){
    const id='out'+i;
    graph.nodes.push({id,type,parameters});
    graph.connections.push({from:{node:previous,output:'heightmap'},to:{node:id,input:'heightmap'}});
    previous=id;
  }
  return graph;
};
const worldOptions={...options,size:200};
const planWorld=graph=>planNodeExport(graph,[],graph.nodes.at(-1).id);
const mapTile=([u,v],x,y)=>[(x*128+u*127)/255,(y*128+v*127)/255];

test('Painted World tiles export repeated placements, not unused sources, with identical GLB geometry',async()=>{
  const graph=compose([base,pad,bridge],[['0,0'],['1,1']],{tail:[['stylized-material']]});
  const plan=planWorld(graph);
  const result=evaluateWorld(plan,worldOptions);
  assert.deepEqual(result.warnings,[]);
  assert.equal(result.manifest.buildings.length,2);
  assert.equal(result.manifest.bridges.length,2);
  for(const [i,xy] of [[0,[0,0]],[1,[1,1]]]){
    assert.deepEqual(result.manifest.buildings[i].center,mapTile([.2,.2],...xy));
    assert.deepEqual(result.manifest.bridges[i].a,mapTile([.31,.5],...xy));
    assert.deepEqual(result.manifest.bridges[i].b,mapTile([.69,.5],...xy));
    assert.ok(Math.abs(result.manifest.buildings[i].width-10*254/255)<1e-10);
  }
  const ordinary=evaluateGraph(plan.graph,{outputNodeId:plan.refs[0].node}).result;
  assert.deepEqual(result.terrain.data,ordinary.data);
  const zip=await buildWorldZip(result,worldOptions).arrayBuffer();
  const files=await readZipFiles(zip);
  assert.deepEqual(files.get('terrain.glb'),terrainGlb(ordinary,{...worldOptions,collision:false}));
  if(process.env.HANNES_WORLD_COMPOSED_FIXTURE) await writeFile(process.env.HANNES_WORLD_COMPOSED_FIXTURE,new Uint8Array(zip));
});

test('World tile 3, 3 exports the reported 2.98 metre pad and skips a smaller pad with named warnings',async()=>{
  const small=['building-pad',{placed:true,x:.7,y:.7,width:20,length:4}];
  const narrow=['building-pad',{placed:true,x:.3,y:.38,width:20,length:12,rotation:0}];
  const graph=compose([['math-expression',{expression:'0.4',resolution:128}],narrow,small],[['2,2']],{tail:[pad2]});
  graph.nodes[1].title='Near limit';
  graph.nodes[2].title='Tiny plot';
  const world=graph.nodes.find(n=>n.id==='world');
  world.parameters.worldResolution='512';
  world.parameters.worldGrid='4';
  const opts={...options,size:100};
  const before=structuredClone(graph);
  const plan=planWorld(graph);
  const result=evaluateWorld(plan,opts);
  assert.equal(result.manifest.buildings.length,2);
  const adjusted=result.manifest.buildings[0];
  assert.ok(Math.abs(adjusted.width-20*127/511)<1e-10);
  assert.equal(adjusted.depth,3);
  assert.deepEqual(adjusted.center,[(2*128+.3*127)/511,(2*128+.38*127)/511]);
  assert.equal(result.manifest.buildings[1].depth,8);
  assert.equal(result.warnings.length,2);
  assert.ok(result.warnings.some(w=>w.startsWith('World tile 3, 3:')&&w.includes('Near limit')&&w.includes('2.98 m')&&w.includes('3.00 m')));
  assert.ok(result.warnings.some(w=>w.startsWith('World tile 3, 3:')&&w.includes('Tiny plot')&&w.includes('skipped')));
  assert.deepEqual(graph,before);
  const ordinary=evaluateGraph(plan.graph,{outputNodeId:plan.refs[0].node}).result;
  assert.deepEqual(result.terrain.data,ordinary.data);
  const archive=await buildWorldZip(result,opts).arrayBuffer();
  const files=await readZipFiles(archive);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(files.get('world.json'))),result.manifest);
  assert.deepEqual(files.get('terrain.glb'),terrainGlb(ordinary,{...opts,collision:false}));
  if(process.env.HANNES_PAD_TOLERANCE_FIXTURE) await writeFile(process.env.HANNES_PAD_TOLERANCE_FIXTURE,new Uint8Array(archive));
});

test('World export uses effective per-tile parameters and retains global pads',()=>{
  const rules={x:{mode:'increment',start:.2,step:.15}};
  const graph=compose([base,pad],[['0,0',rules],['1,0',rules]],{tail:[pad2],terminal:['terrain-output-simple']});
  const result=evaluateWorld(planWorld(graph),worldOptions);
  assert.equal(result.manifest.buildings.length,3);
  assert.deepEqual(result.manifest.buildings[0].center,mapTile([.2,.2],0,0));
  assert.deepEqual(result.manifest.buildings[1].center,mapTile([.35,.2],1,0));
  assert.deepEqual(result.manifest.buildings[2].center,[.8,.8]);
  assert.equal(result.manifest.buildings[2].width,20);
});

test('Legacy World references export evaluated Settlement and river records',()=>{
  const river=['river-path',{shape:'Smooth',points:[{x:.43,y:.05},{x:.5,y:.5},{x:.57,y:.95}],width:5,shoulder:4,depth:.03,fall:.01}];
  const graph=compose([base,river,settlement],[['1,0']],{legacy:true});
  const result=evaluateWorld(planWorld(graph),worldOptions);
  assert.equal(result.manifest.buildings.length,3);
  assert.ok(result.manifest.buildings.every(b=>b.center[0]>.5&&b.center[0]<.7));
  const r=result.manifest.rivers[0];
  assert.deepEqual(r.points[0],mapTile([.43,.05],1,0));
  assert.ok(Math.abs(r.depth-1.44)<1e-10);
  assert.ok(Math.abs(r.width-5*254/255)<1e-10);
  assert.deepEqual(result.warnings,[]);
});

test('World export warns for unsupported spatial transforms and enforces combined placement limit',()=>{
  const graph=compose([base,pad],[['0,0']],{tail:[['spatial-transform']]});
  const result=evaluateWorld(planWorld(graph),worldOptions);
  assert.equal(result.manifest.buildings.length,0);
  assert.ok(result.warnings.some(w=>w.includes('placements in its tiles were not exported')));
  const many=compose([base,...Array.from({length:17},()=>pad)],[['0,0'],['1,0'],['0,1'],['1,1']]);
  assert.throws(()=>evaluateWorld(planWorld(many),worldOptions),/at most 64/);
});

test('World export resolves placement parameters inside a painted group source',()=>{
  const inner=make(base,pad);
  const group={id:'land',...inner,inputs:[],outputs:[{id:'terrain',from:{node:'n1',output:'heightmap'}}],
    parameters:[{id:'x',label:'Pad X',type:'number',default:.2,min:0,max:1,to:{node:'n1',parameter:'x'}}]};
  const graph={
    nodes:[{id:'group',type:'group',groupId:'land',parameters:{}},
      {id:'world',type:'world',parameters:{worldResolution:'256',worldGrid:'2',worldBlend:20,worldInputs:['source-1'],
        worldLayout:JSON.stringify({'0,0':{node:'group',output:'terrain',rules:{x:{mode:'increment',start:.2,step:.15}}},
          '1,0':{node:'group',output:'terrain',rules:{x:{mode:'increment',start:.2,step:.15}}}})}},
      {id:'out',type:'terrain-output-simple',parameters:{}}],
    connections:[{from:{node:'group',output:'terrain'},to:{node:'world',input:'source-1'}},
      {from:{node:'world',output:'heightmap'},to:{node:'out',input:'heightmap'}}]
  };
  const result=evaluateWorld(planNodeExport(graph,[group],'out'),worldOptions);
  assert.deepEqual(result.manifest.buildings.map(b=>b.center),[mapTile([.2,.2],0,0),mapTile([.35,.2],1,0)]);
  assert.deepEqual(result.warnings,[]);
});

test('World export closes immediately and reports progress, failure and success in the status bar',async t=>{
  const { renderWorldExport } = await import('../src/editor/export/world/export.js');
  const { editorState } = await import('../src/editor/app/state.js');
  const previousGraph=editorState.graph, previousGroups=editorState.groups;
  const previousDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
  t.after(()=>{
    editorState.graph=previousGraph;
    editorState.groups=previousGroups;
    if(previousDocument) Object.defineProperty(globalThis,'document',previousDocument);
    else delete globalThis.document;
  });
  const actions=[], messages=[];
  const element=tag=>({
    tag,children:[],isConnected:true,disabled:false,
    append(...children){this.children.push(...children);},
    setAttribute(){},addEventListener(){},reportValidity(){return true;},
    classList:{toggle(){}},
    click(){actions.push(['download',this.download]);}
  });
  const graphStatus=element('status');
  Object.defineProperty(graphStatus,'textContent',{get:()=>messages.at(-1),set:v=>messages.push(v)});
  globalThis.document={
    createElement:element,createTextNode:text=>text,
    getElementById:id=>id==='graph-status'?graphStatus:null,
    querySelectorAll:()=>[],dispatchEvent(){}
  };
  const realTimeout=globalThis.setTimeout;
  t.mock.method(globalThis,'setTimeout',(fn,delay,...args)=>realTimeout(fn,delay,...args).unref());
  editorState.graph=make(base,bridge,output);
  editorState.groups=[];
  const open=(sizeValue)=>{
    const content=element('div'),submit=element('button');
    renderWorldExport({nodeId:'n2',content,submit,close:()=>{
      actions.push(['close']);content.isConnected=false;
    }});
    content.children[2].children[1].value=sizeValue;
    return {content,submit};
  };
  const failed=open('10'), failedExport=failed.submit.onclick();
  assert.equal(failed.content.isConnected,false);
  assert.match(graphStatus.textContent,/Preparing HANNES Game export/);
  await failedExport;
  assert.match(graphStatus.textContent,/World export failed: Bridge deck width/);
  assert.deepEqual(actions,[['close']]);
  editorState.graph=make(base,pad,output);
  const warn=open('10');
  await warn.submit.onclick();
  assert.equal(warn.content.isConnected,false);
  assert.match(graphStatus.textContent,/World exported: 0 buildings.*Building pad.*skipped/);
  assert.deepEqual(actions,[['close'],['close'],['download','World.world.zip']]);
  const success=open('100'), successfulExport=success.submit.onclick();
  assert.equal(success.content.isConnected,false);
  assert.deepEqual(actions,[['close'],['close'],['download','World.world.zip'],['close']]);
  assert.match(graphStatus.textContent,/Preparing HANNES Game export/);
  await successfulExport;
  assert.deepEqual(actions,[['close'],['close'],['download','World.world.zip'],['close'],['download','World.world.zip']]);
  assert.ok(messages.some(m=>m.includes('Evaluating Building Pad')));
  assert.ok(messages.some(m=>m.includes('Preparing materials')));
  assert.ok(messages.some(m=>m.includes('Building ZIP')));
  assert.equal(graphStatus.textContent,'World exported: 1 buildings, 0 bridges, 0 rivers, 0 water bodies.');
});

const riverHamlet=async()=>{
  const {starterTemplates,materializeTemplateResolution}=await import('../src/editor/library/starter-templates.js');
  const entry=materializeTemplateResolution(starterTemplates.find(t=>t.name==='River Hamlet'),128);
  const group=entry.groups.find(g=>g.id===entry.rootGroupId);
  assert.equal(group.nodes.find(n=>n.id==='step-3').type,'river-path');
  assert.equal(group.nodes.find(n=>n.id==='step-5').type,'building-pad');
  const graph={nodes:[{id:'node-1',type:'group',groupId:group.id,parameters:{}},
    {id:'out',type:'terrain-output-simple',parameters:{}}],
    connections:[{from:{node:'node-1',output:'heightmap'},to:{node:'out',input:'heightmap'}}]};
  return {graph,group,groups:entry.groups};
};

test('Original River Hamlet group exports building and river through Biome Designer terrain output',async()=>{
  const {graph,groups}=await riverHamlet();
  const plan=planNodeExport(graph,groups,'out',[],{includeDisplayNames:true});
  assert.equal(plan.displayNames.get('node-1/step-5'),'River Hamlet / Building Pad');
  assert.equal(plan.displayNames.get('node-1/step-3'),'River Hamlet / River Path');
  const result=evaluateWorld(plan,options);
  assert.deepEqual(result.warnings,[]);
  assert.equal(result.manifest.buildings.length,1);
  assert.equal(result.manifest.rivers.length,1);
  const {prepareWaterPreview}=await import('../src/editor/evaluation/previews/water-preview-data.js');
  const preview=prepareWaterPreview(plan.graph,{key:'main',outputNodeId:'out'});
  const displayed=preview.finish(evaluateGraph(plan.graph,{outputNodeId:'out',worldTileCapture:preview.worldTileCapture}));
  assert.equal(displayed.metadata.waterPreview.rivers.length,1);
  assert.deepEqual(displayed.metadata.waterPreview.rivers[0].points[0],result.manifest.rivers[0].points[0]);
  assert.deepEqual(result.manifest.buildings[0].center,[.75,.66]);
  assert.deepEqual(result.terrain.data,evaluateGraph(plan.graph,{outputNodeId:'out'}).result.data);
  const bytes=await buildWorldZip(result,options).arrayBuffer();
  const files=await readZipFiles(bytes);
  const manifest=JSON.parse(new TextDecoder().decode(files.get('world.json')));
  assert.equal(manifest.buildings.length,1);
  assert.equal(manifest.rivers.length,1);
  if(process.env.HANNES_HAMLET_FIXTURE) await writeFile(process.env.HANNES_HAMLET_FIXTURE,new Uint8Array(bytes));
});

test('World export warnings use group and visible node names while biome masks remain excluded',async()=>{
  const {graph,group,groups}=await riverHamlet();
  graph.nodes[0].title='Village West';
  group.nodes.find(n=>n.id==='step-5').title='Riverside House';
  group.outputs[0].from.output='biome1';
  const plan=planNodeExport(graph,groups,'out',[],{includeDisplayNames:true});
  const result=evaluateWorld(plan,options);
  assert.equal(result.manifest.buildings.length,0);
  assert.equal(result.manifest.rivers.length,0);
  assert.equal(result.warnings.length,2);
  assert.ok(result.warnings.some(w=>w.includes('Village West / Riverside House')));
  assert.ok(result.warnings.some(w=>w.includes('Village West / River Path')));
  assert.ok(result.warnings.every(w=>!w.includes('node-1')&&!w.includes('step-')));
});

test('Painted River Hamlet group tiles retain terrain placements and report tile progress',async()=>{
  const {graph,groups}=await riverHamlet();
  const world={id:'world',type:'world',parameters:{worldResolution:'256',worldGrid:'2',worldBlend:0,worldInputs:['source-1'],
    worldLayout:JSON.stringify({'0,0':{node:'node-1',output:'heightmap'},'1,1':{node:'node-1',output:'heightmap'}})}};
  graph.nodes.splice(1,0,world);
  graph.connections=[
    {from:{node:'node-1',output:'heightmap'},to:{node:'world',input:'source-1'}},
    {from:{node:'world',output:'heightmap'},to:{node:'out',input:'heightmap'}}];
  const messages=[];
  const result=evaluateWorld(planNodeExport(graph,groups,'out',[],{includeDisplayNames:true}),worldOptions,{onProgress:m=>messages.push(m)});
  assert.deepEqual(result.warnings,[]);
  assert.equal(result.manifest.buildings.length,2);
  assert.equal(result.manifest.rivers.length,2);
  const {prepareWaterPreview}=await import('../src/editor/evaluation/previews/water-preview-data.js');
  const plan=planNodeExport(graph,groups,'out');
  const preview=prepareWaterPreview(plan.graph,{key:'main',outputNodeId:'out'});
  assert.equal(typeof preview.worldTileCapture,'function');
  const displayed=preview.finish(evaluateGraph(plan.graph,{outputNodeId:'out',worldTileCapture:preview.worldTileCapture}));
  assert.equal(displayed.metadata.waterPreview.rivers.length,2);
  assert.deepEqual(displayed.metadata.waterPreview.rivers.map(r=>r.points[0]),result.manifest.rivers.map(r=>r.points[0]));
  assert.deepEqual(result.manifest.buildings.map(b=>b.center),[mapTile([.75,.66],0,0),mapTile([.75,.66],1,1)]);
  assert.ok(messages.includes('Building World tile 1, 1'));
  assert.ok(messages.includes('Building World tile 2, 2'));
});


test('World worker publishes readable progress messages before its final result',async t=>{
  const previousSelf=Object.getOwnPropertyDescriptor(globalThis,'self');
  t.after(()=>{
    if(previousSelf) Object.defineProperty(globalThis,'self',previousSelf);
    else delete globalThis.self;
  });
  const messages=[];
  globalThis.self={postMessage:data=>messages.push(data)};
  await import('../src/editor/export/world/world-worker.js');
  const graph=make(base,pad,output);
  graph.nodes[0].title='Valley Base';
  const plan=structuredClone(planNodeExport(graph,[],'n2',[],{includeDisplayNames:true}));
  self.onmessage({data:{plan,options}});
  assert.equal(messages[0].progress,'Evaluating Valley Base');
  assert.equal(messages.at(-1).manifest.buildings.length,1);
  assert.ok(messages.slice(0,-1).every(m=>typeof m.progress==='string'));
});

test('Optional vegetation exports road clearances without changing the chunked GLB',async()=>{
  const road=['road-path',{shape:'Smooth',points:[{x:.22,y:0},{x:.29,y:.45},{x:.22,y:1}],width:5,shoulder:2}];
  const river=['river-path',{shape:'Straight',points:[{x:.5,y:0},{x:.5,y:1}],width:6,shoulder:3,depth:.045,fall:0}];
  const lake=['water-body',{fill:85,points:[]}];
  const localBase=['math-expression',{expression:'0.55 - 0.25*(1-smoothstep(0.075,0.12,max(abs(x-.78),abs(y-.75))))',resolution:128}];
  const localPad=['building-pad',{placed:true,x:.76,y:.24,width:10,length:8,rotation:30}];
  const localBridge=['bridge-anchors',{width:5,length:5,points:[{x:.43,y:.40},{x:.57,y:.40}]}];
  const graph=make(localBase,road,river,localPad,localBridge,lake,output);
  const plan=planWorld(graph),opts={...options,size:120};
  const dry=evaluateWorld(plan,opts),green=evaluateWorld(plan,{...opts,trees:true});
  assert.equal(dry.manifest.vegetation,undefined);
  assert.deepEqual(green.terrain.data,dry.terrain.data);
  const {vegetation,...other}=green.manifest;
  assert.deepEqual(other,dry.manifest);
  assert.equal(vegetation.seed,2026);
  assert.equal(vegetation.roads.length,1);
  const r=vegetation.roads[0];
  assert.ok(r.points.length>3 && r.points.length<=8192);
  assert.deepEqual(r.points[0],[.22,0]);
  assert.deepEqual(r.points.at(-1),[.22,1]);
  assert.equal(r.width,6);
  assert.equal(r.shoulder,2.4);
  assert.ok(green.manifest.water_bodies.length>=1);
  const archive=await buildWorldZip(green,opts).arrayBuffer();
  const files=await readZipFiles(archive);
  assert.deepEqual(files.get('terrain.glb'),terrainGlb(dry.terrain,{...opts,collision:false}));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(files.get('world.json'))),green.manifest);
  if(process.env.HANNES_VEGETATION_FIXTURE)await writeFile(process.env.HANNES_VEGETATION_FIXTURE,new Uint8Array(archive));
});

test('Vegetation road clearance follows painted tiles and ignores unused and bypassed roads',()=>{
  const road=['road-path',{shape:'Straight',points:[{x:.1,y:0},{x:.75,y:1}],width:6,shoulder:3}];
  const graph=compose([base,road],[['0,0'],['1,1']],{tail:[['road-path',{...road[1]}]]});
  const result=evaluateWorld(planWorld(graph),{...worldOptions,trees:true});
  assert.equal(result.manifest.vegetation.roads.length,3);
  assert.deepEqual(result.manifest.vegetation.roads[0].points[0],mapTile([.1,0],0,0));
  assert.deepEqual(result.manifest.vegetation.roads[1].points.at(-1),mapTile([.75,1],1,1));
  assert.ok(Math.abs(result.manifest.vegetation.roads[0].width-6*254/255)<1e-8);
  const bypass=make(base,[...road,{bypassed:true}],output);
  assert.deepEqual(evaluateWorld(planWorld(bypass),{...options,trees:true}).manifest.vegetation.roads,[]);
});

test('Vegetation clearance follows recognized downstream height filters without mutating placement lineage',()=>{
  const road=['road-path',{points:[{x:.2,y:.1},{x:.2,y:.9}]}];
  const graph=make(base,road,['gaussian-blur'],output);
  const result=evaluateWorld(planWorld(graph),{...options,trees:true});
  assert.equal(result.manifest.vegetation.roads.length,1);
  assert.equal(result.manifest.buildings.length,0);
});

test('Vegetation mask is bounded, non-destructive, paintable and density controlled',async()=>{
  const {vegetation}=await import('../src/engine/nodes/game-design/vegetation/implementation.js');
  const terrain={width:512,height:256,data:new Float32Array(512*256).fill(.5)};
  const result=vegetation(terrain,null,{density:60,strokes:[
    {x:.25,y:.5,radius:.2,strength:1,mode:'paint'},
    {x:.25,y:.5,radius:.04,strength:1,mode:'erase'}
  ]});
  assert.equal(result.heightmap,terrain);
  assert.deepEqual([result.mask.width,result.mask.height],[256,128]);
  const weight=(x,y)=>result.mask.data[Math.round(y*127)*256+Math.round(x*255)];
  assert.ok(Math.abs(weight(.35,.5)-.6)<1e-6);
  assert.equal(weight(.25,.5),0);
  assert.equal(weight(.9,.5),0);
  assert.ok(vegetation(terrain,null,{}).mask.data.every(x=>x===0));
  assert.ok(vegetation(terrain,null,{startArea:'Entire terrain',density:100}).mask.data.every(x=>x===1));
  assert.throws(()=>vegetation(terrain,null,{density:101}),/Invalid Vegetation/);
  const {nodePreviewGraph}=await import('../src/editor/graph/node-preview-graph.js');
  const {canEditWithoutOutput,terrainTools}=await import('../src/viewer/tool-context.js');
  const graph=make(base,['vegetation',{startArea:'Entire terrain',density:25}],output);
  assert.ok(canEditWithoutOutput(graph,graph.nodes[1]));
  assert.equal(terrainTools(graph,'n2','n2')[0].type,'vegetation');
  const preview=nodePreviewGraph(graph,'n1',{outputPort:'mask'});
  const displayed=evaluateGraph(preview,{outputNodeId:'__preview_output__'}).result;
  assert.ok(displayed.data.every(v=>v===.25));
  const {serializeProject,parseProject}=await import('../src/editor/project/project.js');
  const {getOperation}=await import('../src/engine/nodes/registry.js');
  for(const node of graph.nodes)node.parameters={...Object.fromEntries(getOperation(node.type).parameters.map(p=>[p.id,p.default])),...node.parameters};

  const strokes=[{x:.25,y:.5,radius:.1,strength:1,mode:'erase'}];
  graph.nodes[1].parameters.strokes=strokes;
  const loaded=parseProject(serializeProject(graph,new Map(graph.nodes.map((n,i)=>[n.id,{x:i*200,y:0}])))).graph;
  assert.deepEqual(loaded.nodes[1].parameters.strokes,strokes);
  const loadedMask=evaluateGraph(nodePreviewGraph(loaded,'n1',{outputPort:'mask'}),{outputNodeId:'__preview_output__'}).result;
  assert.equal(loadedMask.data[Math.round(.5*(loadedMask.height-1))*loadedMask.width+Math.round(.25*(loadedMask.width-1))],0);


});

test('Controlled vegetation exports mask and painted exclusion without changing GLB',async()=>{
  const road=['road-path',{shape:'Smooth',points:[{x:.22,y:0},{x:.29,y:.45},{x:.22,y:1}],width:5,shoulder:2}];
  const river=['river-path',{shape:'Straight',points:[{x:.5,y:0},{x:.5,y:1}],width:6,shoulder:3,depth:.045,fall:0}];
  const lake=['water-body',{fill:85,points:[]}];
  const localBase=['math-expression',{expression:'0.55 - 0.25*(1-smoothstep(0.075,0.12,max(abs(x-.78),abs(y-.75))))',resolution:128}];
  const localPad=['building-pad',{placed:true,x:.76,y:.24,width:10,length:8,rotation:30}];
  const localBridge=['bridge-anchors',{width:5,length:5,points:[{x:.43,y:.40},{x:.57,y:.40}]}];
  const nodes=[localBase,road,river,localPad,localBridge,lake];
  const veg=['vegetation',{density:100,seed:42,strokes:[{x:.15,y:.65,radius:.1,strength:1,mode:'erase'}]}];
  const graph=make(...nodes,veg,output);
  graph.nodes.push({id:'mask',type:'math-expression',parameters:{expression:'1-smoothstep(.43,.45,x)',resolution:64}});
  graph.connections.push({from:{node:'mask',output:'heightmap'},to:{node:'n6',input:'mask'}});
  const opts={...options,size:120};
  const dry=evaluateWorld(planWorld(make(...nodes,output)),opts);
  const controlled=evaluateWorld(planNodeExport(graph,[],'n7'),{...opts,trees:true});
  assert.deepEqual(controlled.warnings,[]);
  assert.equal(controlled.manifest.vegetation,undefined);
  const settings=controlled.manifest.vegetation_zones;
  assert.equal(settings.seed,42);
  assert.equal(settings.zones.length,1);
  assert.equal(settings.roads.length,1);
  const zone=settings.zones[0];
  assert.deepEqual(zone.bounds,[0,0,1,1]);
  const weights=Buffer.from(zone.weights,'base64');
  const at=(x,y)=>weights[Math.round(y*(zone.height-1))*zone.width+Math.round(x*(zone.width-1))];
  assert.equal(at(.1,.2),255);
  assert.equal(at(.9,.2),0);
  assert.equal(at(.15,.65),0);
  assert.deepEqual(controlled.terrain.data,dry.terrain.data);
  const archive=await buildWorldZip(controlled,opts).arrayBuffer();
  const files=await readZipFiles(archive);
  assert.deepEqual(files.get('terrain.glb'),terrainGlb(dry.terrain,{...opts,collision:false}));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(files.get('world.json'))),controlled.manifest);
  if(process.env.HANNES_CONTROLLED_VEGETATION_FIXTURE)await writeFile(process.env.HANNES_CONTROLLED_VEGETATION_FIXTURE,new Uint8Array(archive));
});

test('Vegetation zones follow painted tiles and bypassed Nodes do not export zones',()=>{
  const veg=['vegetation',{startArea:'Entire terrain',density:100}];
  const graph=compose([base,veg],[['0,0'],['1,1']]);
  const result=evaluateWorld(planWorld(graph),{...worldOptions,trees:true});
  assert.deepEqual(result.warnings,[]);
  assert.equal(result.manifest.vegetation,undefined);
  const zones=result.manifest.vegetation_zones.zones;
  assert.equal(zones.length,2);
  assert.deepEqual(zones[0].bounds,[...mapTile([0,0],0,0),...mapTile([1,1],0,0)]);
  assert.deepEqual(zones[1].bounds,[...mapTile([0,0],1,1),...mapTile([1,1],1,1)]);
  assert.equal(run(make(base,[...veg,{bypassed:true}],output)).manifest.vegetation_zones,undefined);
  const maskOnly=make(base,veg,output);
  maskOnly.connections[1].from.output='mask';
  assert.equal(run(maskOnly).manifest.vegetation_zones,undefined);
  const lost=evaluateWorld(planWorld(maskOnly),{...options,trees:true});
  assert.equal(lost.manifest.vegetation,undefined);
  assert.ok(lost.warnings.some(w=>w.includes('coverage was not exported')));

});

test('Vegetation and Water Body inspectors keep only data controls and live guidance',async t=>{
  const {renderVegetationControls,refreshVegetationControls}=await import('../src/editor/properties/terrain/vegetation-controls.js');
  const {renderRoadPoints,refreshManualRegionControls}=await import('../src/viewer/road-path.js');
  const {editorState:s}=await import('../src/editor/app/state.js');
  const prevDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
  const keys=['graph','groups','selected','selectedMainOutputId','brushEdit','fieldSample','padEdit','padSample'];
  const snapshot=Object.fromEntries(keys.map(k=>[k,s[k]]));
  t.after(()=>{
    Object.assign(s,snapshot);
    if(prevDocument)Object.defineProperty(globalThis,'document',prevDocument);
    else delete globalThis.document;
  });
  const childrenOf=el=>[el,...el.children.flatMap(childrenOf)];
  const element=tag=>({
    tag,children:[],dataset:{},disabled:false,
    append(...items){this.children.push(...items);},
    replaceChildren(...items){this.children=items;},
    querySelector(selector){return childrenOf(this).find(el=>el.id===selector.slice(1))??null;},
    setAttribute(){},addEventListener(){}
  });
  const pane=element('div'), mode=element('select');
  mode.id='terrain-sculpt-mode';mode.value='paint';
  globalThis.document={createElement:element,getElementById:id=>id===mode.id?mode:pane.querySelector('#'+id)};
  s.graph=make(base,['vegetation',{strokes:[]}],['water-body',{mode:'Manual region',points:[]}],output);
  s.groups=[];s.selected='n1';s.selectedMainOutputId='n3';
  const veg=s.graph.nodes[1],water=s.graph.nodes[2];
  s.brushEdit=null;s.fieldSample=null;s.padEdit=null;s.padSample=null;
  renderVegetationControls(veg,pane);
  assert.deepEqual(childrenOf(pane).filter(el=>el.tag==='button').map(el=>el.id),['vegetation-reset']);
  assert.ok(pane.querySelector('#vegetation-reset').disabled);
  assert.match(pane.querySelector('#vegetation-guide').textContent,/brush tool in 3D View/);
  s.brushEdit=veg;s.fieldSample={node:veg};mode.value='erase';
  veg.parameters.strokes=[{x:.5,y:.5,radius:.1,strength:1,mode:'paint'}];
  refreshVegetationControls(veg,true);
  assert.equal(pane.querySelector('#vegetation-reset').disabled,false);
  assert.match(pane.querySelector('#vegetation-guide').textContent,/remove vegetation/);
  pane.replaceChildren();s.selected='n2';s.brushEdit=null;s.fieldSample=null;
  renderRoadPoints(water,pane);
  assert.equal(childrenOf(pane).filter(el=>el.tag==='button').length,0);
  assert.match(pane.querySelector('#water-region-guide').textContent,/Edit water in 3D View/);
  s.padEdit=water;
  refreshManualRegionControls(water,'',true);
  assert.match(pane.querySelector('#water-region-guide').textContent,/point 1 of 3/);
  pane.replaceChildren();s.padEdit=null;water.parameters.mode='Automatic (selected)';
  s.padSample={node:water,water:{
    waterDiagnostics:{mode:'Automatic (selected)',detected:1,filtered:0,candidates:1,selected:0,pointCount:0,selectedOmitted:0},
    waterCandidates:[{number:1,area:4.2,center:[.5,.5],selected:false}]
  }};
  renderRoadPoints(water,pane);
  assert.deepEqual(childrenOf(pane).filter(el=>el.tag==='button').map(el=>el.id),['water-select-all']);
  assert.equal(childrenOf(pane).filter(el=>el.type==='checkbox').length,1);
});

test('Play World client authenticates before sending bounded chunks and waits for Game import result',async()=>{
  const {connectStudioLink,localStudio,CHUNK_BYTES,STUDIO_LINK_URL,STUDIO_LINK_PROTOCOL}=await import('../src/editor/export/world/studio-link.js');
  assert.equal(localStudio({protocol:'http:',hostname:'localhost'}),true);
  assert.equal(localStudio({protocol:'http:',hostname:'127.0.0.1'}),true);
  assert.equal(localStudio({protocol:'https:',hostname:'example.org'}),false);
  assert.equal(localStudio({protocol:'http:',hostname:'127.0.0.1.example.org'}),false);
  const sent=[];
  class Socket extends EventTarget {
    constructor(url,protocol){
      super();assert.equal(url,STUDIO_LINK_URL);assert.equal(protocol,STUDIO_LINK_PROTOCOL);
      this.protocol=protocol;this.readyState=0;this.received=0;
      queueMicrotask(()=>{this.readyState=1;this.dispatchEvent(new Event('open'));});
    }
    reply(value){queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(value)})));}
    send(data){
      if(typeof data==='string'){
        const m=JSON.parse(data);sent.push(m.type);
        if(m.type==='hello'){assert.match(m.token,/^[a-f0-9]{32}$/);assert.equal(m.version,1);this.reply({type:'ready',version:1});}
        if(m.type==='begin'){this.total=m.size;this.reply({type:'ack',received:0});}
      }else{
        assert.ok(data instanceof ArrayBuffer&&data.byteLength<=CHUNK_BYTES);
        this.received+=data.byteLength;sent.push(data.byteLength);
        this.reply({type:'ack',received:this.received});
        if(this.received===this.total)this.reply({type:'result',ok:true,message:'Now playing: Test World'});
      }
    }
    close(){this.readyState=3;this.dispatchEvent(new Event('close'));}
  }
  const link=await connectStudioLink('a'.repeat(32),{WebSocketImpl:Socket});
  const size=CHUNK_BYTES*2+37;
  const progress=[];
  try{
    assert.equal(await link.play(new Blob([new Uint8Array(size)]),(n,total)=>progress.push([n,total])),'Now playing: Test World');
  }finally{link.close();}
  assert.deepEqual(sent,['hello','begin',CHUNK_BYTES,CHUNK_BYTES,37]);
  assert.deepEqual(progress,[[CHUNK_BYTES,size],[CHUNK_BYTES*2,size],[size,size]]);
});

test('Play World client fails closed on invalid code, acknowledgement, or failed Game import',async()=>{
  const {connectStudioLink}=await import('../src/editor/export/world/studio-link.js');
  let opened=0,uploaded=0;
  let mode='auth';
  class Socket extends EventTarget {
    constructor(_url,protocol){super();opened++;this.protocol=protocol;this.readyState=0;queueMicrotask(()=>{this.readyState=1;this.dispatchEvent(new Event('open'));});}
    reply(value){queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(value)})));}
    send(data){
      if(typeof data==='string'){
        const m=JSON.parse(data);
        if(m.type==='hello')this.reply(mode==='auth'?{type:'error',message:'Code rejected'}:{type:'ready',version:1});
        if(m.type==='begin')this.reply({type:'ack',received:mode==='ack'?1:0});
      }else{uploaded++;this.reply({type:'ack',received:data.byteLength});this.reply({type:'result',ok:false,message:'Import failed'});}
    }
    close(){this.readyState=3;this.dispatchEvent(new Event('close'));}
  }
  const connect=code=>connectStudioLink(code,{WebSocketImpl:Socket});
  await assert.rejects(connect('invalid'),/valid link code/);
  assert.equal(opened,0);
  await assert.rejects(connect('a'.repeat(32)),e=>e.code==='code'&&/Code rejected/.test(e.message));
  assert.equal(uploaded,0);
  mode='ack';
  let link=await connect('a'.repeat(32));
  try{await assert.rejects(link.play(new Blob([new Uint8Array(30)])),/Invalid upload acknowledgement/);}finally{link.close();}
  assert.equal(uploaded,0);
  mode='import';
  link=await connect('a'.repeat(32));
  try{await assert.rejects(link.play(new Blob([new Uint8Array(30)])),/Import failed/);}finally{link.close();}
  assert.equal(uploaded,1);
});

test('Web Play host transfers one archive, ignores unrelated replies and restores Studio on return',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {runInNewContext}=await import('node:vm');
  const source=(await readFile(new URL('../src/editor/export/world/web-play.js',import.meta.url),'utf8'))
    .replace(/^import .*?;\n/gm,'').replace(/\bexport (?=(?:const|function) )/g,'');
  const elements=[],listeners={},posted=[],events=[],downloads=[];
  const origin='http://localhost:8000',protocol='hannes-web-play-v2';
  const el=tag=>{
    const node={tag,children:[],dataset:{},inert:false,append(...children){this.children.push(...children);},
      setAttribute(){},focus(){document.activeElement=this;},remove(){this.removed=true;},showModal(){this.open=true;},close(){this.open=false;},click(){return this.onclick();},addEventListener(key,fn){this[key]=fn;}};
    if(tag==='iframe')node.contentWindow={postMessage:(msg,target,transfer)=>posted.push({msg,target,transfer})};
    elements.push(node);return node;
  };
  const main=el('main'),body=el('body');
  const document={body,activeElement:el('button'),baseURI:origin+'/',createElement:el,querySelector:()=>main,
    dispatchEvent:event=>events.push(event.type)};
  const window={addEventListener:(type,fn)=>listeners[type]=fn,removeEventListener:type=>delete listeners[type]};
  const {downloadStem}=await import('../src/editor/export/shared/download.js');
  assert.equal(downloadStem(' ... '),'');
  assert.equal(downloadStem('CON'),'_CON');
  assert.equal(downloadStem(' Grün / Blau? '),'Grün _ Blau_');
  const context={downloadStem,window,document,location:{origin},URL,Event,setTimeout,clearTimeout,ArrayBuffer,Uint8Array,Blob,downloadBlob:(blob,name)=>downloads.push({blob,name}),
    registerWindow:(root,dismiss,opts)=>{context.dismiss=dismiss;context.guarded=opts.dirty;return ()=>events.push('released');}};
  runInNewContext(source+'\nglobalThis.openView=openWebPlayView;globalThis.notice=sourceNotice;',context);
  const view=context.openView();assert.equal(main.inert,true);
  const warnings=['World tile 3, 3: Building pad “Near limit”: export size adjusted from 2.98 m to 3.00 m.','Building pad “Tiny plot” skipped.'];
  const play=view.play(new Blob([new Uint8Array([80,75,3,4])]),warnings);
  const frame=elements.find(e=>e.tag==='iframe');assert.match(frame.src,/\/game\/index.html\?embedded=1$/);
  listeners.message({source:{},origin,data:{protocol,type:'ready'}});assert.equal(posted.length,0);
  listeners.message({source:frame.contentWindow,origin:'https://wrong.example',data:{protocol,type:'ready'}});assert.equal(posted.length,0);
  listeners.message({source:frame.contentWindow,origin,data:{protocol,type:'ready'}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(posted.length,1);const {msg,target,transfer}=posted[0];assert.equal(target,origin);assert.equal(msg.type,'world');assert.equal(msg.bytes.byteLength,4);assert.equal(transfer[0],msg.bytes);
  listeners.message({source:frame.contentWindow,origin,data:{protocol,type:'result',id:'unrelated',ok:true,message:'wrong'}});
  listeners.message({source:frame.contentWindow,origin,data:{protocol,type:'result',id:msg.id,ok:true,message:'Now playing',chunks:64,trees:7}});
  assert.equal((await play).chunks,64);
  const root=elements.find(e=>e.id==='hannes-play-view');assert.equal(root.dataset.phase,'playing');
  const status=elements.find(e=>e.className==='hannes-play-status');
  assert.match(status.textContent,/World ready with 2 warnings: World tile 3, 3/);
  assert.equal(status.title,warnings.join('\n'));
  assert.equal(elements.some(e=>e.textContent==='Game menu'),false);
  const exportButton=elements.find(e=>e.textContent==='Export Godot Project…');
  assert.equal(exportButton.disabled,false);
  const exporting=exportButton.onclick();const request=posted.at(-1).msg;assert.equal(request.type,'export');assert.equal(exportButton.disabled,true);
  const zip=new Uint8Array([80,75,3,4,0]).buffer;
  listeners.message({source:{},origin,data:{protocol,type:'export-result',id:request.id,ok:true,bytes:zip}});assert.equal(downloads.length,0);
  listeners.message({source:frame.contentWindow,origin,data:{protocol,type:'export-result',id:'wrong',ok:true,bytes:zip}});assert.equal(downloads.length,0);
  listeners.message({source:frame.contentWindow,origin,data:{protocol,type:'export-result',id:request.id,ok:true,bytes:zip}});
  await exporting;assert.equal(downloads.length,1);assert.equal(downloads[0].name,'HANNES-World.zip');assert.equal(downloads[0].blob.size,5);assert.equal(exportButton.disabled,false);
  const failed=exportButton.onclick();const failedId=posted.at(-1).msg.id;
  listeners.message({source:frame.contentWindow,origin,data:{protocol,type:'export-result',id:failedId,ok:true,bytes:new ArrayBuffer(4)}});
  await failed;assert.equal(downloads.length,1);assert.equal(exportButton.disabled,false);
  elements.find(e=>e.textContent==='Return to Studio').onclick();assert.equal(main.inert,false);assert.ok(view.closed&&frame.removed&&root.removed);assert.equal(listeners.message,undefined);
  assert.deepEqual(events,['hannes:play-view-changed','released','hannes:play-view-changed']);
  // New saved-world actions reuse the same origin, request, size and ZIP checks.
  const restored=context.openView({savedWorlds:true});
  const opening=restored.play(new Blob([new Uint8Array([80,75,3,4])]),[],true);
  const second=elements.filter(e=>e.tag==='iframe').at(-1);
  listeners.message({source:second.contentWindow,origin,data:{protocol,type:'ready'}});
  await new Promise(resolve=>setImmediate(resolve));
  const opened=posted.at(-1).msg;assert.equal(opened.type,'saved-world');
  listeners.message({source:second.contentWindow,origin,data:{protocol,type:'result',id:opened.id,ok:true,message:'Restored'}});
  await opening;
  const saveButton=elements.filter(e=>e.textContent==='Save Game World…').at(-1);
  assert.equal(saveButton.hidden,false);assert.equal(saveButton.disabled,false);
  const saving=saveButton.onclick();const savedRequest=posted.at(-1).msg;assert.equal(savedRequest.type,'save-world');
  listeners.message({source:second.contentWindow,origin,data:{protocol,type:'export-result',id:savedRequest.id,ok:true,bytes:zip}});
  assert.equal(downloads.length,1);
  listeners.message({source:second.contentWindow,origin,data:{protocol,type:'save-world-result',id:savedRequest.id,ok:true,bytes:zip}});
  await saving;assert.equal(downloads.at(-1).name,'HANNES-Game-World.hannesworld');assert.equal(saveButton.disabled,false);
  elements.filter(e=>e.textContent==='Return to Studio').at(-1).onclick();assert.equal(main.inert,false);
  // R56 pairs with a session-aware game. Cover the same flow as a real user.
  const sourceGraph={};
  const returns=[];
  const guarded=context.openView({savedWorlds:true,sourceGraph,sourceNode:'out',onReturn:text=>returns.push(text)});
  const started=guarded.play(new Blob([zip]));
  const last=tag=>elements.filter(e=>e.tag===tag).at(-1);
  const control=label=>elements.filter(e=>e.textContent===label).at(-1);
  const third=last('iframe');
  const reply=(type,data={})=>listeners.message({source:third.contentWindow,origin,data:{protocol,type,...data}});
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  reply('ready');await tick();
  const base={name:'Nebel:tal',source:'c'.repeat(64),dimensions:'100 × 100 m · 34.42 m relief · 64 chunks',revision:'a'.repeat(64),editor:false,draft:false,busy:false};
  const modified={...base,dimensions:'200 × 200 m · 51.63 m relief · 64 chunks',revision:'b'.repeat(64)};
  const editing={...base,editor:true,draft:true};
  const warning='Spawn moved to nearby walkable ground.';
  reply('result',{id:posted.at(-1).msg.id,ok:true,warnings:1,message:'Now playing: Test · '+base.dimensions+' · Placement warnings: '+warning,session:base});
  await started;
  assert.equal(document.activeElement,third);
  const warningStatus=elements.filter(e=>e.className==='hannes-play-status').at(-1);
  assert.equal(warningStatus.textContent,warning);
  assert.ok(warningStatus.title.includes(base.dimensions));
  const header=elements.filter(e=>e.className==='hannes-play-dimensions').at(-1);
  assert.equal(header.textContent,base.dimensions);
  const updated={...base,source:'d'.repeat(64)};
  assert.match(context.notice(sourceGraph,'out',updated),/World source changed/);
  assert.equal(context.notice(sourceGraph,'out',updated),'');
  assert.equal(context.notice({},'out',base),'');
  assert.equal(context.notice(sourceGraph,'other',base),'');
  assert.equal(context.notice(sourceGraph,'out',{...base,name:'New world'}),'');
  const back=control('Return to Studio'),save=control('Save Game World…'),project=control('Export Godot Project…');
  assert.equal(context.guarded(),false);
  const session=(s,id='')=>reply('session',{id,session:s});
  const answer=s=>{const m=posted.at(-1).msg;assert.equal(m.type,'session-request');session(s,m.id);};
  session(editing);assert.ok(back.disabled&&save.disabled&&project.disabled&&context.guarded());
  const leaving=context.dismiss();session(base,'old');assert.equal(guarded.closed,false);
  answer(editing);await leaving;assert.equal(guarded.closed,false);
  session({...base,busy:true});assert.ok(back.disabled&&project.disabled&&save.disabled);
  session(modified);assert.ok(!back.disabled&&!project.disabled&&!save.disabled&&context.guarded());
  assert.equal(header.textContent,modified.dimensions);
  const exportingAgain=project.click();assert.equal(back.disabled,true);
  await context.dismiss();assert.equal(guarded.closed,false);
  reply('export-result',{id:posted.at(-1).msg.id,ok:true,bytes:zip,revision:modified.revision});
  await exportingAgain;assert.equal(downloads.at(-1).name,'Nebel_tal-Godot.zip');
  assert.equal(context.guarded(),true);
  const ask=async()=>{const result=back.click();answer(modified);await result;assert.equal(last('dialog').open,true);};
  await ask();last('dialog').cancel({preventDefault(){}});assert.equal(last('dialog').open,false);
  assert.ok(!guarded.closed&&context.guarded());
  await ask();control('Save Game World…').click();
  assert.equal(posted.at(-1).msg.type,'save-world');
  reply('save-world-result',{id:posted.at(-1).msg.id,ok:false,message:'Disk error'});
  await tick();assert.ok(!guarded.closed&&context.guarded()&&!save.disabled);
  const retry=save.click();
  reply('save-world-result',{id:posted.at(-1).msg.id,ok:true,bytes:zip,revision:base.revision});
  await retry;assert.equal(context.guarded(),true);
  const latest=save.click();
  reply('save-world-result',{id:posted.at(-1).msg.id,ok:true,bytes:zip,revision:modified.revision});
  await latest;assert.equal(downloads.at(-1).name,'Nebel_tal.hannesworld');
  assert.ok(!guarded.closed&&!context.guarded());
  session(base);assert.ok(context.guarded());
  const unsaved=back.click();answer(base);await unsaved;
  control('Return without saving').click();answer(editing);await tick();assert.equal(guarded.closed,false);
  assert.deepEqual(returns,[]);
  session(base);const leave=back.click();answer(base);await leave;
  control('Return without saving').click();answer(base);await tick();
  assert.ok(guarded.closed&&!main.inert);
  assert.deepEqual(returns,[warning]);

});


test('External Game manifest accepts compatible versions and rejects missing or incompatible installations',async()=>{
  const {checkGameRuntime}=await import('../src/editor/export/world/game-runtime.js');
  const baseURL='http://localhost:8000/';
  const good={id:'hannes-game',version:'0.15.0',protocol:'hannes-web-play-v2',worldFormat:2,entry:'index.html',features:['asset-anchors-v1']};
  const probe=(manifest,ok=true)=>checkGameRuntime({baseURL,fetchImpl:async(url,options)=>{
    assert.equal(url.href,baseURL+'game/runtime.json');
    assert.equal(options.cache,'no-store');assert.equal(options.credentials,'same-origin');
    return {ok,json:async()=>manifest};
  }});
  assert.deepEqual(await probe(good),good);
  assert.equal((await probe({...good,version:'0.16.0'})).version,'0.16.0');
  await assert.rejects(probe(good,false),/not installed/);
  await assert.rejects(checkGameRuntime({baseURL,fetchImpl:async()=>{throw Error('offline');}}),/not installed/);
  for(const incompatible of [{id:'other'},{protocol:'other'},{worldFormat:1},{entry:'https://other.invalid'},{version:'bad'},{features:[]},{features:['asset-placement-v1']}]){
    await assert.rejects(probe({...good,...incompatible}),/Incompatible/);
  }
  await assert.rejects(probe(null),/Incompatible/);
});
test('Studio distribution contains no Game runtime and preflights before terrain export',async()=>{
  const {readFile}=await import('node:fs/promises');
  // A locally installed module is fine. It must stay out of Git and packages;
  // distribution_test.py checks the finished packages.
  assert.match(await readFile(new URL('../.gitignore',import.meta.url),'utf8'),/^\/game\/$/m);
  const play=await readFile(new URL('../src/editor/export/world/play-world.js',import.meta.url),'utf8');
  assert.ok(play.indexOf('await checkGameRuntime()')<play.indexOf('await prepareWorldArchive('));
  assert.ok(play.includes('if(view.closed)'));
});

test('Game node preference requires installation and persists with project settings',async()=>{
  const {createGameNodePreferences}=await import('../src/editor/graph/palette/game-node-preferences.js');
  const {normalizeSettings}=await import('../src/editor/project/project-settings.js');
  const {serializeProject,parseProject}=await import('../src/editor/project/project.js');
  const prefs=createGameNodePreferences();
  assert.equal(prefs.visible(),false);
  assert.equal(prefs.enabled(),true);
  prefs.setInstalled(true);assert.equal(prefs.visible(),true);
  prefs.setVisible(false);assert.equal(prefs.visible(),false);
  prefs.setInstalled(false);prefs.setInstalled(true);assert.equal(prefs.visible(),false);
  const stored=serializeProject({nodes:[],connections:[]},new Map(),undefined,undefined,[],{},undefined,{gameEnabled:false});
  assert.equal(parseProject(stored).settings.gameEnabled,false);
  assert.equal(normalizeSettings().gameEnabled,true);
  assert.throws(()=>normalizeSettings({gameEnabled:"false"}));
  prefs.setVisible(true);assert.equal(prefs.visible(),true);
});

test('Game World settings round-trip with the project and legacy files keep the former defaults',async()=>{
  const {normalizeSettings}=await import('../src/editor/project/project-settings.js');
  const {DEFAULT_WORLD_OPTIONS}=await import('../src/editor/export/world/world-options.js');
  const {serializeProject,parseProject}=await import('../src/editor/project/project.js');
  const {encodeSnapshotProject,decodeSnapshotProject,makeSnapshot}=await import('../src/editor/project/snapshots.js');
  const {exportPortableProject,importPortableProject}=await import('../src/editor/project/portable-project.js');
  const world={name:'Franky Valley',size:240.5,chunkGrid:16,textureResolution:256,waterLevel:.37,trees:true};
  const save=(settings)=>serializeProject({nodes:[],connections:[]},new Map(),undefined,undefined,[],{},undefined,settings);
  const text=save({gameEnabled:false,gameWorld:world,terrainHeightPercent:150});
  assert.equal(parseProject(text).settings.terrainHeightPercent,150);
  assert.deepEqual(parseProject(text).settings.gameWorld,world);
  const snapshot=makeSnapshot(text,'World Settings');
  const compact=encodeSnapshotProject(text,[snapshot]);
  assert.equal(decodeSnapshotProject(compact).settings.terrainHeightPercent,150);
  assert.deepEqual(decodeSnapshotProject(compact).settings.gameWorld,world);
  const emptyStore={get:async()=>undefined,list:async()=>[],addPortable:async()=>{}};
  const zip=await exportPortableProject(compact,emptyStore);
  const {loaded}=await importPortableProject(new Uint8Array(await zip.arrayBuffer()),emptyStore);
  assert.deepEqual(loaded.settings.gameWorld,world);assert.equal(loaded.settings.gameEnabled,false);
  assert.equal(loaded.settings.terrainHeightPercent,150);
  const legacy=JSON.parse(text);delete legacy.settings.gameWorld;delete legacy.settings.terrainHeightPercent;
  assert.equal(parseProject(JSON.stringify(legacy)).settings.terrainHeightPercent,100);
  for(const terrainHeightPercent of [20,200])assert.equal(normalizeSettings({terrainHeightPercent}).terrainHeightPercent,terrainHeightPercent);
  for(const terrainHeightPercent of [0,19,201,125,'150',null,Infinity])assert.throws(()=>normalizeSettings({terrainHeightPercent}));
  assert.deepEqual(parseProject(JSON.stringify(legacy)).settings.gameWorld,DEFAULT_WORLD_OPTIONS);
  const autoWorld={...world,textureResolution:'auto'};
  const autoSave=save({gameWorld:autoWorld});
  assert.deepEqual(parseProject(autoSave).settings.gameWorld,autoWorld);
  const autoZIP=await exportPortableProject(autoSave,emptyStore);
  const autoLoad=await importPortableProject(new Uint8Array(await autoZIP.arrayBuffer()),emptyStore);
  assert.deepEqual(autoLoad.loaded.settings.gameWorld,autoWorld);
  assert.equal(DEFAULT_WORLD_OPTIONS.textureResolution,0);
  const copy=normalizeSettings();copy.gameWorld.size=250;
  assert.deepEqual(normalizeSettings().gameWorld,DEFAULT_WORLD_OPTIONS);
  for(const bad of [{size:'100'},{size:0},{size:1001},{chunkGrid:3},{textureResolution:300},{textureResolution:'512'},{textureResolution:'Auto'},{textureResolution:-1},{waterLevel:1.01},{waterLevel:'0.3'},{trees:'true'},{name:''},{name:'x'.repeat(81)},null,[]])
    assert.throws(()=>normalizeSettings({gameWorld:bad}),/Invalid Game World settings/);
  assert.equal('amplitude' in normalizeSettings({gameWorld:{...world,amplitude:42}}).gameWorld,false);
});

test('Settings and World ZIP use one editable world field contract and one project menu',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {renderWorldFields}=await import('../src/editor/export/world/world-fields.js');
  const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
  const menu=await read('src/editor/project/menu/project-menu.html');
  for(const id of ['export-portable-project','import-portable-project','portable-project-file','play-world-settings'])assert.ok(!menu.includes('id="'+id+'"'));
  for(const id of ['save-project','load-project','open-game-world','project-settings-action'])assert.ok(menu.includes('id="'+id+'"'));
  assert.match(menu,/id="project-file"[^>]+accept="\.json,\.zip/);
  const html=await read('src/editor/project/dialogs/settings/settings.html');
  const game=html.slice(html.indexOf('<section id="settings-panel-game"'),html.indexOf('<section id="settings-panel-hannes"'));
  assert.match(game,/id="show-game-nodes"/);assert.match(game,/id="game-world-fields"/);
  assert.equal(html.split('id="show-game-nodes"').length,2);
  const actions=await read('src/editor/project/project-actions.js');
  assert.match(actions,/projectAssetIds\(JSON\.parse\(content\)\)\.size/);
  assert.match(actions,/exportPortableProject\(content,db\)/);assert.match(actions,/importPortableProject\(new Uint8Array/);
  for(const file of ['play-world.js','export.js'])assert.match(await read('src/editor/export/world/'+file),/getProjectSettings\(\)\.gameWorld/);
  const {editorState}=await import('../src/editor/app/state.js');
  const previousPreview=editorState.snapshotPreview;
  const oldDocument=globalThis.document;
  const controls=[];
  const element=tag=>{const node={tag,children:[],value:'',checked:false,disabled:false,listeners:{},append(...children){this.children.push(...children);},addEventListener(type,fn){this.listeners[type]=fn;},checkValidity(){return this.type!=='number'||(this.value!==''&&Number.isFinite(Number(this.value))&&Number(this.value)>=Number(this.min)&&Number(this.value)<=Number(this.max));},reportValidity(){return this.checkValidity();}};if(tag==='input'||tag==='select')controls.push(node);return node;};
  globalThis.document={createElement:element,createTextNode:text=>text};
  try{
    const root=element('div');const model={name:'World 2',size:200,chunkGrid:4,textureResolution:512,waterLevel:null,trees:true};
    const editor=renderWorldFields(root,model,{settings:true});
    const [name,size,layout,texture,water,level,trees]=controls;
    assert.deepEqual(editor.read(),model);assert.equal(level.disabled,true);
    water.checked=true;water.listeners.change();level.value='.27';size.value='345.5';name.value='  Forest  ';layout.value='8';texture.value='256';trees.checked=false;
    assert.deepEqual(editor.read(),{name:'Forest',size:345.5,chunkGrid:8,textureResolution:256,waterLevel:.27,trees:false});
    size.value='5000';assert.equal(editor.read({report:false}),null);
    editor.reset(model);assert.deepEqual(editor.read(),model);assert.equal(level.disabled,true);
    const hint=root.children.find(c=>c.tag==='p');
    const option=value=>texture.children.find(c=>c.value===String(value));
    editorState.snapshotPreview={width:64,height:64,metadata:{sourceColorImage:{width:1,height:1,rgba:new Uint8Array(4)}}};
    layout.value='16';layout.listeners.change();
    assert.equal(editor.read().textureResolution,512); // Stored manual value survives layout changes.
    assert.match(hint.textContent,/too large.*Auto .*256/);
    texture.value='auto';texture.listeners.change();
    assert.equal(option(512).disabled,true);
    assert.match(option('auto').textContent,/256 px/);
    assert.equal(editor.read().textureResolution,'auto');
    layout.value='8';layout.listeners.change();
    assert.match(hint.textContent,/512 × 512/);
    assert.equal(option(512).disabled,false);
    editorState.snapshotPreview.metadata.lowPolyCells=4;
    texture.listeners.focus();
    assert.match(hint.textContent,/4 × 4 chunks.*1024 × 1024/);
    assert.equal(editor.read().textureResolution,'auto');
    editorState.snapshotPreview.metadata={};
    texture.listeners.focus();
    assert.match(hint.textContent,/No surface maps/);
    editorState.snapshotPreview=null;
    texture.listeners.focus();
    assert.match(hint.textContent,/estimate/);
    assert.equal(option(2048).disabled,false);
  }finally{editorState.snapshotPreview=previousPreview;if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;}
});

test('Game node visibility filters the shared creation catalog without changing existing worlds',async t=>{
  const {gameNodePreferences,showInNodeCatalog}=await import('../src/editor/graph/palette/game-node-preferences.js');
  const {availableDefinitions}=await import('../src/editor/graph/palette/node-catalog.js');
  const {listOperations,getOperation}=await import('../src/engine/nodes/registry.js');
  const {editorState:s}=await import('../src/editor/app/state.js');
  const saved=gameNodePreferences.enabled(), installed=gameNodePreferences.installed(), group=s.activeGroupId;
  gameNodePreferences.setInstalled(true);
  t.after(()=>{gameNodePreferences.setVisible(saved);gameNodePreferences.setInstalled(installed);s.activeGroupId=group;});
  const all=listOperations();
  assert.deepEqual(all.filter(d=>d.gameOnly===true).map(d=>d.type).sort(),['asset-placement','player-spawn','vegetation','water-body']);
  assert.equal(showInNodeCatalog({type:'future-game-node',gameOnly:true},false),false);
  const graph=make(['math-expression',{expression:'0.1+.2*x+.45*(smoothstep(.10,.12,max(abs(x-.25),abs(y-.5)))-smoothstep(.16,.18,max(abs(x-.25),abs(y-.5))))',resolution:128}],['water-body',{mode:'Automatic (all)',minArea:.1,points:[]}],['vegetation',{startArea:'Entire terrain',density:50}],output);
  const authored=JSON.stringify(graph);
  gameNodePreferences.setVisible(true);
  const before=run(graph);
  assert.ok(before.manifest.water_bodies.length>0);
  assert.equal(before.manifest.vegetation_zones.zones.length,1);
  s.activeGroupId=null;
  const types=availableDefinitions().map(d=>d.type);
  assert.ok(types.includes('vegetation')&&types.includes('water-body'));
  gameNodePreferences.setVisible(false);
  assert.deepEqual(availableDefinitions().map(d=>d.type),types.filter(type=>!['asset-placement','player-spawn','vegetation','water-body'].includes(type)));
  for(const type of ['building-pad','bridge-anchors','road-path','river-path','settlement','settlement-layout','exclusion-zone']){
    assert.ok(availableDefinitions().some(d=>d.type===type),type);
  }
  s.activeGroupId='test-group';
  assert.ok(!availableDefinitions().some(d=>d.gameOnly||d.type==='output'));
  assert.ok(getOperation('water-body')&&getOperation('vegetation'));
  const after=run(graph);
  assert.deepEqual(after.manifest,before.manifest);
  assert.deepEqual(after.terrain.data,before.terrain.data);
  assert.equal(JSON.stringify(graph),authored);
  gameNodePreferences.setVisible(true);
  s.activeGroupId=null;
  assert.deepEqual(availableDefinitions().map(d=>d.type),types);
});

test('Game node preference hides catalog search, categories, recent, favorites and port choices',async t=>{
  const {gameNodePreferences}=await import('../src/editor/graph/palette/game-node-preferences.js');
  const {fillNodeCategories}=await import('../src/editor/graph/palette/node-catalog.js');
  const {renderPortChoices}=await import('../src/editor/graph/context-menu/port-picker.js');
  const {editorState:s}=await import('../src/editor/app/state.js');
  const saved=gameNodePreferences.enabled(), installed=gameNodePreferences.installed(), state={graph:s.graph,activeGroupId:s.activeGroupId,libraryEntries:s.libraryEntries};
  gameNodePreferences.setInstalled(true);
  const globals=['document','localStorage'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
  t.after(()=>{
    Object.assign(s,state);
    gameNodePreferences.setVisible(saved);gameNodePreferences.setInstalled(installed);
    for(const [k,d] of globals){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}
  });
  const values=new Map([['hannes-recent',JSON.stringify(['water-body','vegetation','building-pad'])]]);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}});
  let doc;
  function element(tag){
    return {tag,children:[],dataset:{},style:{setProperty(){}},ownerDocument:doc,
      get firstElementChild(){return this.children[0];},
      append(...items){this.children.push(...items);},
      prepend(...items){this.children.unshift(...items);},
      replaceChildren(...items){this.children=items;},
      setAttribute(){},addEventListener(){},
      querySelectorAll(selector){return flatten(this).filter(e=>selector==='details.node-category'&&e.tag==='details'&&e.className==='node-category');}};
  }
  function flatten(root){return [root,...root.children.flatMap(flatten)];}
  doc={createElement:element,createElementNS:(_ns,tag)=>element(tag)};
  Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
  s.activeGroupId=null;s.libraryEntries=[];s.graph=make(base,output);
  const container=element('div');
  const favorites=new Set(['water-body','vegetation','building-pad']);
  const menu={favoriteTypes:favorites,toggleFavorite(){},closeContextMenu(){}};
  const check=(query)=>{fillNodeCategories(container,query,()=>({x:0,y:0}),menu);return flatten(container).map(e=>e.textContent).filter(Boolean);};
  gameNodePreferences.setVisible(true);
  assert.ok(check('').includes('Water Body'));
  assert.ok(check('vegetation').includes('Vegetation'));
  gameNodePreferences.setVisible(false);
  const hidden=check('');
  assert.ok(!hidden.includes('Water Body')&&!hidden.includes('Vegetation'));
  assert.ok(hidden.includes('Building Pad'));
  assert.ok(hidden.includes('Recent (1)')&&hidden.includes('Favorites (1)'));
  assert.deepEqual(check('water body'),['No matching nodes.']);
  assert.deepEqual(check('vegetation'),['No matching nodes.']);
  const port=element('div');
  const request={node:'n0',port:'heightmap',side:'output'};
  const choices=()=>{renderPortChoices(port,'',request,{x:0,y:0},()=>{});return flatten(port).map(e=>e.textContent).filter(Boolean);};
  assert.ok(!choices().includes('Water Body')&&!choices().includes('Vegetation'));
  assert.ok(choices().includes('Building Pad'));
  gameNodePreferences.setVisible(true);
  assert.ok(choices().includes('Water Body')&&choices().includes('Vegetation'));
  assert.ok(check('').includes('Recent (3)')&&check('').includes('Favorites (3)'));
  assert.equal(gameNodePreferences.visible(),true);
  gameNodePreferences.setInstalled(false);assert.ok(!choices().includes('Vegetation'));
});

test('Player Spawn is a validated non-destructive Game-only terrain node with Godot facing',async()=>{
  const {executeOperation,getOperation}=await import('../src/engine/nodes/registry.js');
  const {spawnDirection,spawnYawToward,playerSpawn}=await import('../src/engine/nodes/game-design/player-spawn/implementation.js');
  const {terrainTools,canEditWithoutOutput}=await import('../src/viewer/tool-context.js');
  const field={width:64,height:32,data:new Float32Array(64*32).fill(.42),metadata:{materialWeightMaps:[new Uint8Array(64*32)]}};
  assert.strictEqual(playerSpawn(field,{placed:true,x:.2,y:.6,yaw:90}),field);
  const output=executeOperation('player-spawn',{heightmap:field},{placed:true,x:.2,y:.6,yaw:90});
  assert.deepEqual(output,field);
  assert.equal(getOperation('player-spawn').gameOnly,true);
  for(const params of [{placed:1},{x:-.01},{x:NaN},{y:1.01},{yaw:181},{yaw:Infinity}]){
    assert.throws(()=>playerSpawn(field,params),/Invalid Player Spawn/);
  }
  for(const [yaw,dx,dy] of [[0,0,-1],[90,-1,0],[-90,1,0],[180,0,1]]){
    const direction=spawnDirection(yaw);
    assert.ok(Math.abs(direction.x-dx)<1e-8&&Math.abs(direction.y-dy)<1e-8);
    const actual=spawnYawToward({x:.5,y:.5},{x:.5+dx*.2,y:.5+dy*.2});
    assert.ok(Math.abs(actual-yaw)<1e-8||Math.abs(actual-yaw)===360);
  }
  assert.equal(spawnYawToward({x:.5,y:.5},{x:.5,y:.5}),null);
  const graph=make(base,['player-spawn'],['output']);
  assert.ok(canEditWithoutOutput(graph,graph.nodes[1]));
  assert.deepEqual(terrainTools(graph,'n2','n2').map(n=>n.type),['player-spawn']);
});

test('Player Spawn exports exact position and facing without altering GLB, preserving default and bypass',async()=>{
  const source=['math-expression',{expression:'0.4',resolution:128}];
  const spawn=['player-spawn',{placed:true,x:.75,y:.65,yaw:90}];
  const dry=run(make(source,output)), authored=run(make(source,spawn,output));
  assert.deepEqual(dry.manifest.spawn,[.5,.5]);
  assert.equal(dry.manifest.spawn_yaw,0);
  assert.equal(dry.manifest.auto_spawn_view,true);
  assert.equal(authored.manifest.auto_spawn_view,undefined);
  const centered=run(make(source,['player-spawn',{placed:true,x:.5,y:.5,yaw:0}],output));
  assert.equal(centered.manifest.spawn_yaw,0);
  assert.equal(centered.manifest.auto_spawn_view,undefined);
  assert.deepEqual(authored.manifest.spawn,[.75,.65]);
  assert.equal(authored.manifest.spawn_yaw,90);
  assert.deepEqual(authored.warnings,[]);
  assert.deepEqual(authored.terrain.data,dry.terrain.data);
  const bytes=await buildWorldZip(authored,options).arrayBuffer();
  const files=await readZipFiles(bytes);
  assert.deepEqual(files.get('terrain.glb'),terrainGlb(dry.terrain,{...options,collision:false}));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(files.get('world.json'))),authored.manifest);
  for(const inactive of [['player-spawn',{...spawn[1],placed:false}],[...spawn,{bypassed:true}]]){
    assert.deepEqual(run(make(source,inactive,output)).manifest,dry.manifest);
  }
  if(process.env.HANNES_PLAYER_SPAWN_FIXTURE)await writeFile(process.env.HANNES_PLAYER_SPAWN_FIXTURE,new Uint8Array(bytes));
});

test('Player Spawn follows coordinate-preserving filters, reports unsupported or disconnected markers and rejects ambiguity',()=>{
  const spawn=['player-spawn',{placed:true,x:.27,y:.62,yaw:-90}];
  const preserved=run(make(base,spawn,['gaussian-blur'],['stylized-material'],output));
  assert.deepEqual(preserved.manifest.spawn,[.27,.62]);
  assert.equal(preserved.manifest.spawn_yaw,-90);
  const warped=run(make(base,spawn,['spatial-transform'],output));
  assert.deepEqual(warped.manifest.spawn,[.5,.5]);
  assert.ok(warped.warnings.some(w=>w.includes('Player Spawn')&&w.includes('outside the supported terrain path')));
  const disconnected=make(base,output);
  disconnected.nodes.splice(1,0,{id:'unused-spawn',type:'player-spawn',title:'Camp entry',parameters:spawn[1]});
  const result=run(disconnected);
  assert.deepEqual(result.manifest.spawn,[.5,.5]);
  assert.ok(result.warnings.some(w=>w.includes('Camp entry')&&w.includes('not connected')));
  assert.throws(()=>run(make(base,spawn,spawn,output)),/Multiple Player Spawn nodes/);
});

test('Player Spawn maps painted tile coordinates and final-world spawn overrides repeated tile starts',()=>{
  const spawn=['player-spawn',{placed:true,x:.25,y:.75,yaw:-45}];
  const one=compose([base,spawn],[['1,0']]);
  const actual=evaluateWorld(planWorld(one),worldOptions);
  assert.deepEqual(actual.manifest.spawn,mapTile([.25,.75],1,0));
  assert.equal(actual.manifest.spawn_yaw,-45);
  const repeated=compose([base,spawn],[['1,0'],['0,1']]);
  assert.throws(()=>evaluateWorld(planWorld(repeated),worldOptions),/Multiple Player Spawns in painted World tiles/);
  const final=compose([base,spawn],[['1,0'],['0,1']],{tail:[['player-spawn',{placed:true,x:.6,y:.3,yaw:180}]]});
  const chosen=evaluateWorld(planWorld(final),worldOptions);
  assert.deepEqual(chosen.manifest.spawn,[.6,.3]);
  assert.equal(chosen.manifest.spawn_yaw,180);
  assert.ok(chosen.warnings.some(w=>w.includes('overrides spawn markers')));
});

test('Player Spawn round-trips project data and honors exposed group parameters',async()=>{
  const {serializeProject,parseProject}=await import('../src/editor/project/project.js');
  const {getOperation}=await import('../src/engine/nodes/registry.js');
  const spawn=['player-spawn',{placed:true,x:.22,y:.33,yaw:120}];
  const graph=make(base,spawn,output);
  for(const node of graph.nodes)node.parameters={...Object.fromEntries(getOperation(node.type).parameters.map(p=>[p.id,p.default])),...node.parameters};
  const text=serializeProject(graph,new Map(graph.nodes.map((n,i)=>[n.id,{x:i*200,y:0}])));
  const loaded=parseProject(text).graph;
  assert.deepEqual(loaded.nodes[1].parameters,graph.nodes[1].parameters);
  assert.deepEqual(run(loaded).manifest.spawn,[.22,.33]);
  const inner=make(base,spawn);
  const group={id:'land',...inner,inputs:[],outputs:[{id:'terrain',from:{node:'n1',output:'heightmap'}}],
    parameters:[{id:'facing',label:'Facing',type:'number',default:120,min:-180,max:180,to:{node:'n1',parameter:'yaw'}}]};
  const outer={nodes:[{id:'g',type:'group',groupId:'land',parameters:{facing:-90}},{id:'out',type:'output',parameters:{}}],
    connections:[{from:{node:'g',output:'terrain'},to:{node:'out',input:'heightmap'}}]};
  const exported=evaluateWorld(planNodeExport(outer,[group],'out'),options);
  assert.deepEqual(exported.manifest.spawn,[.22,.33]);
  assert.equal(exported.manifest.spawn_yaw,-90);
});

const assetPoints=[
  {x:.2,y:.2,yaw:45,scale:1.5},
  {x:.35,y:.4,yaw:-90,scale:.75},
  {x:.8,y:.7,yaw:0,scale:1.25},
  {x:.65,y:.25,yaw:135,scale:1}
];
const assetNode=['asset-placement',{points:assetPoints}];
test('Asset Anchors validates bounded spatial records and leaves terrain untouched',async()=>{
  const {assetPlacement}=await import('../src/engine/nodes/game-design/asset-placement/implementation.js');
  const {validAssetPoints}=await import('../src/engine/nodes/game-design/asset-placement/catalog.js');
  const field={width:4,height:3,data:new Float32Array(12),metadata:{test:true}};
  assert.strictEqual(assetPlacement(field,assetNode[1]),field);
  for(const a of [{asset:'res://bad.gd'},{asset:['crate']},{x:NaN},{y:2},{yaw:181},{scale:0},{scale:4.01},{path:'foo'}]){
    assert.equal(validAssetPoints([{...assetPoints[0],...a}]),false);
    assert.throws(()=>assetPlacement(field,{points:[{...assetPoints[0],...a}]}),/Invalid Asset Anchors/);
  }
  assert.equal(validAssetPoints(Array(65).fill(assetPoints[0])),false);
  const {assetDraft,drawAssetMarkers}=await import('../src/viewer/asset-placement.js');
  const initial={points:[]};
  const first=assetDraft({initial,kind:'place'},{x:.2,y:.3});
  const second=assetDraft({initial:first,kind:'place'},{x:.6,y:.7});
  assert.deepEqual(second.points,[{x:.2,y:.3,yaw:0,scale:1},{x:.6,y:.7,yaw:0,scale:1}]);
  const moved=assetDraft({initial:second,kind:'point',grip:{index:0}},{x:.25,y:.35});
  assert.deepEqual(moved.points[0],{...second.points[0],x:.25,y:.35});
  const turned=assetDraft({initial:moved,kind:'asset-direction',grip:{index:0}},{x:.15,y:.35});
  assert.equal(turned.points[0].yaw,90);
  assert.deepEqual(turned.points[1],second.points[1]);
  const handles=[],shapes=[];
  drawAssetMarkers(turned,0,field,(x,y)=>({x:x*400,y:y*400,inside:true}),(tag,attrs)=>shapes.push({tag,...attrs}),handles);
  assert.equal(handles.filter(h=>h.name==='point').length,2);
  assert.equal(handles.filter(h=>h.name==='asset-direction').length,1);
  assert.ok(shapes.some(s=>s.textContent==='Anchor 1'));
  assert.equal(assetDraft({initial:{...initial,points:Array(64).fill(assetPoints[0])},kind:'place'},{x:.7,y:.8}),null);

});
test('Asset Anchors exports four neutral spatial records and unchanged chunked GLB',async()=>{
  const source=['math-expression',{expression:'0.4',resolution:128}];
  const plain=run(make(source,output)), authored=run(make(source,assetNode,output));
  assert.deepEqual(authored.manifest.assets,assetPoints.map(a=>({center:[a.x,a.y],rotation:a.yaw,scale:a.scale})));
  assert.deepEqual(authored.terrain.data,plain.terrain.data);
  const bytes=await buildWorldZip(authored,options).arrayBuffer(),files=await readZipFiles(bytes);
  assert.deepEqual(files.get('terrain.glb'),terrainGlb(plain.terrain,{...options,collision:false}));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(files.get('world.json'))),authored.manifest);
  assert.deepEqual(run(make(source,['asset-placement',{points:[]}],output)).manifest,plain.manifest);
  assert.deepEqual(run(make(source,[...assetNode,{bypassed:true}],output)).manifest,plain.manifest);
  if(process.env.HANNES_ASSET_FIXTURE)await writeFile(process.env.HANNES_ASSET_FIXTURE,new Uint8Array(bytes));
});
test('Asset Anchors tile mapping preserves positions, rotations and metre scales',()=>{
  const graph=compose([base,assetNode],[['1,0'],['0,1']]);
  const actual=evaluateWorld(planWorld(graph),worldOptions);
  assert.equal(actual.manifest.assets.length,8);
  for(const [x,y] of [[1,0],[0,1]])for(const a of assetPoints){
    assert.ok(actual.manifest.assets.some(m=>!Object.hasOwn(m,"id")&&m.rotation===a.yaw&&m.scale===a.scale&&JSON.stringify(m.center)===JSON.stringify(mapTile([a.x,a.y],x,y))));
  }
});
test('Asset Anchors exports through height filters, reports unsupported paths and enforces world limit',()=>{
  assert.equal(run(make(base,assetNode,['gaussian-blur'],output)).manifest.assets.length,4);
  const warped=run(make(base,assetNode,['spatial-transform'],output));
  assert.equal(warped.manifest.assets,undefined);
  assert.ok(warped.warnings.some(w=>w.includes('Asset Anchors')&&w.includes('outside the supported terrain path')));
  const disconnected=make(base,output);
  disconnected.nodes.splice(1,0,{id:'unused',type:'asset-placement',title:'Camp props',parameters:assetNode[1]});
  assert.ok(run(disconnected).warnings.some(w=>w.includes('Camp props')&&w.includes('not connected')));
  const many=['asset-placement',{points:Array(64).fill(assetPoints[0])}];
  assert.throws(()=>run(make(base,many,many,many,many,assetNode,output)),/256 placed assets/);
});
test('Asset Anchors round-trips saved graphs and enforces runtime capability',async()=>{
  const {serializeProject,parseProject}=await import('../src/editor/project/project.js');
  const {getOperation}=await import('../src/engine/nodes/registry.js');
  const {requireWorldFeatures}=await import('../src/editor/export/world/game-runtime.js');
  const graph=make(base,assetNode,output);
  for(const node of graph.nodes)node.parameters={...Object.fromEntries(getOperation(node.type).parameters.map(p=>[p.id,p.default])),...node.parameters};
  const text=serializeProject(graph,new Map(graph.nodes.map((n,i)=>[n.id,{x:i*200,y:0}])));
  const loaded=parseProject(text).graph;
  assert.deepEqual(loaded.nodes[1].parameters,graph.nodes[1].parameters);
  assert.deepEqual(run(loaded).manifest.assets,run(graph).manifest.assets);
  assert.throws(()=>requireWorldFeatures({version:'0.10.1'},run(graph).manifest),/Install HANNES Game R16/);
  assert.doesNotThrow(()=>requireWorldFeatures({features:['asset-anchors-v1']},run(graph).manifest));
  assert.doesNotThrow(()=>requireWorldFeatures({},run(make(base,output)).manifest));
});

test('Studio exports placement metadata only and rejects old embedded model saves without mutation',async()=>{
  const {serializeProject,parseProject}=await import('../src/editor/project/project.js');
  const {getOperation}=await import('../src/engine/nodes/registry.js');
  const graph=make(base, ['asset-placement',{points:[{...assetPoints[0],asset:"pine"}]}],output);
  for(const node of graph.nodes)node.parameters={...Object.fromEntries(getOperation(node.type).parameters.map(p=>[p.id,p.default])),...node.parameters};
  const text=serializeProject(graph,new Map(graph.nodes.map((n,i)=>[n.id,{x:i*200,y:0}])));
  const loaded=parseProject(text);
  assert.equal(loaded.graph.nodes[1].parameters.points[0].asset,"pine");
  const actual=run(loaded.graph).manifest;
  assert.deepEqual(actual.assets,[{center:[.2,.2],rotation:45,scale:1.5}]);
  assert.equal(actual.models,undefined);
  const legacy=JSON.parse(text);legacy.assets["model-"+"a".repeat(64)]="mock";
  const old=JSON.stringify(legacy);
  assert.throws(()=>parseProject(old),/R13–R15 project contains GLB models/);
  assert.equal(JSON.stringify(legacy),old);
});

test('Play World follows the chosen root output and explains missing or incompatible terrain',async()=>{
  const {outputTargets,preferredOutput,playTarget}=await import('../src/editor/evaluation/output-target.js');
  const graph={nodes:[],connections:[]};
  const link=(to,input='heightmap')=>({from:{node:'source',output:'surface'},to:{node:to,input}});
  const targets=()=>outputTargets(graph);
  const target=(id,flags={})=>playTarget(targets(),id,{id,...flags});
  assert.equal(target(null).action,'add');
  assert.equal(playTarget([],null,null,true).action,'root');
  graph.nodes.push({id:'source',type:'group'},{id:'empty',type:'output',title:'Lake'},
    {id:'tiles',type:'seamless-terrain-output'},{id:'ready',type:'terrain-output-simple',title:'River'});
  graph.connections.push(link('empty','albedo'),link('tiles'),link('ready'));
  const [empty,tiles,river]=targets();
  assert.equal(preferredOutput(targets(),null,null,false).id,empty.id);
  assert.equal(preferredOutput(targets(),null,null,true).id,river.id);
  assert.equal(preferredOutput(targets(),tiles.id,tiles.node,true).id,river.id);
  assert.equal(preferredOutput(targets(),tiles.id,null,true).id,tiles.id);
  assert.equal(preferredOutput(targets(),empty.id,null,true).id,empty.id);
  assert.equal(target('empty').action,'switch');
  assert.match(target('empty').message,/Connect a heightmap to Lake/);
  assert.equal(target('tiles').id,river.id);
  assert.match(target('tiles').message,/Seamless/);
  assert.equal(target('ready').action,'play');
  assert.equal(playTarget(targets(),'ready',{id:'old'}).action,'wait');
  for(const key of ['failed','nonPlanar','script'])assert.equal(target('ready',{[key]:true}).action,'show');
  graph.nodes.push({id:'other',type:'terrain-output-material',title:'River'});
  graph.connections.push(link('other'));
  const snapshot=structuredClone(graph);
  assert.equal(target('tiles').action,'choose');
  assert.equal(target('other').id,'other');
  assert.equal(target('ready').label,'River (1)');
  assert.equal(target('other').label,'River (2)');
  assert.equal(preferredOutput(targets(),'other',null,true).id,'other');
  assert.deepEqual(graph,snapshot);
  graph.connections.length=1;
  assert.equal(target('ready').action,'show');
  graph.nodes=[tiles.node];
  assert.equal(target('tiles').action,'add');
});
