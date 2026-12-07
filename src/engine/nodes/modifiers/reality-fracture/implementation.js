/** Deterministic nonphysical fracture modifier. Never mutates input data. */
const clamp = (x, lo=0, hi=1) => Math.max(lo, Math.min(hi, x));
const hash = (n) => {let x = (n | 0) ^ 0x9e3779b9; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296;};
function bilinear(a,w,h,u,v){
 const x=clamp(u)*(w-1), y=clamp(v)*(h-1), x0=Math.floor(x), y0=Math.floor(y), x1=Math.min(w-1,x0+1), y1=Math.min(h-1,y0+1), tx=x-x0, ty=y-y0;
 return (a[y0*w+x0]*(1-tx)+a[y0*w+x1]*tx)*(1-ty)+(a[y1*w+x0]*(1-tx)+a[y1*w+x1]*tx)*ty;
}
export function realityFracture(map,p={}){
 const w=map?.width,h=map?.height;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||!(map.data instanceof Float32Array)||map.data.length!==w*h) throw new TypeError("Reality Fracture requires a valid Float32 heightmap");
 const seed=Math.trunc(Number(p.seed??42)), count=clamp(Math.round(Number(p.fractures??5)),1,24), strength=clamp(Number(p.strength??0.35)), sharpness=clamp(Number(p.sharpness??0.8)), uplift=clamp(Number(p.uplift??0.18));
 const lines=Array.from({length:count},(_,i)=>{const a=hash(seed+i*23)*Math.PI*2; return {cx:0.15+0.7*hash(seed+i*23+1),cy:0.15+0.7*hash(seed+i*23+2),nx:Math.cos(a),ny:Math.sin(a),sign:hash(seed+i*23+3)>.5?1:-1};});
 const data=new Float32Array(w*h), mats=map.metadata?.materialWeightMaps??[];
 const weights=mats.map(m=>{if(m.length!==w*h)throw new Error("Material map resolution mismatch");return new Uint8Array(w*h)});
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/(w-1),v=y/(h-1);let dx=0,dy=0,dz=0;
  for(const line of lines){const dist=(u-line.cx)*line.nx+(v-line.cy)*line.ny;const edge=Math.tanh(dist/(0.004+(1-sharpness)*0.075));const atten=Math.exp(-Math.abs(dist)*2.5);const offset=edge*atten*line.sign;
   dx+=line.nx*offset*strength*0.045/count**0.5;dy+=line.ny*offset*strength*0.045/count**0.5;dz+=offset*uplift*0.2/count**0.5;
  }
  const i=y*w+x;data[i]=clamp(bilinear(map.data,w,h,u+dx,v+dy)+dz);
  for(let j=0;j<weights.length;j++)weights[j][i]=Math.round(bilinear(mats[j],w,h,u+dx,v+dy));
 }
 const metadata={...map.metadata};if(weights.length)metadata.materialWeightMaps=weights;
 // A planar fracture is not periodic and cannot promise preserved spherical seams.
 if(metadata.spherical)delete metadata.spherical;
 return {...map,data,metadata};
}
