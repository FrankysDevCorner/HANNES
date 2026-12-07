import {availableGrids,tileSizes,tilePort} from './definition.js';
// Reflect the neighboring edge band across the seam. Blend with separable
// weights so four-way junctions use all four tiles and sum to one.
function axis(size,n,band,mode) {
  const result=[];
  for(let p=0;p<size*n;p++) {
    const tile=Math.floor(p/size), local=p%size;
    let neighbor=tile, reflected=local, w=0;
    if(tile>0 && local<band) {neighbor=tile-1; reflected=size-1-local; w=(band-local-.5)/(2*band);}
    else if(tile<n-1 && local>=size-band) {neighbor=tile+1; reflected=size-1-local; w=(local-(size-band)+.5)/(2*band);}
    if(mode==='Smooth') w=w*w*(3-2*w);
    result.push({tile,local,neighbor,reflected,w});
  }
  return result;
}
export function execute(inputs,{tileResolution='256',gridSize='2',blendWidth=20,blendMode='Smooth'}={}) {
  const size=Number(tileResolution), n=Number(gridSize);
  if(!tileSizes.includes(String(tileResolution)) || !availableGrids(size).includes(String(gridSize))) throw new RangeError('Terrain Composer: grid exceeds supported resolution');
  if(!Number.isFinite(blendWidth)||blendWidth<1||blendWidth>50||!['Smooth','Linear'].includes(blendMode)) throw new RangeError('Invalid Terrain Composer blend settings');
  const tiles=[];
  for(let r=0;r<n;r++) for(let c=0;c<n;c++) {
    const id=tilePort(r,c), t=inputs[id];
    if(!t||t.width!==size||t.height!==size||!(t.data instanceof Float32Array)||t.data.length!==size*size) throw new Error(`Terrain Composer: ${id.toUpperCase()} requires ${size} × ${size} heightmap`);
    tiles.push(t.data);
  }
  const width=size*n, data=new Float32Array(width*width), a=axis(size,n,Math.max(1,Math.round(size*blendWidth/200)),blendMode);
  for(let y=0;y<width;y++) {
    const v=a[y];
    for(let x=0;x<width;x++) {
      const u=a[x];
      const top=tiles[v.tile*n+u.tile][v.local*size+u.local];
      const t=u.w ? top*(1-u.w)+tiles[v.tile*n+u.neighbor][v.local*size+u.reflected]*u.w : top;
      if(!v.w) {data[y*width+x]=t;continue;}
      const bottom=tiles[v.neighbor*n+u.tile][v.reflected*size+u.local];
      const b=u.w ? bottom*(1-u.w)+tiles[v.neighbor*n+u.neighbor][v.reflected*size+u.reflected]*u.w : bottom;
      data[y*width+x]=t*(1-v.w)+b*v.w;
    }
  }
  return {width,height:width,data,metadata:{operation:'terrain-composer',gridSize:n,tileResolution:size}};
}
