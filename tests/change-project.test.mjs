import test from 'node:test';
import assert from 'node:assert/strict';
import {graphRollback} from '../src/editor/project/graph-rollback.js';
import {remapBiomeConnections,biomeSlots} from '../src/engine/nodes/masks/biome-designer/connections.js';

const wire=(from,output,to,input)=>({from:{node:from,output},to:{node:to,input}});

test('graph rollback restores content and keeps node identity',()=>{
  const graph={nodes:[{id:'a',type:'noise',parameters:{seed:1}},{id:'b',type:'output',parameters:{}}],connections:[wire('a','heightmap','b','heightmap')]};
  const expected=structuredClone(graph), [a,b]=graph.nodes;
  const rollback=graphRollback(graph);
  a.parameters.seed=9; a.title='Changed'; graph.frames=[{title:'New'}];
  graph.nodes=[a,{id:'c',type:'noise'}]; graph.connections=[];
  rollback();
  assert.deepEqual(graph,expected);
  assert.equal(graph.nodes[0],a);
  assert.equal(graph.nodes[1],b);
});

test('removed biomes drop only their own connections',()=>{
  const keep=[wire('bio','biome2','out','heightmap'),wire('bio','heightmap','out','a'),wire('mask','mask','bio','mask1'),
    wire('other','biome3','out','b'),wire('mask','mask','other','mask3'),wire('src','heightmap','bio','heightmap')];
  const graph={nodes:[],connections:[...keep,wire('bio','biome3','out','c'),wire('mask','mask','bio','mask3')]};
  remapBiomeConnections(graph,'bio',biomeSlots(2));
  assert.deepEqual(graph.connections,keep);
});

test('biome slot edits retain surviving masks, fan-out and public group IDs',()=>{
  const graph={nodes:[],connections:[
    wire('grass','heightmap','bio','mask1'),wire('sand','heightmap','bio','mask2'),
    wire('snow','heightmap','bio','mask3'),wire('bio','biome2','gone','a'),
    wire('bio','biome3','one','heightmap'),wire('bio','biome3','two','heightmap'),
    wire('bio','terrain','out','heightmap')],
    inputs:[{id:'ext-in',to:{node:'bio',input:'mask4'}}],
    outputs:[{id:'ext-out',from:{node:'bio',output:'biome4'}}]};
  remapBiomeConnections(graph,'bio',[1,3,4,null]);
  assert.deepEqual(graph.connections,[wire('grass','heightmap','bio','mask1'),
    wire('snow','heightmap','bio','mask2'),wire('bio','biome2','one','heightmap'),
    wire('bio','biome2','two','heightmap'),wire('bio','terrain','out','heightmap')]);
  assert.deepEqual(graph.inputs,[{id:'ext-in',to:{node:'bio',input:'mask3'}}]);
  assert.deepEqual(graph.outputs,[{id:'ext-out',from:{node:'bio',output:'biome3'}}]);
  const before=structuredClone(graph);
  assert.throws(()=>remapBiomeConnections(graph,'bio',[1,2]),/exposed group port/);
  assert.deepEqual(graph,before);
});

test('removing several biomes then adding a new one never reuses a wire',()=>{
  const graph={nodes:[],connections:[1,2,3,4].map(i=>wire('source'+i,'heightmap','bio','mask'+i))};
  remapBiomeConnections(graph,'bio',[3,4,null]);
  assert.deepEqual(graph.connections,[wire('source3','heightmap','bio','mask1'),wire('source4','heightmap','bio','mask2')]);
});
