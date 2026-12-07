import {valueNoise} from '../../generators/noise/implementation.js';
import {definition} from './definition.js';
export function execute(terrain,parameters={}) {
 const p=Object.fromEntries(definition.parameters.map(d=>[d.id,parameters[d.id]??d.default]));
 for(const d of definition.parameters) if(!Number.isFinite(p[d.id])||p[d.id]<d.min||p[d.id]>d.max||(d.type==='integer'&&!Number.isInteger(p[d.id]))) throw new RangeError(`invalid ${d.id}`);
 const {width:w,height:h,data}=terrain??{};
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||!(data instanceof Float32Array)||data.length!==w*h)throw new TypeError('Sediment Deposition requires a valid heightmap');
 const out=new Float32Array(data),{seed,amount,strength,slope,distribution,roughness}=p;
 let lo=Infinity,hi=-Infinity;for(const z of data){if(!Number.isFinite(z))throw new RangeError('non-finite height');lo=Math.min(lo,z);hi=Math.max(hi,z);}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,z=data[i],dx=(data[y*w+Math.min(w-1,x+1)]-data[y*w+Math.max(0,x-1)])*(w-1)/2,dy=(data[Math.min(h-1,y+1)*w+x]-data[Math.max(0,y-1)*w+x])*(h-1)/2;
  const low=hi===lo?1:1-(z-lo)/(hi-lo), gate=1-slope*Math.hypot(dx,dy)/(1+Math.hypot(dx,dy));
  const noise=valueNoise(x/(w-1)*12,y/(h-1)*12,seed);
  out[i]=z+amount*strength*gate*(1-distribution+distribution*low)*(1-roughness+roughness*noise);
 }
 return {...terrain,data:out,metadata:{...terrain.metadata,operation:'sediment-deposition',seed}};
}
