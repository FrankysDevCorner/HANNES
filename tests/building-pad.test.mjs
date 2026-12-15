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
function graph() {
  return {nodes:[node('n','noise',{resolution:128}),node('p','building-pad',{placed:true,rotation:32}),
    node('o','output')],connections:[edge('n','p'),edge('p','o')]};
}
test('Pad preserves the input and starts with an empty mask',()=>{
  const input=ramp(), before=structuredClone(input);
  const result=executeOperation('building-pad',{heightmap:input});
  assert.deepEqual(result.heightmap.data,input.data);
  assert.notEqual(result.heightmap.data,input.data);
  assert.ok(result.mask.data.every(v=>v===0));
  pad(input);
  assert.deepEqual(input,before);
});
test('Pad is deterministic and level at three resolutions',()=>{
  for (const n of [256,512,1024]) {
    const input=ramp(n), a=pad(input), b=pad(input);
    assert.deepEqual(a,b);
    let count=0;
    for(let i=0;i<n*n;i++) {
      const w=a.mask.data[i];
      if (!(w>=0 && w<=1)) assert.fail('Out-of-range mask');
      if(w===1) { count++; assert.equal(a.heightmap.data[i],0.5); }
      if(w===0) assert.equal(a.heightmap.data[i],input.data[i]);
    }
    assert.ok(Math.abs(count/n/n-0.12*0.08)<0.001);
  }
});
test('Pad respects rotation, aspect ratio and border clipping',()=>{
  const input=ramp(201,101);
  const a=pad(input,{rotation:90,width:20,length:10,transition:0});
  assert.equal(a.mask.data[60*201+100],1);
  assert.equal(a.mask.data[50*201+106],0);
  for(const x of [0,1]) for(const y of [0,1]) {
    const b=pad(input,{x,y,rotation:-45});
    assert.equal(b.mask.data[y*100*201+x*200],1);
    assert.equal(b.mask.data[(1-y)*100*201+(1-x)*200],0);
  }
});
test('Pad feathers the exterior only and later pads take precedence',()=>{
  const a=pad(ramp(),{width:20,transition:10,target:'Manual',height:0.75});
  const i=50*101+60;
  assert.equal(a.heightmap.data[i],0.75);
  assert.equal(a.mask.data[i],1);
  assert.equal(a.mask.data[i+5],0.5);
  assert.equal(a.mask.data[i+10],0);
  for(let k=1;k<=10;k++) assert.ok(a.mask.data[i+k]<=a.mask.data[i+k-1]);
  assert.equal(pad(a.heightmap,{target:'Manual',height:0.25}).heightmap.data[i-10],0.25);
});
test('Pad rejects invalid controls and malformed input',()=>{
  for(const args of [{width:0},{x:NaN},{y:2},{rotation:Infinity},{length:-1},{transition:-1},
    {placed:'yes'},{target:'Other'},{height:null}]) assert.throws(()=>pad(ramp(),args));
  assert.throws(()=>pad(ramp(1)));
  assert.throws(()=>pad({...ramp(),data:[]}));
});
test('Pad cache invalidates edits and bypass clears only the mask',()=>{
  const g=graph(), opts={cache:new Map(),profile:true};
  const first=evaluateGraph(g,opts);
  assert.ok(evaluateGraph(g,opts).profile.cacheHits>=2);
  g.nodes[1].parameters.x=0.25;
  const edited=evaluateGraph(g,opts);
  assert.notDeepEqual(first.result.data,edited.result.data);
  assert.ok(edited.profile.cacheHits>0);
  g.nodes[1].bypassed=true;
  const bypass=evaluateGraph(g,opts);
  assert.deepEqual(bypass.result.data,bypass.nodeOutputs.get('n').get('heightmap').data);
  assert.ok(bypass.nodeOutputs.get('p').get('mask').data.every(v=>v===0));
});
test('Pad survives format 3, snapshots, recovery codec and portable ZIP',async()=>{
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
test('Pad reaches RAW16, PNG16 and GLB vertices',()=>{
  const {heightmap:h}=pad(ramp(),{target:'Manual',height:0.75});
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
