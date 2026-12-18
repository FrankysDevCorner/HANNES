import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTexture, normalizeTextureSettings, sampleSurface, texturePresets, generatedChannels } from '../src/engine/textures/texture-generator.js';

test('texture generator validates settings and output dimensions', () => {
  for (const settings of [{type:'invalid'}, {type:'constructor'}, {seed:NaN}, {seed:-1}, {seed:1.5},
    {resolution:4096}, {color:'blue'}, {scale:0}, {variation:2}, {detail:Infinity}, {metallic:2}, {aoStrength:-1}])
    assert.throws(() => normalizeTextureSettings(settings));
  for (const type of Object.keys(texturePresets)) {
    const {size,maps} = generateTexture({type,resolution:256});
    assert.equal(size,256);
    assert.deepEqual(Object.keys(maps),generatedChannels);
    for (const map of Object.values(maps)) {
      assert.equal(map.length,256*256*4);
      assert.ok(map.every((v,i)=>i%4!==3 || v===255));
    }
    for (const key of ['height','roughness','metallic','ao']) assert.ok(maps[key].every((v,i)=>i%4===3 || v===maps[key][i-i%4]));
    assert.ok(new Set(maps.height.filter((_,i)=>i%4===0)).size>10);
  }
});
test('texture generator is deterministic and seed sensitive', () => {
  const values={type:'rock',resolution:256,seed:42};
  assert.deepEqual(generateTexture(values),generateTexture(values));
  const other=generateTexture({...values,seed:43});
  const first=generateTexture(values);
  for(const key of generatedChannels.filter(key=>key!=='metallic')) assert.notDeepEqual(first.maps[key],other.maps[key]);
  assert.deepEqual(first.maps.metallic, other.maps.metallic);
});
test('all four surface fields wrap continuously on both axes at every detail scale',()=>{
  for(const type of Object.keys(texturePresets)) for(const scale of [0.5,1,1.35,2]) {
    const s=normalizeTextureSettings({type,scale,seed:1234});
    for(const [u,v] of [[0,0],[1,0.44],[0.2,0],[0.935,0.395],[-0.001,0.999]]) {
      const expected=sampleSurface(s,u,v);
      for(const actual of [sampleSurface(s,u+1,v),sampleSurface(s,u,v+1),sampleSurface(s,u-1,v-1)])
        for(const key of Object.keys(expected)) assert.ok(Math.abs(expected[key]-actual[key])<1e-10, type+' '+key);
    }
  }
});
test('normal map uses wrapped central differences and OpenGL green convention',()=>{
  const s=normalizeTextureSettings({type:'sand',resolution:256});
  const {size,maps}=generateTexture(s), h=(x,y)=>sampleSurface(s,((x+size)%size+0.5)/size,((y+size)%size+0.5)/size).height;
  for(const [x,y] of [[0,0],[0,30],[255,255],[128,0],[100,255],[100,100]]) {
    const dx=(h(x+1,y)-h(x-1,y))*0.004*size/2, dy=(h(x,y+1)-h(x,y-1))*0.004*size/2, len=Math.hypot(dx,dy,1);
    const i=(y*size+x)*4;
    for(const [j,value] of [[0,(1-dx/len)*127.5],[1,(1+dy/len)*127.5],[2,(1+1/len)*127.5]])
      assert.ok(Math.abs(maps.normal[i+j]-value)<=0.501);
  }
  assert.notDeepEqual(maps.height.slice(0,size*4),maps.height.slice(-size*4));
});
test('texture types and detail settings produce distinct material maps',()=>{
  const signatures=new Set();
  for(const type of Object.keys(texturePresets)) {
    const a=generateTexture({type,resolution:256,detail:0}),b=generateTexture({type,resolution:256,detail:1});
    assert.notDeepEqual(a.maps.height,b.maps.height);
    signatures.add(b.maps.albedo.slice(0,128).join(','));
  }
  assert.equal(signatures.size,4);
});

test('metallic defaults to dielectric and ambient occlusion follows local cavities',()=>{
  const settings={type:'rock',resolution:256};
  const {maps}=generateTexture(settings);
  assert.ok(maps.metallic.every((v,i)=>v===(i%4===3?255:0)));
  assert.ok(new Set(maps.ao.filter((v,i)=>i%4===0)).size>10);
  const changed=generateTexture({...settings,metallic:.5,aoStrength:0}).maps;
  assert.ok(changed.metallic.every((v,i)=>v===(i%4===3?255:128)));
  assert.ok(changed.ao.every(v=>v===255));
  for(const key of ['albedo','height','normal','roughness']) assert.deepEqual(changed[key],maps[key]);
});
