import test from 'node:test';
import assert from 'node:assert/strict';
import {executeOperation,getOperation} from '../src/engine/nodes/registry.js';
import {evaluateGraph} from '../src/engine/core/graph.js';
import {nativeEligibility} from '../src/engine/resolution/native-capabilities.js';
import {serializeProject,parseProject} from '../src/editor/project/project.js';

const ports=['buildings','roads','plaza','settlement'];
const field=(w,h=w,fn=()=>0)=>({width:w,height:h,data:Float32Array.from({length:w*h},(_,i)=>fn(i%w,Math.floor(i/w)))});
const run=(p={},heightmap=field(257),extra={})=>executeOperation('settlement-layout',{heightmap,...extra},p);
const sum=f=>f.data.reduce((a,b)=>a+b,0);
const defaults=type=>Object.fromEntries(getOperation(type).parameters.map(p=>[p.id,p.default]));
const node=(id,type,parameters={})=>({id,type,parameters:{...defaults(type),...parameters}});
const edge=(a,output,b,input='heightmap')=>({from:{node:a,output},to:{node:b,input}});
function check(r,w,h=w){
  assert.deepEqual(Object.keys(r),ports);
  for(const port of ports){
    assert.deepEqual([r[port].width,r[port].height],[w,h]);
    assert.ok(r[port].data instanceof Float32Array);
    assert.ok(r[port].data.every(v=>v===0||v===1));
  }
  for(let i=0;i<w*h;i++){
    const a=r.buildings.data[i]+r.roads.data[i]+r.plaza.data[i];
    assert.ok(a<=r.settlement.data[i],'overlap or outside settlement');
  }
}

test('Settlement Layout yields four deterministic disjoint binary masks without changing terrain',()=>{
  const terrain=field(257,257,(x,y)=>(x+y)/512),original=terrain.data.slice();
  for(const style of ['Organic','Regular']){
    const a=run({style},terrain),b=run({style},terrain);
    check(a,257);
    for(const port of ports){assert.ok(sum(a[port])>0,port);assert.deepEqual(a[port].data,b[port].data);}
  }
  assert.deepEqual(terrain.data,original);
});

test('Settlement Layout seed, style, size, density and widths affect the planned masks',()=>{
  const a=run();
  assert.notDeepEqual(a.buildings.data,run({seed:77}).buildings.data);
  assert.notDeepEqual(a.roads.data,run({style:'Regular'}).roads.data);
  assert.ok(sum(run({size:45}).settlement)<sum(a.settlement));
  const empty=run({density:0}),full=run({density:100});
  assert.equal(sum(empty.buildings),0);assert.ok(sum(full.buildings)>0);
  assert.deepEqual(empty.roads.data,full.roads.data);
  assert.deepEqual(empty.plaza.data,full.plaza.data);
  assert.notDeepEqual(a.buildings.data,run({buildingSize:9}).buildings.data);
  assert.notDeepEqual(a.roads.data,run({roadWidth:4}).roads.data);
});

test('Settlement Layout aligns differently sized masks and respects allowed and excluded samples',()=>{
  const terrain=field(257,129);
  const area=field(65,33,(x,y)=>x>=8&&x<=29&&y>=3&&y<=28?1:0);
  const exclusion=field(129,65,(x,y)=>x>=34&&x<=42?1:0);
  const original=area.data.slice();
  const r=run({size:100},terrain,{area,exclusion});
  check(r,257,129);
  assert.ok(sum(r.settlement)>0);
  for(let y=0;y<129;y++)for(let x=0;x<257;x++){
    if(x<30||x>118||y<10||y>114||(x>=68&&x<=84))
      for(const port of ports) assert.equal(r[port].data[y*257+x],0);
  }
  assert.deepEqual(area.data,original);
  for(const extra of [{area:field(17)},{exclusion:field(17,17,()=>1)}])
    for(const port of ports) assert.equal(sum(run({},terrain,extra)[port]),0);
});

test('Settlement Layout removes whole intersected lots without cutting a building',()=>{
  const terrain=field(257),p={style:'Regular',density:100};
  const base=run(p,terrain);
  const building=base.buildings.data.findIndex(v=>v===1);
  assert.ok(building>=0);
  const exclusion=field(257);exclusion.data[building]=1;
  const r=run(p,terrain,{exclusion});
  assert.equal(r.buildings.data[building],0);
  assert.ok(sum(base.buildings)-sum(r.buildings)>4);
  assert.ok(r.buildings.data.every((v,i)=>v<=base.buildings.data[i]));
});

test('Settlement Layout supports independent mask resolution and rectangular terrain',()=>{
  const terrain=field(513,256),original=terrain.data.slice();
  const r=run({maskResolution:'128'},terrain);
  check(r,128,64); assert.ok(sum(r.buildings)>0);
  assert.deepEqual(terrain.data,original);
  for(const n of [2,128,512,1024]) check(run({},field(n)),n);
});

test('Settlement Layout rejects invalid controls',()=>{
  for(const p of [{seed:-1},{seed:2.5},{style:'Random'},{size:0},{density:101},{buildingSize:NaN},{roadWidth:0},{maskResolution:'8192'}]) assert.throws(()=>run(p),RangeError);
});

test('Settlement Layout connects all outputs, preserves save loading and clears masks on bypass',()=>{
  const t=node('t','noise',{resolution:256}),s=node('s','settlement-layout',{maskResolution:'128'}),o=node('o','terrain-output-simple');
  for(const port of ports){
    const graph={nodes:[t,s,o],connections:[edge('t','heightmap','s'),edge('s',port,'o')]};
    const loaded=parseProject(serializeProject(graph,new Map(graph.nodes.map((n,i)=>[n.id,{x:i*250,y:0}]))));
    const r=evaluateGraph(loaded.graph);assert.equal(r.result.width,128);assert.ok(sum(r.result)>0);
    loaded.graph.nodes[1].bypassed=true;
    const bypass=evaluateGraph(loaded.graph);assert.equal(bypass.result.width,128);assert.equal(sum(bypass.result),0);
  }
});

test('Settlement Layout native resample regenerates its layout with connected optional inputs',()=>{
  const t=node('t','noise',{resolution:128}),a=node('a','shape',{resolution:64,size:.75}),
    s=node('s','settlement-layout'),r=node('r','resolution-resample',{mode:'native',resolution:256}),o=node('o','terrain-output-simple');
  const graph={nodes:[t,a,s,r,o],connections:[edge('t','heightmap','s'),edge('a','heightmap','s','area'),edge('s','roads','r'),edge('r','heightmap','o')]};
  assert.ok(nativeEligibility(graph,'r').allowed);
  const out=evaluateGraph(graph).result;assert.equal(out.width,256);assert.ok(sum(out)>0);
});
