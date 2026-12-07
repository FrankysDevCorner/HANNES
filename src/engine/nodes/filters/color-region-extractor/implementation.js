import { decodeImage } from "../../generators/image-to-heightmap/implementation.js";
const clamp = x => Math.max(0,Math.min(1,x));
export function extractColorRegion(p={}) {
  const n=p.resolution??256;
  if(!Number.isInteger(n)||n<2||n>4096)throw new RangeError("Invalid resolution");
  const data=new Float32Array(n*n);
  const image=decodeImage(p.image??"");
  if(!image)return {width:n,height:n,data};
  const color=p.targetColor??"#32a852";
  if(!/^#[0-9a-fA-F]{6}$/.test(color))throw new Error("Invalid target color");
  const target=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  const tolerance=clamp(p.tolerance??0.12),softness=clamp(p.softness??0.1);
  const {width,height}=image,rgba=image.data;
  const weights=new Float32Array(width*height);
  for(let i=0;i<weights.length;i++){
    const k=i*4;
    const distance=Math.hypot(rgba[k]-target[0],rgba[k+1]-target[1],rgba[k+2]-target[2])/(255*Math.sqrt(3));
    const match=softness===0?(distance<=tolerance?1:0):clamp((tolerance+softness-distance)/softness);
    weights[i]=match*(rgba[k+3]/255);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const sx=x*(width-1)/(n-1),sy=y*(height-1)/(n-1);
    const x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(width-1,x0+1),y1=Math.min(height-1,y0+1);
    const tx=sx-x0,ty=sy-y0;
    const a=weights[y0*width+x0]*(1-tx)+weights[y0*width+x1]*tx;
    const b=weights[y1*width+x0]*(1-tx)+weights[y1*width+x1]*tx;
    const v=a*(1-ty)+b*ty;
    data[y*n+x]=p.invert?1-v:v;
  }
  return {width:n,height:n,data};
}
