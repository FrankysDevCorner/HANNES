// Packed image format: width:height:base64 RGBA pixels. No DOM dependencies in the engine.
const palette = [[36,99,217],[50,168,82],[230,193,90],[154,88,52],[238,238,238]];
const clamp = (v) => Math.max(0,Math.min(1,v));
export function decodeImage(value) {
  if (!value) return null;
  const match = /^(\d+):(\d+):([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) throw new Error("Invalid embedded image data");
  const width=Number(match[1]),height=Number(match[2]);
  if (!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>1024||height>1024) throw new Error("Invalid image dimensions");
  const raw=atob(match[3]);
  if(raw.length!==width*height*4) throw new Error("Invalid image pixel count");
  const data=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++) data[i]=raw.charCodeAt(i);
  return {width,height,data};
}
function sample(r,g,b,mode,heights) {
  if(mode==="red")return r/255;
  if(mode==="green")return g/255;
  if(mode==="blue")return b/255;
  if(mode==="average")return (r+g+b)/765;
  if(mode!=="color-map")return (0.2126*r+0.7152*g+0.0722*b)/255;
  // Inverse-distance weighting: exact palette colors match their height exactly;
  // intermediate colors blend smoothly instead of snapping to hard steps.
  let numerator=0,denominator=0;
  for(let i=0;i<palette.length;i++) {
    const c=palette[i],dist=(r-c[0])**2+(g-c[1])**2+(b-c[2])**2;
    if(dist===0)return heights[i];
    const weight=1/dist**2;
    numerator+=weight*heights[i];denominator+=weight;
  }
  return numerator/denominator;
}
export function generateImageHeightmap(p={}) {
  const n=p.resolution??256;
  if(!Number.isInteger(n)||n<2||n>4096)throw new RangeError("Invalid resolution");
  const data=new Float32Array(n*n),image=decodeImage(p.image??"");
  if(!image)return {width:n,height:n,data};
  const {width,height}=image,rgba=image.data;
  const mode=p.mode??"luminance";
  const heights=[p.colorBlue??0,p.colorGreen??.25,p.colorYellow??.5,p.colorBrown??.75,p.colorWhite??1];
  const contrast=p.contrast??1,lo=p.heightMin??0,hi=p.heightMax??1;
  const values=new Float32Array(width*height);
  for(let i=0;i<values.length;i++){
    const k=i*4,alpha=rgba[k+3]/255;
    values[i]=sample(rgba[k]*alpha,rgba[k+1]*alpha,rgba[k+2]*alpha,mode,heights);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const sx=x*(width-1)/(n-1),sy=y*(height-1)/(n-1);
    const x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(width-1,x0+1),y1=Math.min(height-1,y0+1);
    const tx=sx-x0,ty=sy-y0;
    const a=values[y0*width+x0]*(1-tx)+values[y0*width+x1]*tx;
    const b=values[y1*width+x0]*(1-tx)+values[y1*width+x1]*tx;
    let v=clamp(((a*(1-ty)+b*ty)-.5)*contrast+.5);
    if(p.invert)v=1-v;
    data[y*n+x]=clamp(lo+(hi-lo)*v);
  }
  return {width:n,height:n,data};
}
