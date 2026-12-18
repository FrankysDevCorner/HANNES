/** Shared texture transform for 3D preview, material exports and Material Studio. */
export function materialUvRaw(stop, u, v) {
  const scale =
    Number.isFinite(Number(stop?.textureScale)) && Number(stop.textureScale) > 0
      ? Math.min(128, Math.max(0.05, Number(stop.textureScale)))
      : 1;
  const angle =
    ((Number.isFinite(Number(stop?.textureRotation)) ? Number(stop.textureRotation) : 0) *
      Math.PI) /
    180;
  const x = u - 0.5,
    y = v - 0.5,
    c = Math.cos(angle),
    s = Math.sin(angle);
  return [
    (x * c - y * s) * scale + 0.5,
    (x * s + y * c) * scale + 0.5,
  ];
}
export function texturePixelOffset(stop, u, v, width = 128, height = 128) {
  const [x, y] = materialUv(stop, u, v);
  return (
    (Math.min(height - 1, Math.floor(y * height)) * width +
      Math.min(width - 1, Math.floor(x * width))) *
    4
  );
}

const fract = x => x - Math.floor(x);
export function materialUv(stop,u,v) { return materialUvRaw(stop,u,v).map(fract); }
export function surfacePercent(value) { return Math.max(0,Math.min(100,Number(value)||0)); }
export function textureVariation(stop) { return surfacePercent(stop?.textureVariation)/100; }
export function macroVariation(stop) { return surfacePercent(stop?.macroVariation)/100; }

// Smooth terrain-space brightness variation, independent of the detail tile
// frequency. Periodic at the terrain boundary so it does not add a visible seam.
export function macroField(u,v) {
  const smooth=t=>t*t*(3-2*t);
  const noise=(n,seed)=>{
    const x=fract(u)*n,y=fract(v)*n,ix=Math.floor(x),iy=Math.floor(y);
    const fx=smooth(fract(x)),fy=smooth(fract(y));
    const hash=(i,j)=>((i%n)*37+(j%n)*57+seed*101)%251;
    const value=(i,j)=>hash(i,j)**2%251/251;
    const a=value(ix,iy)*(1-fx)+value(ix+1,iy)*fx;
    const b=value(ix,iy+1)*(1-fx)+value(ix+1,iy+1)*fx;
    return a*(1-fy)+b*fy;
  };
  return .72*noise(4,3)+.28*noise(9,7);
}
export function macroColorFactor(stop,u,v) {
  const amount=macroVariation(stop);
  return amount ? 1+.34*amount*(2*macroField(u,v)-1) : 1;
}
// Smooth interpolation of deterministic offsets at lattice vertices. No rotation
// of tangent normals is required because all samples retain the same orientation.
export function variationSamples(stop,u,v) {
  const amount=textureVariation(stop), [x,y]=materialUvRaw(stop,u,v);
  if (!amount) return [[fract(x),fract(y),1]];
  const ix=Math.floor(x),iy=Math.floor(y), smooth=t=>t*t*(3-2*t);
  const a=smooth(fract(x)),b=smooth(fract(y));
  const hash=(i,j,k)=>(((i*37+j*57+k*101)%251+251)%251)**2%251/251;
  return [[0,0,(1-a)*(1-b)],[1,0,a*(1-b)],[0,1,(1-a)*b],[1,1,a*b]].map(([i,j,w])=>[
    fract(x+amount*(hash(ix+i,iy+j,0)-.5)),fract(y+amount*(hash(ix+i,iy+j,1)-.5)),w]);
}
export function sampleVariedPixels(stop,u,v,pixels,width,height) {
  const result=[0,0,0,0];
  for(const [x,y,w] of variationSamples(stop,u,v)) {
    const fx=x*width-.5,fy=y*height-.5,ix=Math.floor(fx),iy=Math.floor(fy),a=fx-ix,b=fy-iy;
    for(let j=0;j<2;j++)for(let i=0;i<2;i++) {
      const offset=(((iy+j+height)%height)*width+(ix+i+width)%width)*4;
      const weight=w*(i?a:1-a)*(j?b:1-b);
      for(let c=0;c<4;c++)result[c]+=pixels[offset+c]*weight;
    }
  }
  return result;
}
