import {worldSourceConnected} from "../../../core/dynamic-inputs.js";
import {worldDimensions} from './definition.js';
import {readWorldLayout} from './layout.js';
import {createWorldTileEvaluator} from './tile-evaluation.js';

export function composeWorld(parameters={},context,store,capture) {
  const {size,grid,tile}=worldDimensions(parameters.worldResolution,parameters.worldGrid);
  const layout=readWorldLayout(parameters.worldLayout), data=new Float32Array(size*size);
  const occupied=new Uint8Array(grid*grid);
  let count=0;
  const evaluator=context?createWorldTileEvaluator(context.graph,context.groups??[],tile,{store,...capture}):null;
  for(const [key,source] of Object.entries(layout)) {
    const [x,y]=key.split(',').map(Number);
    if(x>=grid||y>=grid)continue;
    if(!context)throw new Error('World requires its source graph');
    try {
      if(Array.isArray(parameters.worldInputs) && !worldSourceConnected(context.graph,context.worldId,source)) throw new Error("Terrain source disconnected; reconnect or erase this tile");
      const r=evaluator.evaluate(source,x,y);
      for(let j=0;j<tile;j++)for(let i=0;i<tile;i++) {
        const v=r.data[j*tile+i];
        if(!Number.isFinite(v))throw new Error('Non-finite height');
        data[(y*tile+j)*size+x*tile+i]=v;
      }
      occupied[y*grid+x]=1;count++;
    }catch(e){throw new Error(`World tile ${x+1}, ${y+1}: ${e.message}`,{cause:e});}
  }
  const blend=Number(parameters.worldBlend??20);
  if(!Number.isFinite(blend)||blend<0||blend>50)throw new RangeError('Invalid World blend width');
  // Separable reflected edge blending, only between painted tiles. Each pair
  // is read before writing, so no full-sized intermediate raster is needed.
  const band=Math.round(tile*blend/200);
  const mix=(a,b,k)=>{let w=(band-k-.5)/(2*band);w=w*w*(3-2*w);const u=data[a],v=data[b];data[a]=u*(1-w)+v*w;data[b]=v*(1-w)+u*w;};
  if(band){
    for(let y=0;y<grid;y++)for(let x=1;x<grid;x++)if(occupied[y*grid+x-1]&&occupied[y*grid+x])for(let j=0;j<tile;j++)for(let k=0;k<band;k++){const p=(y*tile+j)*size+x*tile;mix(p-1-k,p+k,k);}
    for(let y=1;y<grid;y++)for(let x=0;x<grid;x++)if(occupied[(y-1)*grid+x]&&occupied[y*grid+x])for(let i=0;i<tile;i++)for(let k=0;k<band;k++){const p=y*tile*size+x*tile+i;mix(p-(k+1)*size,p+k*size,k);}
  }
  return {width:size,height:size,data,metadata:{operation:'world',gridSize:grid,tileResolution:tile,empty:count===0,paintedTiles:count,tileCache:evaluator?.stats()??{hits:0,misses:0,entries:0,bytes:0}}};
}
export function execute(_inputs,parameters={}) {return composeWorld(parameters);}
