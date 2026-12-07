const clamp = v => Math.max(0,Math.min(1,v));
export function inverseErosion(map, mask, p={}) {
 const w=map?.width,h=map?.height,n=w*h;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||!(map.data instanceof Float32Array)||map.data.length!==n)throw new TypeError("Inverse Erosion requires a valid heightmap");
 if(mask && (mask.width!==w||mask.height!==h||!mask.data||mask.data.length!==n))throw new Error("River mask resolution mismatch");
 const strength=clamp(Number(p.strength??0.3)),threshold=clamp(Number(p.threshold??0.35)),spread=Math.max(0,Math.min(20,Math.round(Number(p.spread??3))));
 const influence=new Float32Array(n),data=new Float32Array(n);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;
  if(mask)influence[i]=clamp((Number(mask.data[i])-threshold)/Math.max(0.001,1-threshold));
  else {const a=map.data;let sum=0,k=0;for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const xx=Math.max(0,Math.min(w-1,x+ox)),yy=Math.max(0,Math.min(h-1,y+oy));sum+=a[yy*w+xx];k++;} influence[i]=clamp((sum/k-a[i])*10);}
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let peak=influence[y*w+x];
  for(let d=1;d<=spread;d++) {const factor=1-d/(spread+1);for(const [ox,oy] of [[-d,0],[d,0],[0,-d],[0,d]]){const xx=x+ox,yy=y+oy;if(xx>=0&&xx<w&&yy>=0&&yy<h)peak=Math.max(peak,influence[yy*w+xx]*factor);}}
  const i=y*w+x;data[i]=clamp(map.data[i]+peak*strength*0.35);
 }
 const metadata={...map.metadata};delete metadata.spherical;
 return {...map,data,metadata};
}
