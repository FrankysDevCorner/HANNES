import { decodeImage } from '../image-to-heightmap/implementation.js';

const clamp = v => Math.max(0,Math.min(1,v));
function bilinear(data,w,h,x,y) {
  const px=clamp(x)*(w-1),py=clamp(y)*(h-1),x0=Math.floor(px),y0=Math.floor(py);
  const x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),tx=px-x0,ty=py-y0;
  return (data[y0*w+x0]*(1-tx)+data[y0*w+x1]*tx)*(1-ty)+(data[y1*w+x0]*(1-tx)+data[y1*w+x1]*tx)*ty;
}
export function generateGuidedTerrain(inputs={},p={}) {
  const base=inputs.heightmap ?? null;
  const n=base?.width??p.resolution??256,m=base?.height??n;
  if(!Number.isInteger(n)||!Number.isInteger(m)||n<2||m<2||n>4096||m>4096)throw new RangeError('Invalid terrain resolution');
  if(base && (!base.data || base.data.length!==n*m))throw new Error('Invalid base terrain');
  const image=decodeImage(p.image??'');
  const guide=new Float32Array(n*m),heights=new Float32Array(n*m);
  const mode=p.mode??'luminance';
  if(!['luminance','color-region','contours'].includes(mode))throw new Error('Unknown guide mode');
  const color=p.targetColor??'#32a852';
  if(!/^#[0-9a-fA-F]{6}$/.test(color))throw new Error('Invalid target color');
  const target=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  if(image){
    const {width:w,height:h,data:rgba}=image;
    const lum=new Float32Array(w*h),region=new Float32Array(w*h);
    const tolerance=clamp(p.tolerance??0.12),softness=clamp(p.softness??0.1);
    for(let i=0;i<w*h;i++){
      const k=i*4,alpha=rgba[k+3]/255;
      lum[i]=(0.2126*rgba[k]+0.7152*rgba[k+1]+0.0722*rgba[k+2])/255*alpha;
      const d=Math.hypot(rgba[k]-target[0],rgba[k+1]-target[1],rgba[k+2]-target[2])/(255*Math.sqrt(3));
      region[i]=(softness===0?Number(d<=tolerance):clamp((tolerance+softness-d)/softness))*alpha;
    }
    const sensitivity=Math.max(0,p.contourStrength??3);
    for(let y=0;y<m;y++)for(let x=0;x<n;x++){
      const u=x/(n-1),v=y/(m-1),idx=y*n+x;
      let g;
      if(mode==='color-region')g=bilinear(region,w,h,u,v);
      else if(mode==='luminance')g=bilinear(lum,w,h,u,v);
      else {
        const left=bilinear(lum,w,h,u-1/Math.max(1,w-1),v),right=bilinear(lum,w,h,u+1/Math.max(1,w-1),v);
        const top=bilinear(lum,w,h,u,v-1/Math.max(1,h-1)),bottom=bilinear(lum,w,h,u,v+1/Math.max(1,h-1));
        g=clamp(Math.hypot(right-left,bottom-top)*sensitivity);
      }
      guide[idx]=p.invert?1-g:g;
    }
  }
  const strength=p.strength??0.5,blend=p.blend??'add';
  if(!['add','mix','max'].includes(blend))throw new Error('Unknown blend mode');
  for(let i=0;i<heights.length;i++){
    const b=base?.data[i]??0,g=guide[i];
    // Negative mix targets the inverted guide; negative max acts as a lowering cap.
    const weight=clamp(Math.abs(strength));
    heights[i]=!image || strength===0 ? b : blend==='mix' ? b*(1-weight)+(strength<0?1-g:g)*weight :
      blend==='max' ? (strength<0?Math.min(b,1-g*weight):Math.max(b,g*weight)) : b+g*strength;
  }
  const metadata=base?.metadata;
  return {heightmap:{width:n,height:m,data:heights,...(metadata?{metadata}:{})},guide:{width:n,height:m,data:guide}};
}
