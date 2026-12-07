import { fade, lerp } from "../noise/implementation.js";
function hash3(x,y,z,seed) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1442695041) ^ Math.imul(seed, 1597334677);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise3(x,y,z,seed) {
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
  const fx=fade(x-ix),fy=fade(y-iy),fz=fade(z-iz);
  const at=(dx,dy,dz)=>hash3(ix+dx,iy+dy,iz+dz,seed);
  const plane=dz=>lerp(lerp(at(0,0,dz),at(1,0,dz),fx),lerp(at(0,1,dz),at(1,1,dz),fx),fy);
  return lerp(plane(0),plane(1),fz);
}
/** Bilinear source sampling with a smooth longitudinal seam and a shared polar value.
 * A planar source cannot be made globally periodic without modifying its edges.
 * This is a pragmatic conversion, not a distortion-free spherical projection.
 */
function sphericalSourceSample(source,u,v) {
  const w=source.width,h=source.height,a=source.data;
  const sample=(x,y)=>{
    const xx=Math.max(0,Math.min(w-1,x)),yy=Math.max(0,Math.min(h-1,y));
    const x0=Math.floor(xx),y0=Math.floor(yy),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1);
    const tx=xx-x0,ty=yy-y0;
    return lerp(lerp(a[y0*w+x0],a[y0*w+x1],tx),lerp(a[y1*w+x0],a[y1*w+x1],tx),ty);
  };
  const y=v*(h-1),edge=0.10;
  let value=sample(u*(w-1),y);
  if(u<edge) {
    const t=fade(u/edge);
    value=lerp(lerp(sample(0,y),sample(w-1,y),0.5),value,t);
  } else if(u>1-edge) {
    const t=fade((1-u)/edge);
    value=lerp(lerp(sample(0,y),sample(w-1,y),0.5),value,t);
  }
  // Collapse all longitudes to a common value at each pole.
  const polarBand=0.10;
  if(v<polarBand || v>1-polarBand) {
    const north=v<0.5, row=north?0:h-1;
    let mean=0;
    for(let i=0;i<w;i++) mean+=a[row*w+i];
    mean/=w;
    const distance=north?v:1-v;
    value=lerp(mean,value,fade(Math.min(1,distance/polarBand)));
  }
  return value;
}
export function generateSphericalMap({resolution=512,seed=42,scale=3,octaves=5,roughness=0.55,sourceBlend=1}={},source=null) {
  if (!Number.isInteger(resolution)||resolution<8||resolution>4096) throw new RangeError("Width must be 8..4096");
  if (!Number.isInteger(seed)||seed<0||seed>2147483647) throw new RangeError("Invalid seed");
  if (!Number.isFinite(scale)||scale<0.1||scale>64) throw new RangeError("Invalid feature scale");
  if (!Number.isInteger(octaves)||octaves<1||octaves>10) throw new RangeError("Invalid octaves");
  if (!Number.isFinite(roughness)||roughness<0.05||roughness>0.95) throw new RangeError("Invalid roughness");
  if (!Number.isFinite(sourceBlend)||sourceBlend<0||sourceBlend>1) throw new RangeError("Invalid input influence");
  if(source && (!Number.isInteger(source.width)||source.width<2||!Number.isInteger(source.height)||source.height<2||!source.data||source.data.length!==source.width*source.height)) throw new TypeError("Invalid source heightmap");
  const width=resolution,height=Math.max(9,Math.floor(resolution/2)+1),data=new Float32Array(width*height);
  for(let y=0;y<height;y++) {
    const latitude=Math.PI*(y/(height-1)-0.5),cosLat=Math.cos(latitude),sinLat=Math.sin(latitude);
    for(let x=0;x<width-1;x++) {
      const lon=2*Math.PI*x/(width-1);
      const px=cosLat*Math.cos(lon),py=sinLat,pz=cosLat*Math.sin(lon);
      let frequency=scale,amplitude=1,sum=0,weight=0;
      for(let o=0;o<octaves;o++) {
        sum+=noise3(px*frequency+17,py*frequency+31,pz*frequency+47,seed+o*1013)*amplitude;
        weight+=amplitude; amplitude*=roughness;frequency*=2;
      }
      const procedural=sum/weight;
      data[y*width+x]=source?lerp(procedural,sphericalSourceSample(source,x/(width-1),y/(height-1)),sourceBlend):procedural;
    }
    data[y*width+width-1]=data[y*width];
    if(y===0||y===height-1) data.fill(data[y*width],y*width,(y+1)*width);
  }
  return {width,height,data,metadata:{projection:"equirectangular",spherical:true,seed,scale,octaves,roughness,sourceBlend,sourceWrapped:!!source}};
}
