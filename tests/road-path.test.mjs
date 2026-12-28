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

import * as THREE from '../vendor/three-0.160.0/three.module.js';
import {projectedTerrainBoundary,snapProjectedBoundary,snapPathEdge,pathSnapReference,snapsToTerrainEdge} from '../src/viewer/path-edge-snap.js';
import {riverRecord} from '../src/editor/export/world/water.js';
import {riverGeometry,terrainSurfaceSampler} from '../src/viewer/meshes/terrain-water.js';
import {evaluateWorld,buildWorldZip} from '../src/editor/export/world/world-package.js';
import {planNodeExport} from '../src/editor/export/packages/node-export-evaluation.js';
import {writeFile} from 'node:fs/promises';

function snapTerrain(tilt=true) {
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2,8,6).rotateX(-Math.PI/2));
  if(tilt) {
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setY(i,.09*pos.getX(i)+.15*pos.getZ(i));
    mesh.rotation.y=.27;
    mesh.position.set(.13,-.04,.21);
  }
  const viewport={width:1000,height:700};
  const camera=new THREE.PerspectiveCamera(50,viewport.width/viewport.height,.1,100);
  camera.position.set(1.7,3,3);
  camera.lookAt(mesh.position);
  return {mesh,camera,viewport};
}
const outside=(a,b)=>({x:b.x+.3*(b.x-a.x),y:b.y+.3*(b.y-a.y)});
const sameUV=(p,expected)=>{
  assert.ok(p);
  assert.ok(Math.abs(p.x-expected.x)<1e-6&&Math.abs(p.y-expected.y)<1e-6,JSON.stringify({p,expected}));
};

test('Path edge snapping intersects the perspective terrain perimeter and preserves the intended exit',()=>{
  const {mesh,camera,viewport}=snapTerrain();
  const boundary=projectedTerrainBoundary(mesh,camera,viewport);
  assert.equal(boundary.edges.length,28);
  for(const [a,b] of [
    [{x:.4,y:.37},{x:1,y:.37}],
    [{x:.6,y:.22},{x:0,y:.22}],
    [{x:.29,y:.6},{x:.29,y:0}],
    [{x:.67,y:.4},{x:.67,y:1}],
    [{x:.5,y:.5},{x:1,y:1}]
  ]) {
    const pointer=outside(boundary.project(a),boundary.project(b));
    sameUV(snapPathEdge(mesh,camera,viewport,pointer,a),b);
  }
  mesh.userData.planetMaterial=true;
  assert.equal(snapPathEdge(mesh,camera,viewport,{x:10,y:10},null),null);
});

test('Path edge snapping uses a perspective-correct nearest edge and only path tools opt in',()=>{
  const edges=[[{x:0,y:0,w:1,u:0,v:0},{x:100,y:0,w:2,u:1,v:0}]];
  sameUV(snapProjectedBoundary(edges,{x:50,y:-40}),{x:1/3,y:0});
  sameUV(snapProjectedBoundary(edges,{x:50,y:-40},{x:50,y:40}),{x:1/3,y:0});
  sameUV(snapProjectedBoundary(edges,{x:50,y:-40},{x:0,y:0}),{x:1/3,y:0});
  sameUV(snapProjectedBoundary(edges,{x:120,y:-40}),{x:1,y:0});
  assert.equal(snapProjectedBoundary([],{x:50,y:0}),null);
  assert.equal(snapProjectedBoundary(edges,{x:NaN,y:0}),null);
  const pts=[{x:0,y:.5},{x:.4,y:.2},{x:1,y:.5}];
  assert.equal(pathSnapReference([],'place',null),null);
  assert.equal(pathSnapReference(pts,'place',null),pts[2]);
  assert.equal(pathSnapReference(pts,'point',{index:0}),pts[1]);
  assert.equal(pathSnapReference(pts,'point',{index:2}),pts[1]);
  assert.equal(pathSnapReference(pts,'point',{index:1}),pts[1]);
  assert.equal(pathSnapReference(pts,'insert',{point:pts[1]}),pts[1]);
  for(const kind of ['road-path','river-path','building-pad','spline','bridge-anchors','water-body','settlement'])
    assert.equal(snapsToTerrainEdge(kind),['road-path','river-path'].includes(kind));
});

test('Snapped road and river endpoints remain on the terrain and reach the exported boundary',async()=>{
  const {mesh,camera,viewport}=snapTerrain(false);
  const boundary=projectedTerrainBoundary(mesh,camera,viewport);
  const mid={x:.5,y:.5};
  const points=[{x:.5,y:0},{x:.5,y:1}].map(b=>{
    const p=snapPathEdge(mesh,camera,viewport,outside(boundary.project(mid),boundary.project(b)),mid);
    sameUV(p,b);
    return {x:Math.round(p.x*1e5)/1e5,y:Math.round(p.y*1e5)/1e5};
  });
  assert.deepEqual(points,line);
  for(const kind of ['road-path','river-path']){
    const base=ramp(101);
    base.data.fill(.5);
    const result=executeOperation(kind,{heightmap:base},{points,width:5,shoulder:4,...(kind==='river-path'?{depth:.03,fall:.01}:{})});
    assert.equal(result.mask.data[50],1);
    assert.equal(result.mask.data[101*100+50],1);
  }
  const nodes=[node('n','math-expression',{expression:'0.3',resolution:128}),
    node('r','river-path',{points,width:5,shoulder:4,depth:.03,fall:.01}),node('o','output')];
  const options={size:100,amplitude:1,chunkGrid:8,name:'Snapped River'};
  const world=evaluateWorld(planNodeExport({nodes,connections:[edge('n','r'),edge('r','o')]},[],'o'),options);
  const river=world.manifest.rivers[0];
  assert.deepEqual(river.points[0],[.5,0]);
  assert.deepEqual(river.points.at(-1),[.5,1]);
  assert.ok(river.points.every(p=>p.every(v=>v>=0&&v<=1)));
  const result=executeOperation('river-path',{heightmap:{width:101,height:101,data:new Float32Array(101*101).fill(.3)}},nodes[1].parameters).heightmap;
  const g=new THREE.PlaneGeometry(2,2,100,100).rotateX(-Math.PI/2);
  for(let i=0;i<g.attributes.position.count;i++)g.attributes.position.setY(i,result.data[i]);
  const normalized=riverRecord(result,nodes[1].parameters,1,1);
  const water=riverGeometry({...normalized,depth:.03},1,terrainSurfaceSampler(g));
  assert.ok(water);
  const pos=water.attributes.position;
  let start=false,end=false;
  for(let i=0;i<pos.count;i++){
    assert.ok(Math.abs(pos.getX(i))<=1&&Math.abs(pos.getZ(i))<=1&&Number.isFinite(pos.getY(i)));
    start ||= pos.getZ(i)===-1;
    end ||= pos.getZ(i)===1;
  }
  assert.ok(start&&end);
  if(process.env.HANNES_SNAPPED_RIVER_FIXTURE)await writeFile(process.env.HANNES_SNAPPED_RIVER_FIXTURE,new Uint8Array(await buildWorldZip(world,options).arrayBuffer()));
});

import {edgeExtension} from '../src/engine/nodes/game-design/road-path/edge-extension.js';
const diagonal=[{x:0,y:.25},{x:.75,y:1}];
const diagonalParams={shape:'Straight',width:8,shoulder:8,depth:.06,fall:0,points:diagonal};
const flatField=(n=401)=>({width:n,height:n,data:new Float32Array(n*n).fill(.5)});
function assertEdgeCoverage(geometry,axis,bound,center,half) {
  const pos=geometry.attributes.position,index=geometry.index.array,other=axis===0?2:0;
  const at=(i,axis)=>axis===0?pos.getX(i):pos.getZ(i);
  const intervals=[];
  for(let i=0;i<index.length;i+=3) {
    const triangle=[index[i],index[i+1],index[i+2]];
    for(let j=0;j<3;j++) {
      const a=triangle[j],b=triangle[(j+1)%3];
      if(Math.abs(at(a,axis)-bound)<1e-6&&Math.abs(at(b,axis)-bound)<1e-6)
        intervals.push([Math.min(at(a,other),at(b,other)),Math.max(at(a,other),at(b,other))]);
    }
  }
  intervals.sort((a,b)=>a[0]-b[0]);
  let cursor=center-half;
  for(const [a,b] of intervals)if(a<=cursor+1e-5)cursor=Math.max(cursor,b);
  assert.ok(cursor>=center+half-1e-5,JSON.stringify({axis,bound,center,half,cursor,intervals}));
  for(let i=0;i<pos.count;i++)assert.ok(Math.abs(pos.getX(i))<=1&&Math.abs(pos.getZ(i))<=1&&Number.isFinite(pos.getY(i)));
}
test('Oblique river and road channels keep their full bed width at both terrain edges',()=>{
  const n=401,input=flatField(n);
  for(const kind of ['road-path','river-path']) {
    const params=kind==='road-path'?{shape:'Straight',width:8,shoulder:8,points:diagonal,offset:.05}:diagonalParams;
    const r=executeOperation(kind,{heightmap:input},params);
    // The sample outside each original circular cap is still inside the
    // infinite 45-degree bed: 5% along the rim = 3.54% perpendicular.
    for(const [x,y] of [[0,.20],[0,.30],[.70,1],[.80,1]]) {
      const i=Math.round(y*(n-1))*n+Math.round(x*(n-1));
      assert.equal(r.mask.data[i],1);
      assert.ok(Math.abs(r.heightmap.data[i]-(kind==='river-path'?.44:.55))<1e-6);
    }
    assert.equal(r.mask.data[0],0);
    assert.ok(r.heightmap.data.every(Number.isFinite));
  }
  const interior=executeOperation('river-path',{heightmap:input},{...diagonalParams,points:[{x:.25,y:.25},{x:.75,y:.75}]});
  assert.equal(interior.mask.data[0],0);
  assert.equal(interior.mask.data[80*n+80]!==1,true); // rounded interior end
});
test('River ribbon closes the complete oblique mouth and source without leaving the map',async()=>{
  const n=401,field=executeOperation('river-path',{heightmap:flatField(n)},diagonalParams).heightmap;
  const g=new THREE.PlaneGeometry(2,2,n-1,n-1).rotateX(-Math.PI/2);
  for(let i=0;i<g.attributes.position.count;i++)g.attributes.position.setY(i,field.data[i]);
  const record=riverRecord(field,diagonalParams,1,1);
  const water=riverGeometry(record,1,terrainSurfaceSampler(g));
  assert.ok(water);
  const extent=2*(record.width*.5+record.shoulder*.5)*Math.SQRT2;
  assertEdgeCoverage(water,0,-1,-.5,extent);
  assertEdgeCoverage(water,2,1,.5,extent);
  // A true World export, not a fabricated manifest, feeds the Godot regression.
  const nodes=[node('n','math-expression',{expression:'0.5',resolution:256}),node('r','river-path',diagonalParams),node('o','output')];
  const options={size:100,amplitude:1,chunkGrid:8,name:'Oblique River Edges'};
  const world=evaluateWorld(planNodeExport({nodes,connections:[edge('n','r'),edge('r','o')]},[],'o'),options);
  assert.deepEqual(world.manifest.rivers[0].points[0],[0,.25]);
  assert.deepEqual(world.manifest.rivers[0].points.at(-1),[.75,1]);
  if(process.env.HANNES_OBLIQUE_RIVER_FIXTURE)await writeFile(process.env.HANNES_OBLIQUE_RIVER_FIXTURE,new Uint8Array(await buildWorldZip(world,options).arrayBuffer()));
});
test('River edge extension handles corners, perpendicular and grazing exits while leaving interior ends alone',()=>{
  const h=.08,d=Math.SQRT1_2;
  assert.equal(edgeExtension(.5,.5,-d,-d,h,1,1),0);
  assert.equal(edgeExtension(0,.5,-1,0,h,1,1),0);
  assert.equal(edgeExtension(0,.5,0,-1,h,1,1),0);
  assert.ok(Math.abs(edgeExtension(0,0,-d,-d,h,1,1)-h)<1e-12);
  assert.ok(edgeExtension(0,.5,-1e-8,-1,h,1,1)<=Math.SQRT2+h);
  for(const points of [[[0,0],[.5,.5]],[[0,.5],[1,.5]],[[0,.4],[.001,.8]],[[.25,.25],[.75,.75]]]){
    const water=riverGeometry({points,width:.08,shoulder:.08,depth:.06},1,(u,v)=>u<0||u>1||v<0||v>1?NaN:.5);
    // A flat uncarved terrain cannot support water (in-bounds bank samples
    // impose its level); the synthetic fixture below models a cut channel.
    assert.equal(water,null);
    const [a,b]=points,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    const sample=(u,v)=>u<0||u>1||v<0||v>1?NaN:Math.abs((u-a[0])*dy-(v-a[1])*dx)/len<.06?.3:.5;
    const g=riverGeometry({points,width:.08,shoulder:.08,depth:.06},1,sample);
    assert.ok(g);
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++) {
      assert.ok(Math.abs(pos.getX(i))<=1&&Math.abs(pos.getZ(i))<=1);
      if(a[0]===.25)assert.ok(Math.abs(pos.getX(i))<.8&&Math.abs(pos.getZ(i))<.8);
    }
  }
});
