import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {executeOperation,getOperation} from '../src/engine/nodes/registry.js';
import {evaluateGraph} from '../src/engine/core/graph.js';
import {planNodeExport} from '../src/editor/export/packages/node-export-evaluation.js';
import {evaluateWorld,buildWorldZip} from '../src/editor/export/world/world-package.js';
import {terrainGlb} from '../src/editor/export/godot/glb.js';
import {readZipFiles} from '../src/editor/export/shared/zip-export.js';
import {toggleWaterBody} from '../src/engine/nodes/game-design/water-body/selection.js';
import {prepareWaterPreview} from '../src/editor/evaluation/previews/water-preview-data.js';
import {createWaterGroup,syncTerrainWater,disposeTerrainWater} from '../src/viewer/meshes/terrain-water.js';
import * as THREE from '../vendor/three-0.160.0/three.module.js';
function preview(graph,target,key='main') {
  const water=prepareWaterPreview(graph,{key,outputNodeId:target});
  const evaluation=evaluateGraph(graph,{outputNodeId:target,worldTileCapture:water.worldTileCapture});
  return {evaluation,result:water.finish(evaluation)};
}
function previewGeometry(field,amplitude) {
  const geometry=new THREE.PlaneGeometry(2,2,field.width-1,field.height-1);
  geometry.rotateX(-Math.PI/2);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=Math.min(field.width-1,Math.floor((positions.getX(i)+1)*.5*field.width));
    const z=Math.min(field.height-1,Math.floor((positions.getZ(i)+1)*.5*field.height));
    positions.setY(i,(field.data[z*field.width+x]-.5)*.8*amplitude);
  }
  return geometry;
}
const d1='max(abs(x-.25),abs(y-.5))',d2='max(abs(x-.75),abs(y-.5))';
const expression=`0.1+.2*x+.45*(smoothstep(.10,.12,${d1})-smoothstep(.16,.18,${d1}))+.55*(smoothstep(.10,.12,${d2})-smoothstep(.16,.18,${d2}))`;
const terrain=()=>executeOperation('math-expression',{},{resolution:128,expression});
const water=(h,p={})=>executeOperation('water-body',{heightmap:h},p);
const sum=h=>h.mask.data.reduce((x,y)=>x+y,0);
const sorted=r=>r.heightmap.metadata.waterBodies.slice().sort((a,b)=>a.center[0]-b.center[0]);
const options={size:100,amplitude:1,chunkGrid:8,name:'Two Lakes'};
const graph=(params={},river=false)=>{
  const nodes=[{id:'base',type:'math-expression',parameters:{resolution:128,expression}},
    ...(river?[{id:'river',type:'river-path',parameters:{points:[{x:.5,y:0},{x:.5,y:1}],width:3,shoulder:4,depth:.035,fall:.025}}]:[]),
    {id:'lake',type:'water-body',parameters:{points:[],...params}},{id:'out',type:'output',parameters:{}}];
  return {nodes,connections:nodes.slice(1).map((n,i)=>({from:{node:nodes[i].id,output:'heightmap'},to:{node:n.id,input:'heightmap'}}))};
};

test('Water Body detects independent spill elevations without modifying terrain',()=>{
  const h=terrain(),before=h.data.slice(),r=water(h,{fill:100}),b=sorted(r);
  assert.deepEqual(h.data,before);
  assert.equal(r.heightmap.data,h.data);
  assert.equal(b.length,2);
  assert.ok(b[0].level>.55&&b[0].level<.6);
  assert.ok(b[1].level>.75&&b[1].level<.8);
  assert.ok(b[0].level<b[1].level);
  assert.ok(sum(r)>0);
  assert.equal(r.mask.width,h.width);
  assert.ok(r.mask.data.every((v,i)=>!v||h.data[i]<Math.max(...b.map(x=>x.level))));
  assert.deepEqual(water(h,{fill:100}).heightmap.metadata.waterBodies,b.sort((a,b)=>b.area-a.area));
});

test('Water Body ignores open slopes and filters small or shallow basins',()=>{
  const slope=executeOperation('math-expression',{},{resolution:128,expression:'x'});
  assert.equal(water(slope).heightmap.metadata.waterBodies.length,0);
  const flat=executeOperation('math-expression',{},{resolution:128,expression:'0.3'});
  assert.equal(sum(water(flat)),0);
  const h=terrain();
  assert.equal(water(h,{minArea:10}).heightmap.metadata.waterBodies.length,0);
  assert.equal(water(h,{minDepth:.6}).heightmap.metadata.waterBodies.length,0);
  const lower=sorted(water(h,{fill:50})),full=sorted(water(h,{fill:100}));
  assert.equal(lower.length,2);
  assert.ok(lower.every((b,i)=>b.level<full[i].level));
});

test('Water Body selects individual basins using normalized pick points',()=>{
  const h=terrain();
  const none=water(h,{mode:'Automatic (selected)'});
  assert.equal(none.heightmap.metadata.waterCandidates.length,2);
  assert.equal(none.heightmap.metadata.waterBodies.length,0);
  assert.equal(sum(none),0);
  const selected=water(h,{mode:'Automatic (selected)',points:[{x:.75,y:.5}]});
  assert.equal(selected.heightmap.metadata.waterCandidates.length,2);
  assert.equal(selected.heightmap.metadata.waterBodies.length,1);
  assert.ok(selected.heightmap.metadata.waterBodies[0].center[0]>.5);
  assert.equal(selected.mask.data[Math.round(.5*127)*128+Math.round(.25*127)],0);
  assert.equal(selected.mask.data[Math.round(.5*127)*128+Math.round(.75*127)],1);
});

const outline=(x,y,a,b)=>[{x,y},{x:a,y},{x:a,y:b},{x,y:b}];
test('Water Body manual region automatically fills bounded natural depressions',async()=>{
  const h=terrain(),points=outline(.05,.25,.45,.75);
  const r=water(h,{mode:'Manual region',points});
  assert.equal(r.heightmap.metadata.waterBodies.length,1);
  const body=r.heightmap.metadata.waterBodies[0];
  assert.ok(body.level>.45&&body.level<.6);
  assert.ok(body.rects.every(([x,y,a,b])=>x>=.05&&y>=.25&&a<=.45&&b<=.75));
  assert.equal(water(h,{mode:'Manual region',points:points.slice(0,2)}).heightmap.metadata.waterBodies.length,0);
  const lower=water(h,{mode:'Manual region',points,fill:50}).heightmap.metadata.waterBodies[0];
  assert.ok(lower.level<body.level);
  const two=water(h,{mode:'Manual region',points:outline(.02,.2,.98,.8)});
  assert.equal(two.heightmap.metadata.waterBodies.length,2);
  assert.ok(Math.abs(two.heightmap.metadata.waterBodies[0].level-two.heightmap.metadata.waterBodies[1].level)>.1);
  if(process.env.HANNES_MANUAL_LAKES_FIXTURE) {
    const world=evaluateWorld(planNodeExport(graph({mode:'Manual region',points:outline(.02,.2,.98,.8)},true),[],'out'),options);
    assert.equal(world.manifest.water_bodies.length,2);
    assert.equal(world.manifest.rivers.length,1);
    const blob=buildWorldZip(world,options);
    await writeFile(process.env.HANNES_MANUAL_LAKES_FIXTURE,new Uint8Array(await blob.arrayBuffer()));
  }
  // R3 graphs can retain the legacy absolute level; it no longer influences fill.
  assert.deepEqual(water(h,{mode:'Manual region',points,level:4}).heightmap.metadata.waterBodies,r.heightmap.metadata.waterBodies);
});
test('Water Body manual region never floods flat terrain or an open hillside',()=>{
  const points=outline(.1,.1,.9,.9);
  for(const expression of ['0.08','0.001+.1*x','-.2+.01*y']) {
    const h=executeOperation('math-expression',{},{resolution:128,expression});
    const result=water(h,{mode:'Manual region',points,level:4});
    assert.equal(result.heightmap.metadata.waterBodies.length,0);
    assert.equal(sum(result),0);
  }
  // Old explicit-height implementation flooded this polygon far above its land.
  const g=graph({mode:'Manual region',points,level:4});
  g.nodes[0].parameters.expression='0.1+.1*x';
  const world=evaluateWorld(planNodeExport(g,[],'out'),options);
  assert.equal(world.manifest.water_bodies.length,0);
  assert.match(world.warnings.join(' '),/No natural basin detected/);
});
test('Water Body selection toggles off and clears duplicate picks in the same basin',()=>{
  const bodies=water(terrain(),{mode:'Automatic (selected)'}).heightmap.metadata.waterCandidates;
  let points=toggleWaterBody([],bodies[0]);
  assert.equal(points.length,1);
  points=toggleWaterBody(points,bodies[1]);
  assert.equal(points.length,2);
  points=toggleWaterBody([...points,points[0]],bodies[0]);
  assert.equal(points.length,1);
  points=toggleWaterBody(points,bodies[1]);
  assert.deepEqual(points,[]);
});
test('Water Body export recomputes water elevations after terrain height changes',()=>{
  const g=graph({mode:'Manual region',points:outline(.05,.25,.45,.75),fill:90});
  const first=evaluateWorld(planNodeExport(g,[],'out'),options);
  assert.equal(first.manifest.water_bodies.length,1);
  g.nodes.splice(2,0,{id:'lower',type:'transform',parameters:{scale:0.2,offset:0}});
  g.connections.splice(1,1,{from:{node:'lake',output:'heightmap'},to:{node:'lower',input:'heightmap'}},{from:{node:'lower',output:'heightmap'},to:{node:'out',input:'heightmap'}});
  const lowered=evaluateWorld(planNodeExport(g,[],'out'),options);
  assert.equal(lowered.manifest.water_bodies.length,1);
  assert.ok(lowered.manifest.water_bodies[0].level<first.manifest.water_bodies[0].level-5);
  assert.ok(lowered.manifest.water_bodies[0].level<Math.max(...lowered.terrain.data)*40-20);
});
test('Water Body bounds analysis resolution and preserves independent mask resolution',()=>{
  const h=executeOperation('math-expression',{},{resolution:512,expression});
  const r=water(h,{maskResolution:'128'});
  assert.deepEqual(r.heightmap.metadata.waterAnalysis,[256,256]);
  assert.equal(r.heightmap.width,512);
  assert.equal(r.mask.width,128);
  assert.equal(r.heightmap.metadata.waterBodies.length,2);
  assert.equal(getOperation('water-body').outputs[1].id,'mask');
  const g=graph();g.nodes.find(n=>n.id==='lake').bypassed=true;
  const evaluated=evaluateGraph(g,{outputNodeId:'out'});
  assert.equal(evaluated.nodeOutputs.get('lake').get('mask').data.some(v=>v!==0),false);
  assert.equal(evaluated.result.metadata?.waterBodies,undefined);
});

test('Water Body exports separate absolute elevations alongside a river and preserves GLB chunk grid',async()=>{
  const g=graph({fill:90},true),plan=planNodeExport(g,[],'out');
  const r=evaluateWorld(plan,options);
  assert.equal(r.manifest.water_bodies.length,2);
  assert.equal(r.manifest.rivers.length,1);
  assert.deepEqual(r.warnings,[]);
  assert.equal(r.manifest.water_level,undefined);
  const levels=r.manifest.water_bodies.map(b=>b.level).sort((a,b)=>a-b);
  assert.ok(levels[1]-levels[0]>4);
  const blob=buildWorldZip(r,options),bytes=await blob.arrayBuffer(),files=await readZipFiles(bytes);
  const manifest=JSON.parse(new TextDecoder().decode(files.get('world.json')));
  assert.deepEqual(manifest.water_bodies,r.manifest.water_bodies);
  const glb=files.get('terrain.glb'),view=new DataView(glb.buffer,glb.byteOffset,glb.byteLength);
  assert.equal(JSON.parse(new TextDecoder().decode(glb.subarray(20,20+view.getUint32(12,true)))).meshes.length,64);
  if(process.env.HANNES_LAKES_FIXTURE)await writeFile(process.env.HANNES_LAKES_FIXTURE,new Uint8Array(bytes));
});

test('Water Body World tiles remap independent footprints and keep global vertical scale',()=>{
  const g=graph({fill:100});
  g.nodes.splice(2,0,{id:'world',type:'world',parameters:{worldResolution:'256',worldGrid:'2',worldBlend:0,worldInputs:['source-1'],
    worldLayout:JSON.stringify({'1,0':{node:'lake',output:'heightmap'}})}});
  g.connections[1]={from:{node:'lake',output:'heightmap'},to:{node:'world',input:'source-1'}};
  g.connections.push({from:{node:'world',output:'heightmap'},to:{node:'out',input:'heightmap'}});
  const r=evaluateWorld(planNodeExport(g,[],'out'),{...options,size:200});
  assert.equal(r.manifest.water_bodies.length,2);
  assert.deepEqual(r.warnings,[]);
  assert.ok(r.manifest.water_bodies.every(b=>b.rects.every(([x,y,a,c])=>x>.5&&a<=1&&y>=0&&c<.5)));
  const plain=evaluateWorld(planNodeExport(graph({fill:100}),[],'out'),{...options,size:200});
  assert.deepEqual(r.manifest.water_bodies.map(b=>b.level),plain.manifest.water_bodies.map(b=>b.level));
});

test('Water preview follows the selected terrain lineage and all independent water nodes',()=>{
  const g=graph({mode:'Automatic (selected)',points:[{x:.25,y:.5}]},true);
  g.nodes.splice(3,0,{id:'lake2',type:'water-body',parameters:{mode:'Automatic (selected)',points:[{x:.75,y:.5}]}});
  g.connections.splice(2,1,{from:{node:'lake',output:'heightmap'},to:{node:'lake2',input:'heightmap'}},{from:{node:'lake2',output:'heightmap'},to:{node:'out',input:'heightmap'}});
  const p=planNodeExport(g,[],'out'),{result,evaluation}=preview(p.graph,p.refs[0].node);
  const data=result.metadata.waterPreview;
  assert.equal(data.bodies.length,2);
  assert.equal(data.rivers.length,1);
  assert.notEqual(result,evaluation.result);
  assert.equal(result.data,evaluation.result.data);
  assert.equal(evaluation.result.metadata.waterPreview,undefined);
  assert.deepEqual(terrainGlb(result,{size:100,chunkGrid:8,collision:false}),terrainGlb(evaluation.result,{size:100,chunkGrid:8,collision:false}));
  const exported=evaluateWorld(p,options);
  assert.deepEqual(data.bodies.map(b=>({level:(b.level-.5)*40,rects:b.rects})),exported.manifest.water_bodies);
  assert.ok(Math.abs(data.rivers[0].width-exported.manifest.rivers[0].width/100)<1e-10);
  // Bypass and mask outputs must not generate invisible legacy placement records.
  g.nodes.find(n=>n.id==='lake2').bypassed=true;
  const bypassed=preview(g,'out').result.metadata.waterPreview;
  assert.equal(bypassed.bodies.length,1);
  g.nodes.find(n=>n.id==='lake2').bypassed=false;
  g.connections.at(-1).from.output='mask';
  const m=preview(g,'out').result.metadata.waterPreview;
  assert.equal(m.bodies.length+m.rivers.length,0);
});
test('Water preview maps painted World tiles to the exported positions and levels',()=>{
  const g=graph({fill:100},true);
  g.nodes.splice(3,0,{id:'world',type:'world',parameters:{worldResolution:'256',worldGrid:'2',worldBlend:0,worldInputs:['source-1'],worldLayout:JSON.stringify({'1,0':{node:'lake',output:'heightmap'}})}});
  g.connections[2]={from:{node:'lake',output:'heightmap'},to:{node:'world',input:'source-1'}};
  g.connections.push({from:{node:'world',output:'heightmap'},to:{node:'out',input:'heightmap'}});
  const plan=planNodeExport(g,[],'out');
  const {result,evaluation}=preview(plan.graph,plan.refs[0].node);
  const data=result.metadata.waterPreview;
  assert.equal(data.bodies.length,2);
  assert.equal(data.rivers.length,1);
  assert.equal(result.data,evaluation.result.data);
  const e=evaluateWorld(plan,{...options,size:200});
  assert.deepEqual(data.bodies.map(b=>({level:(b.level-.5)*80,rects:b.rects})),e.manifest.water_bodies);
  assert.ok(Math.abs(data.rivers[0].width*200-e.manifest.rivers[0].width)<1e-8);
  assert.deepEqual(data.rivers[0].points[0],e.manifest.rivers[0].points[0]);
  assert.ok(data.bodies.every(b=>b.rects.every(([x,y,a,z])=>x>.5&&a<=1&&z<.5)));
  g.nodes.find(n=>n.id==='world').parameters.worldLayout=JSON.stringify({'1,0':{node:'base',output:'heightmap'}});
  g.connections[2].from.node='base';
  const dryPlan=planNodeExport(g,[],'out');
  assert.equal(prepareWaterPreview(dryPlan.graph,{key:'main',outputNodeId:dryPlan.refs[0].node}).worldTileCapture,undefined);
});
test('Water preview worker returns display records only for the main and local surface',async()=>{
  const old=globalThis.self,messages=[];
  globalThis.self={postMessage:m=>messages.push(m)};
  try {
    await import('../src/editor/evaluation/evaluation-worker.js');
    const g=graph({},true);
    await self.onmessage({data:{id:123,jobs:['main','pad','preview:lake'].map(key=>({key,graph:g,outputNodeId:'out'}))}});
    const result=messages.find(m=>m.id===123&&m.results)?.results;
    assert.equal(result.length,3);
    for(const job of result)assert.equal(job.error,undefined);
    assert.equal(result[0].result.metadata.waterPreview.bodies.length,2);
    assert.equal(result[1].result.metadata.waterPreview.rivers.length,1);
    assert.equal(result[2].result.metadata.waterPreview,undefined);
    assert.deepEqual(result[0].result.data,result[2].result.data);
  } finally {if(old===undefined)delete globalThis.self;else globalThis.self=old;}
});
test('Water preview meshes use exact height amplitude and terrain-depth-tested materials',()=>{
  const g=graph({},true),{result}=preview(g,'out');
  const terrain=previewGeometry(result,1);
  const group=createWaterGroup(result,1,terrain);
  assert.ok(group);
  assert.equal(group.children.filter(m=>m.name.startsWith('Lake')).length,2);
  assert.equal(group.children.filter(m=>m.name.startsWith('River')).length,1);
  for(const [i,body] of result.metadata.waterPreview.bodies.entries()){
    const positions=group.children[i].geometry.attributes.position;
    for(let j=0;j<positions.count;j++)assert.ok(Math.abs(positions.getY(j)-(body.level-.5)*.8)<1e-6);
  }
  for(const mesh of group.children){assert.equal(mesh.material.depthTest,true);assert.equal(mesh.material.transparent,true);}
  const highGeometry=previewGeometry(result,2),highGroup=createWaterGroup(result,2,highGeometry);
  for(let i=0;i<group.children.length;i++){
    const a=group.children[i].geometry.attributes.position,b=highGroup.children[i].geometry.attributes.position;
    assert.equal(a.count,b.count);
    for(let j=0;j<a.count;j++)assert.ok(Math.abs(a.getY(j)*2-b.getY(j))<1e-6);
  }
  terrain.dispose();highGeometry.dispose();
  for(const water of [group,highGroup]){water.children.forEach(m=>m.geometry.dispose());water.userData.waterMaterial.dispose();}
});
test('Water preview toggle and cleanup preserve the terrain mesh and ignore scalar and planet views',()=>{
  const {result}=preview(graph({},true),'out'),geometry=previewGeometry(result,1);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());
  const control={checked:true,disabled:true,parentElement:{}};
  const source=geometry.attributes.position.array.slice();
  syncTerrainWater(control,result,mesh,1);
  const group=mesh.userData.waterPreview;
  assert.ok(group&&group.visible&&!control.disabled&&!control.parentElement.hidden);
  control.checked=false;syncTerrainWater(control,result,mesh,1);
  assert.equal(mesh.userData.waterPreview,group);assert.equal(group.visible,false);
  control.checked=true;syncTerrainWater(control,result,mesh,1);
  assert.equal(group.visible,true);
  let disposed=0;
  group.children.forEach(m=>m.geometry.addEventListener('dispose',()=>disposed++));
  group.userData.waterMaterial.addEventListener('dispose',()=>disposed++);
  disposeTerrainWater(mesh);
  assert.equal(disposed,group.children.length+1);
  assert.equal(mesh.children.includes(group),false);
  assert.deepEqual(geometry.attributes.position.array,source);
  assert.equal(createWaterGroup({...result,metadata:{...result.metadata,spherical:true}},1,geometry),null);
  assert.equal(createWaterGroup({...result,metadata:{...result.metadata,fieldPainter:{mode:'mask'}}},1,geometry),null);
  syncTerrainWater(control,null,null,1);
  assert.equal(control.disabled,true);
  assert.equal(control.parentElement.hidden,true);
  mesh.material.dispose();geometry.dispose();
});

import {waterStatus} from '../src/engine/nodes/game-design/water-body/status.js';
test('Water Body region selects an entire natural lake even when the polygon is inside the basin',()=>{
  const h=terrain(),all=sorted(water(h));
  // The old region behaved like a new outlet and could not fill this flat,
  // small outline drawn entirely on the lake floor.
  const region=outline(.22,.47,.28,.53);
  const r=water(h,{mode:'Manual region',points:region});
  const bodies=sorted(r);
  assert.equal(bodies.length,1);
  assert.equal(bodies[0].level,all[0].level);
  assert.deepEqual(bodies[0].rects,all[0].rects);
  assert.ok(bodies[0].rects.some(([x,y,a,b])=>x<.22||a>.28||y<.47||b>.53));
  const two=water(h,{mode:'Manual region',points:outline(.22,.47,.78,.53)});
  assert.equal(two.heightmap.metadata.waterBodies.length,2);
  assert.deepEqual(sorted(two).map(b=>b.level),all.map(b=>b.level));
  const dry=water(h,{mode:'Manual region',points:outline(.48,.05,.52,.1)});
  assert.equal(dry.heightmap.metadata.waterBodies.length,0);
  assert.match(waterStatus(dry.heightmap.metadata).text,/No natural basin intersects/);
  const incomplete=water(h,{mode:'Manual region',points:region.slice(0,2)});
  assert.equal(incomplete.heightmap.metadata.waterBodies.length,0);
  assert.equal(incomplete.heightmap.metadata.waterCandidates.length,2);
  assert.match(waterStatus(incomplete.heightmap.metadata).text,/at least three points/);
});
test('Water Body explains no selection, filtered water, open terrain and lost picks in authoring and export',()=>{
  const h=terrain(),none=water(h,{mode:'Automatic (selected)'});
  assert.match(waterStatus(none.heightmap.metadata).text,/0 \/ 2.*Select a highlighted basin/);
  const filtered=water(h,{mode:'Automatic (selected)',minArea:100});
  assert.match(waterStatus(filtered.heightmap.metadata).text,/All basins excluded by filters/);
  const stale=water(h,{mode:'Automatic (selected)',points:[{x:.5,y:.1}]});
  assert.match(waterStatus(stale.heightmap.metadata).text,/Saved picks no longer match/);
  const slope=executeOperation('math-expression',{},{resolution:128,expression:'x'});
  assert.match(waterStatus(water(slope).heightmap.metadata).text,/No natural basin detected/);
  const noneExport=evaluateWorld(planNodeExport(graph({mode:'Automatic (selected)'}),[],'out'),options);
  assert.equal(noneExport.manifest.water_bodies.length,0);
  assert.match(noneExport.warnings.join(' '),/Select a highlighted basin/);
  const filteredExport=evaluateWorld(planNodeExport(graph({minArea:100}),[],'out'),options);
  assert.match(filteredExport.warnings.join(' '),/All basins excluded/);
  const g=graph();
  g.connections.splice(1,1,{from:{node:'base',output:'heightmap'},to:{node:'out',input:'heightmap'}});
  const disconnected=evaluateWorld(planNodeExport(g,[],'out'),options);
  assert.equal(disconnected.manifest.water_bodies.length,0);
  assert.match(disconnected.warnings.join(' '),/not connected to this Terrain Output/);
  const global=evaluateWorld(planNodeExport(graph(),[],'out'),{...options,waterLevel:1});
  assert.equal(global.manifest.water_bodies.length,2);
  assert.match(global.warnings.join(' '),/optional global water level/);
});
test('Water Body passes through coordinate-preserving terrain filters but not spatial warps',()=>{
  const g=graph({mode:'Manual region',points:outline(.22,.47,.78,.53)});
  g.nodes.splice(2,0,{id:'blur',type:'gaussian-blur',parameters:{}});
  g.connections.splice(1,1,{from:{node:'lake',output:'heightmap'},to:{node:'blur',input:'heightmap'}},{from:{node:'blur',output:'heightmap'},to:{node:'out',input:'heightmap'}});
  const plan=planNodeExport(g,[],'out'),world=evaluateWorld(plan,options);
  assert.equal(world.manifest.water_bodies.length,2);
  assert.deepEqual(world.warnings,[]);
  assert.deepEqual(preview(plan.graph,plan.refs[0].node).result.metadata.waterPreview.bodies.map(b=>({level:(b.level-.5)*40,rects:b.rects})),world.manifest.water_bodies);
  g.nodes[2].type='spatial-transform';
  const transformed=evaluateWorld(planNodeExport(g,[],'out'),options);
  assert.equal(transformed.manifest.water_bodies.length,0);
  assert.match(transformed.warnings.join(' '),/outside the supported terrain path/);
});
test('Water Body selected and narrow manual region exports preserve the same actual independent lake levels',async()=>{
  for(const [mode,points,fixture] of [
    ['Automatic (selected)',[{x:.25,y:.5},{x:.75,y:.5}],process.env.HANNES_SELECTED_LAKES_FIXTURE],
    ['Manual region',outline(.22,.47,.78,.53),process.env.HANNES_REGION_LAKES_FIXTURE]
  ]) {
    const g=graph({mode,points},true);
    const plan=planNodeExport(g,[],'out');
    const r=evaluateWorld(plan,options);
    assert.deepEqual(r.warnings,[]);
    assert.equal(r.manifest.water_bodies.length,2);
    assert.equal(r.manifest.rivers.length,1);
    assert.equal(r.manifest.water_level,undefined);
    assert.deepEqual(preview(plan.graph,plan.refs[0].node).result.metadata.waterPreview.bodies.map(b=>({level:(b.level-.5)*40,rects:b.rects})),r.manifest.water_bodies);
    const blob=buildWorldZip(r,options),bytes=await blob.arrayBuffer(),files=await readZipFiles(bytes);
    assert.deepEqual(JSON.parse(new TextDecoder().decode(files.get('world.json'))).water_bodies,r.manifest.water_bodies);
    if(fixture)await writeFile(fixture,new Uint8Array(bytes));
  }
});

test('Manual region keeps its displayed reference while basin selection is recalculating',async()=>{
  const {manualRegionSurface}=await import('../src/viewer/manual-region-surface.js');
  const node={type:'water-body',parameters:{mode:'Manual region'}};
  const field={metadata:{}},mesh={userData:{}},view={heightmap:field,mesh};
  assert.equal(manualRegionSurface(null,node,null,view),null);
  const surface=manualRegionSurface(null,node,{node},view);
  assert.equal(surface.field,field);
  assert.equal(manualRegionSurface(surface,node,null,view),surface);
  // A geometry rebuild at the same field (e.g. amplitude) is still a valid reference.
  assert.equal(manualRegionSurface(surface,node,null,{...view,mesh:{userData:{}}}),surface);
  assert.equal(manualRegionSurface(surface,node,null,{...view,heightmap:{metadata:{}}}),null);
  assert.equal(manualRegionSurface(surface,node,null,{...view,mesh:null}),null);
  assert.equal(manualRegionSurface(surface,{...node},null,view),null);
  assert.equal(manualRegionSurface(surface,node,{node},{...view,heightmap:{metadata:{spherical:true}}}),null);
  node.parameters.mode='Automatic (selected)';
  assert.equal(manualRegionSurface(surface,node,{node},view),null);
});

test('Manual region point gestures create numbered grips, move and extend the same polygon',async()=>{
  const {roadDraft,drawPlacementPoints}=await import('../src/viewer/road-path.js');
  const node={type:'water-body',parameters:{mode:'Manual region',points:[]}};
  const {terrainPoint}=await import('../src/viewer/sculpt-brush.js');
  const {view}=await import('../src/viewer/state.js');
  const {terrainSurfaceSampler}=await import('../src/viewer/meshes/terrain-water.js');
  const field=terrain();
  const geometry=previewGeometry(field,1);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());
  const camera=new THREE.OrthographicCamera(-1.3,1.3,1.3,-1.3,.01,100);
  camera.position.set(0,4,.001);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld(true);
  mesh.updateMatrixWorld(true);
  const sampler=terrainSurfaceSampler(geometry);
  const previous={...view};
  const rect={left:10,top:20,width:400,height:400};
  Object.assign(view,{camera,mesh,heightmap:field,renderer:{domElement:{getBoundingClientRect:()=>rect}}});
  function project(x,y) {
    const q=new THREE.Vector3(x*2-1,sampler(x,y),y*2-1).applyMatrix4(mesh.matrixWorld).project(camera);
    return {x:(q.x+1)*200,y:(1-q.y)*200,inside:Math.abs(q.z)<=1};
  }
  function pick(x,y) {
    const q=project(x,y),point=terrainPoint({clientX:q.x+rect.left,clientY:q.y+rect.top});
    assert.ok(point);
    assert.ok(Math.abs(point.x-x)<1e-5 && Math.abs(point.y-y)<1e-5, JSON.stringify({x,y,point}));
    return {x:Math.round(point.x*1e5)/1e5,y:Math.round(point.y*1e5)/1e5};
  }
  const add=point=>node.parameters=roadDraft({node,initial:node.parameters,kind:'place'},pick(point.x,point.y));
  const draw=()=>{
    const handles=[],shapes=[];
    drawPlacementPoints(node,node.parameters,field,project,
      (tag,attrs)=>shapes.push({tag,...attrs}),handles);
    return {handles,shapes};
  };
  try {
    add({x:.2,y:.3});
    add({x:.4,y:.3});
    assert.equal(draw().handles.length,2); // No insert handles before the triangle closes.
    add({x:.4,y:.6});
    const first=draw();
    assert.equal(first.handles.filter(h=>h.name==='point').length,3);
    assert.deepEqual(first.shapes.filter(s=>s.tag==='text').map(x=>x.textContent),['1','2','3']);
    const grip=first.handles.find(h=>h.name==='point'&&h.index===0);
    node.parameters=roadDraft({node,initial:node.parameters,kind:'point',grip},pick(.06,.32));
    assert.equal(node.parameters.points.length,3);
    assert.deepEqual(node.parameters.points[0],{x:.06,y:.32});
    assert.equal(roadDraft({node,initial:node.parameters,kind:'place'},node.parameters.points.at(-1)),null);
    add({x:.06,y:.6});
    assert.equal(draw().handles.filter(h=>h.name==='point').length,4);
  } finally {
    Object.assign(view,previous);
    geometry.dispose();mesh.material.dispose();
  }
});
