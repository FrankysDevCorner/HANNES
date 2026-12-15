import {roadSpans} from '../../../src/engine/nodes/game-design/road-path/implementation.js';
import {sampleHeight} from '../../../src/engine/nodes/shared/terrain-sampling.js';
import {executeOperation as run} from '../../../src/engine/nodes/registry.js';
import examples from '../../../src/editor/library/starter-templates/game-design.json' with {type:'json'};
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=data=>createHash('sha256').update(data).digest('hex');
for(const n of [256,512,1024]){
  for (const {recipe} of examples.filter(e=>['river-bend','gentle-ground'].includes(e.recipe.id))){
    const [[source,s],[type,p]]=recipe.nodes;
    const h=run(source,{}, {...s,resolution:n}), before=hash(h.data);
    const durations=[];
    let first, reference, note;
    for(let i=0;i<6;i++){
      const start=performance.now(), result=run(type,{heightmap:h},p);
      const elapsed=performance.now()-start;
      if(i) durations.push(elapsed);
      const data=(result.heightmap||result).data;
      const signature=hash(data)+(result.mask?hash(result.mask.data):'');
      if(i===0){first=signature;reference=data}
      assert.equal(first,signature);
      assert.equal(hash(h.data),before);
      if(result.mask){
        assert.ok(data.every((v,k)=>v<=h.data[k]));
        assert.ok(result.mask.data.every(v=>v>=0&&v<=1));
      }
    }
    note=type==='slope-mask' ? (100*reference.reduce((a,b)=>a+b,0)/reference.length).toFixed(3)+'%' : 'cut only';
    console.log(n,type,durations.sort((a,b)=>a-b)[2].toFixed(1),note,first.slice(0,12));
  }
}

const [[source,s],[type,p]]=examples.find(e=>e.recipe.id==='river-bend').recipe.nodes;
for(const n of [256,512,1024]){
 const w=n-1;
 const h=run(source,{}, {...s,resolution:n});
 const {heightmap:out}=run(type,{heightmap:h},p);
 let first,last,count=0,up=0,largest=0,back=0;
 for(const line of roadSpans(p.points,p.shape,w,w)){
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],steps=Math.ceil(b.s-a.s);
    for(let k=0;k<=steps;k++){
      const t=k/steps;
      const z=sampleHeight(out,(a.x+(b.x-a.x)*t)/w,(a.y+(b.y-a.y)*t)/w);
      if(last!==undefined&&z>last+1e-7){up++;largest=Math.max(largest,z-last);}
      if(b.x<a.x)back++;
      count++;
      first??=z;last=z;
    }
  }
 }
 assert.equal(up,0);
 assert.ok(back>0 && Math.abs(first-last-p.fall)<.001);
 console.log(n,count,'samples',back,'going left',up,'rises',largest,'max',first-last,'drop');
}
