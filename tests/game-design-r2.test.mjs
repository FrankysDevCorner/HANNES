import test from 'node:test';
import assert from 'node:assert/strict';
import { executeOperation, getOperation } from '../src/engine/nodes/registry.js';
import { evaluateGraph } from '../src/engine/core/graph.js';
import { expandGroups } from '../src/engine/groups/groups.js';
import { serializeProject, parseProject } from '../src/editor/project/project.js';
import { terrainTools } from '../src/viewer/tool-context.js';

const raster=(width=101,height=width,fn=()=>.4)=>({width,height,data:Float32Array.from({length:width*height},(_,i)=>fn(i%width,Math.floor(i/width))),metadata:{}});
const rect=[{x:.1,y:.1},{x:.9,y:.1},{x:.9,y:.9},{x:.1,y:.9}];
const endpoints=[{x:.25,y:.5},{x:.75,y:.5}];
const run=(type,field,params)=>executeOperation(type,{heightmap:field},params);
const at=(field,x,y)=>field.data[y*field.width+x];
const defaults=type=>Object.fromEntries(getOperation(type).parameters.map(p=>[p.id,p.default]));
const nodesFor=(type,points)=>[
  {id:'n',type:'noise',parameters:{...defaults('noise'),resolution:128}},
  {id:'p',type,parameters:{...defaults(type),points,maskResolution:'128'}},
  {id:'o',type:'output',parameters:defaults('output')}
];
const graphFor=(type,points,port='mask')=>({nodes:nodesFor(type,points),connections:[
  {from:{node:'n',output:'heightmap'},to:{node:'p',input:'heightmap'}},
  {from:{node:'p',output:port},to:{node:'o',input:'heightmap'}}]});

test('Exclusion Zone yields complementary masks and preserves the reference field',()=>{
  const field=raster(101,81,(x,y)=>(x+y)/200),before=field.data.slice();
  const {mask,allowed}=run('exclusion-zone',field,{points:rect});
  assert.equal(at(mask,50,40),1);assert.equal(at(mask,0,0),0);
  assert.ok(mask.data.every((v,i)=>v+allowed.data[i]===1));
  assert.deepEqual(field.data,before);
  const empty=run('exclusion-zone',field,{points:rect.slice(0,2)});
  assert.ok(empty.mask.data.every(v=>v===0));assert.ok(empty.allowed.data.every(v=>v===1));
  const all=run('exclusion-zone',field,{points:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}]});
  assert.ok(all.mask.data.every(v=>v===1));
});
test('Exclusion Zone resizes both masks together on a rectangular terrain',()=>{
  const {mask,allowed}=run('exclusion-zone',raster(256,128),{points:rect,maskResolution:'128'});
  assert.deepEqual([mask.width,mask.height,allowed.width,allowed.height],[128,64,128,64]);
  assert.ok(mask.data.every((v,i)=>Math.abs(v+allowed.data[i]-1)<1e-6));
});
test('Bridge Anchors share elevation without changing the valley or source',()=>{
  const field=raster(101,101,(x)=>x/100),before=field.data.slice();
  const {heightmap,mask}=run('bridge-anchors',field,{points:endpoints,maskResolution:'128'});
  assert.equal(at(heightmap,25,50),.75);assert.equal(at(heightmap,75,50),.75);
  assert.equal(at(heightmap,50,50),at(field,50,50));
  assert.deepEqual(field.data,before);assert.equal(mask.width,128);
  assert.equal(heightmap.width,101);assert.equal(heightmap.metadata.bridgePads.length,2);
  const follow=run('bridge-anchors',field,{points:endpoints,target:'Follow terrain'});
  assert.equal(at(follow.heightmap,25,50),.25);
  assert.equal(at(follow.heightmap,75,50),.75);
});
test('Bridge Anchors do not fill a short span and reject extra points',()=>{
  const field=raster();
  for(const points of [[],[endpoints[0]],[{x:.4,y:.5},{x:.41,y:.5}]]){
    const r=run('bridge-anchors',field,{points});
    assert.deepEqual(r.heightmap.data,field.data);assert.ok(r.mask.data.every(v=>!v));
  }
  assert.throws(()=>run('bridge-anchors',field,{points:rect}),/points/);
});
test('Settlement respects region, spacing, seed and input resolution',()=>{
  const field=raster(201,151,(x,y)=>.4+x*.0001+y*.0001),before=field.data.slice();
  const p={points:rect,count:8,maxSlope:45,seed:42,maskResolution:'128'};
  const a=run('settlement',field,p),b=run('settlement',field,p);
  assert.deepEqual(a.heightmap,b.heightmap);
  assert.equal(a.heightmap.metadata.settlementPads.length,8);
  assert.notDeepEqual(a.heightmap.metadata.settlementPads,run('settlement',field,{...p,seed:43}).heightmap.metadata.settlementPads);
  assert.equal(a.heightmap.width,201);assert.equal(a.heightmap.height,151);
  assert.deepEqual([a.mask.width,a.mask.height],[128,96]);assert.deepEqual(field.data,before);
  const native=run('settlement',field,{...p,maskResolution:'Input'});
  const region=run('exclusion-zone',field,{points:rect}).mask;
  assert.ok(native.mask.data.every((v,i)=>!v||region.data[i]===1));
  assert.ok(native.heightmap.data.every((v,i)=>native.mask.data[i]!==0||v===field.data[i]));
  const pads=native.heightmap.metadata.settlementPads;
  for(const [i,pad] of pads.entries()) for(const other of pads.slice(i+1)){
    const dx=Math.abs(pad.x-other.x)*200/150*100,dy=Math.abs(pad.y-other.y)*100;
    assert.ok(dx>=8+2+3-1e-7||dy>=6+2+3-1e-7);
  }
  for(const pad of pads){
    const x=Math.round(pad.x*200),y=Math.round(pad.y*150);
    assert.ok(Math.abs(at(native.heightmap,x,y)-pad.height)<1e-6);
  }
});
test('Settlement rejects steep or unfinished regions without modifying terrain',()=>{
  assert.equal(defaults('settlement').maxSlope,30);
  const steep=raster(101,101,x=>x/100);
  for(const params of [{points:rect,maxSlope:5},{points:rect.slice(0,2)},{points:rect,width:50,length:50,transition:10,maxSlope:0}]){
    const r=run('settlement',steep,params);
    assert.equal(r.heightmap.metadata.settlementPads.length,0);
    assert.deepEqual(r.heightmap.data,steep.data);assert.ok(r.mask.data.every(v=>!v));
  }
  assert.throws(()=>run('settlement',steep,{points:rect,count:33}),/count/);
});
test('Game Design R2 points and masks survive project round trips and bypass',()=>{
  for(const [type,points] of [['exclusion-zone',rect],['bridge-anchors',endpoints],['settlement',rect]]){
    const g=graphFor(type,points),positions=new Map(g.nodes.map((n,i)=>[n.id,{x:i*200,y:0}]));
    const loaded=parseProject(serializeProject(g,positions)).graph;
    assert.deepEqual(loaded.nodes[1].parameters.points,points);
    const evaluated=evaluateGraph(loaded,{outputNodeId:'o',profile:true});
    assert.ok(evaluated.result);
    if(type==='settlement'){
      const status=evaluated.profile.timings.find(r=>r.id==='p').settlementStatus;
      assert.deepEqual(status,{placed:evaluated.nodeOutputs.get('p').get('heightmap').metadata.settlementPads.length,requested:8});
    }
    loaded.nodes[1].bypassed=true;
    const r=evaluateGraph(loaded,{outputNodeId:'o'});
    assert.ok(r.result.data.every(v=>v===0),type);
    if(type==='exclusion-zone'){
      loaded.connections[1].from.output='allowed';
      assert.ok(evaluateGraph(loaded,{outputNodeId:'o'}).result.data.every(v=>v===1));
    }
  }
});
test('Game Design R2 placement participates in groups and mask-only tool context',()=>{
  for(const [type,points] of [['exclusion-zone',rect],['bridge-anchors',endpoints],['settlement',rect]]){
    const g=graphFor(type,points);
    assert.deepEqual(terrainTools({nodes:g.nodes.slice(0,2),connections:g.connections.slice(0,1)},'p',null).map(n=>n.id),['p']);
    const template={id:'g',nodes:[g.nodes[1]],connections:[],inputs:[{id:'terrain',to:{node:'p',input:'heightmap'}}],outputs:[{id:'mask',from:{node:'p',output:'mask'}}]};
    const root={nodes:[g.nodes[0],{id:'i',type:'group',groupId:'g',parameters:{}},g.nodes[2]],connections:[
      {from:{node:'n',output:'heightmap'},to:{node:'i',input:'terrain'}},
      {from:{node:'i',output:'mask'},to:{node:'o',input:'heightmap'}}]};
    const expanded=expandGroups(root,[template]);
    assert.deepEqual(expanded.nodes.find(n=>n.type===type).parameters.points,points);
    assert.ok(evaluateGraph(expanded,{outputNodeId:'o'}).result);
  }
});
