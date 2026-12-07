import {valueNoise} from '../noise/implementation.js';
import {definition} from './definition.js';
export function execute(parameters={}) {
 const p=Object.fromEntries(definition.parameters.map(d=>[d.id,parameters[d.id]??d.default]));
 for(const d of definition.parameters) if(!Number.isFinite(p[d.id])||p[d.id]<d.min||p[d.id]>d.max||(d.type==='integer'&&!Number.isInteger(p[d.id]))) throw new RangeError(`invalid ${d.id}`);
 const {resolution:n,seed,radius,angle,elevation,direction,channels}=p, data=new Float32Array(n*n), a=direction*Math.PI/180, half=angle*Math.PI/360;
 const clamp=t=>Math.max(0,Math.min(1,t));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/(n-1)-.5+.32*Math.cos(a),v=y/(n-1)-.5+.32*Math.sin(a);
  const r=Math.hypot(u,v)/radius, theta=Math.atan2(v*Math.cos(a)-u*Math.sin(a),u*Math.cos(a)+v*Math.sin(a));
  const edge=clamp((1-Math.abs(theta)/half)*5), radial=clamp(1-r);
  const warp=(valueNoise(u*7,v*7,seed)-.5)*.55;
  const groove=Math.pow(.5+.5*Math.cos((theta/half+warp*r)*channels*Math.PI),10);
  data[y*n+x]=elevation*edge*radial**1.5*(1-.28*groove*clamp(r*5));
 }
 return {width:n,height:n,data,metadata:{operation:'alluvial-fan',seed}};
}
