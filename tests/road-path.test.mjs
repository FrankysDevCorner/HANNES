import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { executeOperation, getOperation } from '../src/engine/nodes/registry.js';
import { evaluateGraph } from '../src/engine/core/graph.js';
import { serializeProject, parseProject } from '../src/editor/project/project.js';
import { makeSnapshot, encodeSnapshotProject, decodeSnapshotProject } from '../src/editor/project/snapshots.js';
import { exportPortableProject, importPortableProject } from '../src/editor/project/portable-project.js';
import { terrainGlb } from '../src/editor/export/godot/glb.js';
import { heightmapToRaw16, heightmapToPng16 } from '../src/editor/export/heightmaps/heightmap-16bit.js';

const ramp = (width=101, height=width) => ({ width, height,
  data: Float32Array.from({length:width*height}, (_,i)=>(i%width)/(width-1)) });
const pad = (heightmap, options={}) => executeOperation('building-pad', {heightmap}, {placed:true,...options});
const node = (id,type,extra={}) => ({id,type,parameters:{
  ...Object.fromEntries(getOperation(type).parameters.map(p=>[p.id,p.default])),...extra}});
const edge = (a,b) => ({from:{node:a,output:'heightmap'},to:{node:b,input:'heightmap'}});
import {expandGroups} from '../src/engine/groups/groups.js';
import {duplicateIndependentNodes} from '../src/editor/groups/group-instances.js';
import {makeLibraryEntry,validateLibraryEntry} from '../src/editor/library/library.js';
import {roadSpans} from '../src/engine/nodes/game-design/road-path/implementation.js';
import {authoringParameters} from '../src/editor/project/terrain-resolution.js';
const line=[{x:.5,y:0},{x:.5,y:1}];
const bend=[{x:0,y:.5},{x:.3,y:.1},{x:.7,y:.9},{x:1,y:.5}];
const road=(heightmap,options={})=>executeOperation('road-path',{heightmap},{points:line,...options});
function graph() {
  return {nodes:[node('n','noise',{resolution:128}),node('p','road-path',{points:structuredClone(bend)}),
    node('o','output')],connections:[edge('n','p'),edge('p','o')]};
}
test('Road starts empty and has independent point lists',()=>{
  const a=authoringParameters('road-path',256),b=authoringParameters('road-path',256);
  a.points.push({x:0,y:0});
  assert.equal(b.points.length,0);
  const input=ramp(),copy=structuredClone(input);
  for(const params of [a,b]) {
    const result=road(input,params);
    assert.deepEqual(result.heightmap.data,input.data);
    assert.notEqual(result.heightmap.data,input.data);
    assert.ok(result.mask.data.every(v=>v===0));
  }
  road(input);
  assert.deepEqual(input,copy);
});
test('Road respects full width, rectangular cells, smooth shoulders and hard edges',()=>{
  const input=ramp(201,101),i=50*201+100;
  const r=road(input,{width:10,shoulder:10});
  assert.equal(r.mask.data[i+5],1);
  assert.equal(r.heightmap.data[i+5],.5);
  assert.equal(r.mask.data[i+10],.5);
  assert.equal(r.mask.data[i+15],0);
  assert.equal(road(input,{width:10,shoulder:0}).mask.data[i+6],0);
  for(let k=1;k<=15;k++) assert.ok(r.mask.data[i+k]<=r.mask.data[i+k-1]);
});
test('Road samples the centreline or grades by distance and clamps signed offsets',()=>{
  const input=ramp();
  for(let i=0;i<input.data.length;i++) input.data[i]=(Math.floor(i/101)/100)**2;
  const i=50*101+50;
  assert.equal(road(input).heightmap.data[i],.25);
  assert.equal(road(input,{profile:'Grade between points'}).heightmap.data[i],.5);
  for(const offset of [-1,1]) assert.equal(road(input,{offset}).heightmap.data[i],offset===1?1:0);
});
test('Road interpolates bends, clips borders and supports a 64 point hairpin',()=>{
  const points=[{x:0,y:0},{x:0,y:.9},{x:.05,y:1},{x:.1,y:0}];
  const r=road(ramp(),{points});
  for(const {x,y} of points) assert.equal(r.mask.data[100*y*101+x*100],1);
  assert.equal(r.mask.data[100],0);
  assert.notDeepEqual(r.mask.data,road(ramp(),{points,shape:'Straight'}).mask.data);
  const many=Array.from({length:64},(_,i)=>({x:i/63,y:(i%2)*.9}));
  const spans=roadSpans(many,'Smooth',100,100);
  assert.ok(spans.every(s=>s.length<=65 && s.every(p=>p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100)));
  assert.ok(road(ramp(),{points:many}).heightmap.data.every(Number.isFinite));
});
test('Road preserves exact samples outside the mask at three deterministic resolutions',()=>{
  for(const n of [256,512,1024]) {
    const input=ramp(n),a=road(input,{points:bend});
    assert.deepEqual(a,road(input,{points:bend}));
    for(let i=0;i<n*n;i++) {
      const w=a.mask.data[i];
      if(!(w>=0 && w<=1)) assert.fail('Invalid mask');
      if(!w) assert.equal(a.heightmap.data[i],input.data[i]);
    }
  }
});
test('Road crossings blend different grades and stacked pads respect graph order',()=>{
  const input=ramp(),i=50*101+50;
  input.data.fill(0);
  input.data[100*101]=input.data[100]=1;
  const cross=road(input,{points:[{x:0,y:0},{x:1,y:1},{x:0,y:1},{x:1,y:0}],
    shape:'Straight',profile:'Grade between points'});
  assert.equal(cross.heightmap.data[i],.5);
  const site={target:'Manual',height:.75};
  assert.equal(pad(cross.heightmap,site).heightmap.data[i],.75);
  assert.equal(road(pad(input,site).heightmap,{offset:-.25}).heightmap.data[i],.5);
  assert.equal(cross.mask.data[i],1);
});
test('Road rejects invalid values at engine and project boundaries',()=>{
  const g=graph(),doc=JSON.parse(serializeProject(g,new Map(g.nodes.map((n,i)=>[n.id,{x:i*220,y:0}]))));
  for(const points of [null,{},[null],[{x:1,y:NaN}],[{x:-1,y:0}],[{x:0,y:1,z:0}],
    [line[0],line[0]],Array.from({length:65},(_,i)=>({x:i/64,y:0}))]) {
    assert.throws(()=>road(ramp(),{points}));
    doc.graph.nodes[1].parameters.points=points;
    assert.throws(()=>parseProject(JSON.stringify(doc)));
  }
  for(const args of [{width:0},{shoulder:-1},{shape:'Other'},{profile:'x'},{offset:Infinity}])
    assert.throws(()=>road(ramp(),args));
});
test('Road library groups deep copy geometry and reject point bindings',()=>{
  const group={id:'g',nodes:[graph().nodes[1]],connections:[],inputs:[],outputs:[{id:'terrain',type:'heightmap',from:{node:'p',output:'heightmap'}}],parameters:[]};
  const copy=duplicateIndependentNodes(group.nodes,[],()=> 'copy').copies[0];
  copy.parameters.points[0].x=.3;
  assert.equal(group.nodes[0].parameters.points[0].x,0);
  const entry=makeLibraryEntry('g',[group]);
  validateLibraryEntry(entry);
  const expanded=expandGroups({nodes:[{id:'a',type:'group',groupId:'g'}],connections:[]},[group]);
  expanded.nodes[0].parameters.points[0].x=.3;
  assert.equal(group.nodes[0].parameters.points[0].x,0);
  entry.groups[0].nodes[0].parameters.points=[null];
  assert.throws(()=>validateLibraryEntry(entry));
  group.parameters.push({id:'p',to:{node:'p',parameter:'points'}});
  assert.throws(()=>expandGroups({nodes:[],connections:[]},[group]));
});
test('Road cache invalidates edits and bypass clears only the mask',()=>{
  const g=graph(), opts={cache:new Map(),profile:true};
  const first=evaluateGraph(g,opts);
  assert.ok(evaluateGraph(g,opts).profile.cacheHits>=2);
  g.nodes[1].parameters.points[0].x=0.25;
  const edited=evaluateGraph(g,opts);
  assert.notDeepEqual(first.result.data,edited.result.data);
  assert.ok(edited.profile.cacheHits>0);
  g.nodes[1].bypassed=true;
  const bypass=evaluateGraph(g,opts);
  assert.deepEqual(bypass.result.data,bypass.nodeOutputs.get('n').get('heightmap').data);
  assert.ok(bypass.nodeOutputs.get('p').get('mask').data.every(v=>v===0));
});
test('Road survives format 3, snapshots, recovery codec and portable ZIP',async()=>{
  const g=graph(), text=serializeProject(g,new Map(g.nodes.map((n,i)=>[n.id,{x:i*220,y:0}])));
  assert.equal(JSON.parse(text).version,3);
  assert.deepEqual(parseProject(text).graph.nodes[1],g.nodes[1]);
  const saved=encodeSnapshotProject(text,[makeSnapshot(text,'Site')]);
  const decoded=decodeSnapshotProject(saved);
  assert.deepEqual(decoded.snapshots[0].project.graph.nodes[1],g.nodes[1]);
  const store={addPortable:async records=>assert.deepEqual(records,[])};
  const zip=await exportPortableProject(saved,store);
  const {loaded}=await importPortableProject(new Uint8Array(await zip.arrayBuffer()),store);
  assert.deepEqual(loaded.graph.nodes[1],g.nodes[1]);
});
test('Road reaches RAW16, PNG16 and GLB vertices',()=>{
  const {heightmap:h}=road(ramp(),{offset:0.25});
  const centre=50*101+50;
  assert.equal(Buffer.from(heightmapToRaw16(h)).readUInt16LE(centre*2),49151);
  const png=Buffer.from(heightmapToPng16(h));
  const rows=inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
  assert.equal(rows.readUInt16BE(50*203+101),49151);
  const glb=Buffer.from(terrainGlb(h));
  assert.equal(glb.toString('ascii',0,4),'glTF');
  const end=20+glb.readUInt32LE(12);
  const doc=JSON.parse(glb.toString('utf8',20,end));
  const pos=doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
  const start=end+8+doc.bufferViews[pos.bufferView].byteOffset;
  assert.equal(glb.readFloatLE(start+centre*12+4),10);
});

const river=(heightmap,p={})=>executeOperation('river-path',{heightmap},{points:line,...p});
const angular=(heightmap,p={})=>executeOperation('slope-mask',{heightmap},{units:'Degrees',...p}).data;
test('Angular slopes use world spacing at all four edges and resolutions',()=>{
  for(const n of [256,512,1024]){
    const h=ramp(n);
    h.data=h.data.map(v=>.1+.8*v);
    assert.ok(angular(h).every(v=>v===0));
    assert.ok(angular(h,{maxAngle:18}).every(v=>v===1));
    assert.ok(angular(h,{sizeX:200}).every(v=>v===1));
  }
  const h=ramp(13,27);
  h.data=h.data.map((v,i)=>Math.floor(i/13)/26);
  assert.ok(angular(h,{sizeY:200}).every(v=>v===1));
  assert.ok(angular(h,{sizeX:200}).every(v=>v===0));
  assert.ok(angular(h,{minAngle:30,maxAngle:0}).every(v=>v===0));
  assert.ok(angular(h,{maxAngle:20,softnessDeg:5}).every(v=>v>0 && v<1));
  assert.throws(()=>angular(h,{sizeX:0}),RangeError);
});
test('Format 3 still accepts historical relative slope parameters without rewriting',()=>{
  const g=graph(), parameters={low:.02,high:.23,feather:.05,strength:4};
  g.nodes[1]={id:'p',type:'slope-mask',parameters};
  const text=serializeProject(g,new Map(g.nodes.map((n,i)=>[n.id,{x:i*220,y:0}])));
  const loaded=parseProject(text).graph;
  assert.deepEqual(loaded.nodes[1].parameters,parameters);
  const old=evaluateGraph(loaded).result.data;
  loaded.nodes[1].parameters.units='Relative';
  assert.deepEqual(evaluateGraph(loaded).result.data,old);
});
test('River grade follows cumulative length through a U bend with unequal spans',()=>{
  const h=ramp(); h.data.fill(.8);
  const copy=structuredClone(h);
  const options={shape:'Straight',depth:.1,fall:.45,width:4,shoulder:4,
    points:[{x:0,y:.1},{x:.8,y:.1},{x:.8,y:.5},{x:.2,y:.5}]};
  const {heightmap,mask}=river(h,options);
  for(const [x,y,length] of [[0,10,0],[80,10,80],[80,50,120],[50,50,150],[20,50,180]])
    assert.ok(Math.abs(heightmap.data[y*101+x]-(.7-.45*length/180))<1e-6);
  assert.equal(mask.data[10*101+40],1);
  assert.equal(mask.data[14*101+40],.5);
  assert.equal(mask.data[16*101+40],0);
  assert.deepEqual(h,copy);
  assert.deepEqual(river(h,options),{heightmap,mask});
});
test('River cuts only and limits the drop on low ground',()=>{
  const h=ramp();h.data.fill(.6);h.data[50*101+50]=.15;
  const {heightmap,mask}=river(h,{fall:.5,depth:.1});
  assert.equal(mask.metadata.kind,'river-mask');
  assert.ok(heightmap.data.every((v,i)=>v>=0 && v<=h.data[i]));
  assert.ok(Math.abs(heightmap.data[50]-.1)<1e-6);
  assert.ok(heightmap.data[10100+50]<1e-6);
  for(let y=1;y<=100;y++) assert.ok(heightmap.data[y*101+50]<=heightmap.data[(y-1)*101+50]);
  assert.deepEqual(river(h,{points:[]}).heightmap.data,h.data);
  assert.throws(()=>river(h,{points:[line[0],line[0]]}),RangeError);
});
test('River survives snapshots, group expansion and terrain exports',()=>{
  const g=graph();g.nodes[1]=node('p','river-path',{points:bend});
  const text=serializeProject(g,new Map(g.nodes.map((n,i)=>[n.id,{x:i*220,y:0}])));
  assert.equal(JSON.parse(text).version,3);
  assert.deepEqual(decodeSnapshotProject(encodeSnapshotProject(text,[makeSnapshot(text,'River')])).snapshots[0].project.graph.nodes[1],g.nodes[1]);
  const expanded=expandGroups(g,[]);
  assert.notEqual(expanded.nodes[1].parameters.points,g.nodes[1].parameters.points);
  const h=ramp(); h.data.fill(.9);
  const bed=river(h,{depth:.1,fall:.1}).heightmap, i=50*101+50;
  assert.equal(Buffer.from(heightmapToRaw16(bed)).readUInt16LE(i*2),49151);
  const png=Buffer.from(heightmapToPng16(bed));
  assert.equal(inflateSync(png.subarray(41,41+png.readUInt32BE(33))).readUInt16BE(50*203+101),49151);
  const glb=Buffer.from(terrainGlb(bed)), end=20+glb.readUInt32LE(12);
  const doc=JSON.parse(glb.toString('utf8',20,end));
  const pos=doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
  assert.equal(glb.readFloatLE(end+8+doc.bufferViews[pos.bufferView].byteOffset+i*12+4),10);
});
