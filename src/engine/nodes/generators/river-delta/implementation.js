import {valueNoise} from '../noise/implementation.js';
import {definition} from './definition.js';
export function execute(parameters={}) {
 const p=Object.fromEntries(definition.parameters.map(d=>[d.id,parameters[d.id]??d.default]));
 for(const d of definition.parameters) if(!Number.isFinite(p[d.id])||p[d.id]<d.min||p[d.id]>d.max||(d.type==='integer'&&!Number.isInteger(p[d.id]))) throw new RangeError(`invalid ${d.id}`);
 const {resolution:n,seed,branches,width,depth,spread,meander}=p,data=new Float32Array(n*n);
 for(let y=0;y<n;y++){
  const v=y/(n-1), fan=spread*(.05+.95*v), centers=Array.from({length:branches},(_,j)=>.5+(branches===1?0:j/(branches-1)-.5)*fan+(valueNoise(v*5,j*3,seed)-.5)*meander*.2*v);
  for(let x=0;x<n;x++){
   const u=x/(n-1), envelope=Math.max(0,1-Math.pow(Math.abs(u-.5)/(fan*.5+.12),2));
   let channel=0;for(const c of centers)channel=Math.max(channel,Math.exp(-((u-c)**2)/(width*width)));
   const surface=(.12+.48*(1-v))*envelope*(.9+.1*valueNoise(u*12,v*12,seed+1));
   data[y*n+x]=Math.max(0,surface-depth*channel);
  }
 }
 return {width:n,height:n,data,metadata:{operation:'river-delta',seed}};
}
