// Optional cross-language integration (Node 22+ and native Godot Developer project).
// The real Studio archive pipeline feeds the real WebSocket client and Game app.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {editorState} from '../src/editor/app/state.js';
import {captureWorldRequest,prepareWorldArchive} from '../src/editor/export/world/export.js';
import {connectStudioLink} from '../src/editor/export/world/studio-link.js';

const game=process.argv[2];
if(!game)throw Error('Usage: node tests/play-world-integration.mjs <Game Developer project directory>');
const child=spawn(process.env.GODOT||'godot',['--headless','--path',resolve(game),'--script','tests/studio_link_server.gd'],{stdio:['ignore','pipe','pipe']});
let stdout='',stderr='',pairingCode='';
child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
child.stdout.on('data',v=>{stdout+=v;pairingCode=stdout.match(/TEST PAIRING CODE ([a-f0-9]{32})/)?.[1]||'';});
child.stderr.on('data',v=>stderr+=v);
let exited=false;
const finished=new Promise((resolve,reject)=>{
  child.on('error',reject);child.on('exit',code=>{exited=true;resolve(code);});
});
try{
  const until=Date.now()+15000;
  while(!pairingCode&&!exited&&Date.now()<until)await new Promise(r=>setTimeout(r,25));
  assert.ok(pairingCode,'Native Game test server must listen');
  // Build a real authored world (not a synthetic transport payload).
  editorState.graph={
    nodes:[
      {id:'base',type:'math-expression',parameters:{expression:'0.4',resolution:128}},
      {id:'vegetation',type:'vegetation',parameters:{startArea:'Entire terrain',density:100,seed:42}},
      {id:'output',type:'output',parameters:{}}
    ],
    connections:[
      {from:{node:'base',output:'heightmap'},to:{node:'vegetation',input:'heightmap'}},
      {from:{node:'vegetation',output:'heightmap'},to:{node:'output',input:'heightmap'}}
    ]
  };
  editorState.groups=[];
  const request=captureWorldRequest('output',{name:'R8 Play World integration',size:100,amplitude:1,waterLevel:null,trees:false,chunkGrid:8},{root:true});
  const link=await connectStudioLink(pairingCode);
  let progress=0;
  try{
    const {blob,result}=await prepareWorldArchive(request);
    assert.ok(result.manifest.vegetation_zones?.zones.length===1);
    const response=await link.play(blob,(n,total)=>{assert.ok(n>progress&&n<=total);progress=n;});
    assert.equal(progress,blob.size);
    assert.match(response,/Now playing: R8 Play World integration/);
  }finally{link.close();}
  const code=await Promise.race([finished,new Promise((_,reject)=>setTimeout(()=>reject(Error('Game verification timed out')),15000).unref())]);
  assert.equal(code,0);
  assert.doesNotMatch(stderr,/SCRIPT ERROR|ERROR:/);
  const state=JSON.parse(stdout.match(/TEST DIRECT WORLD (\{[^\n]+\})/)?.[1]||'{}');
  assert.equal(state.ok,true);
  assert.equal(state.chunks,64);
  assert.ok(state.trees>0);
  assert.equal(state.playing,true);
  console.log('PASS real Studio archive → local WebSocket → actual Godot world:',state);
}catch(error){
  // Test session code is sensitive even in diagnostics; never print it.
  console.error(stderr.replaceAll(pairingCode||'__NO_CODE__','[redacted]'));
  console.error(stdout.replaceAll(pairingCode||'__NO_CODE__','[redacted]'));
  throw error;
}finally{if(!exited)child.kill();}
