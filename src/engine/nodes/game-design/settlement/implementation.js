import {definition} from "./definition.js";
import {placementParameters,requireTerrain,regionMask,placementMask} from "../placement.js";
import {applyPad} from "../building-pad/implementation.js";
import {sampleHeight} from "../../shared/terrain-sampling.js";

// Non-overlapping axis-aligned candidate sites, shuffled deterministically.
// All tested raster points (including transition) must be inside the region.
// A slope limit is checked over the complete site, not just its centre.
export function settlementPads(field,p) {
  if(p.points.length<3) return [];
  const w=field.width,h=field.height,scale=Math.min(w-1,h-1)/100;
  const a=scale*(p.width/2+p.transition),b=scale*(p.length/2+p.transition);
  const dx=2*a+scale*p.spacing,dy=2*b+scale*p.spacing;
  const minX=Math.min(...p.points.map(q=>q.x))*(w-1),maxX=Math.max(...p.points.map(q=>q.x))*(w-1);
  const minY=Math.min(...p.points.map(q=>q.y))*(h-1),maxY=Math.max(...p.points.map(q=>q.y))*(h-1);
  const region=regionMask(field,p.points),candidates=[];
  // Bound work on rectangular terrains and on very fine, narrow candidate sites.
  const cols=Math.floor((maxX-minX+scale*p.spacing)/dx);
  const rows=Math.floor((maxY-minY+scale*p.spacing)/dy);
  if(cols<1||rows<1) return [];
  const maxCandidates=4096;
  let stride=Math.max(1,Math.ceil(Math.sqrt(rows*cols/maxCandidates)));
  while(Math.ceil(rows/stride)*Math.ceil(cols/stride)>maxCandidates) stride++;
  for(let j=0;j<rows;j+=stride) for(let i=0;i<cols;i+=stride) {
    const x=minX+(maxX-minX-(cols-1)*dx)/2+i*dx;
    const y=minY+(maxY-minY-(rows-1)*dy)/2+j*dy;
    if(x-a<0||x+a>w-1||y-b<0||y+b>h-1) continue;
    candidates.push({x,y});
  }
  let seed=p.seed>>>0;
  for(let i=candidates.length-1;i>0;i--) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=Math.floor(seed/4294967296*(i+1));
    [candidates[i],candidates[j]]=[candidates[j],candidates[i]];
  }
  const maxRise=Math.tan(p.maxSlope*Math.PI/180);
  const factor=Math.min(w-1,h-1)*p.heightSpan/100;
  const pads=[];
  for(const {x,y} of candidates) {
    if(pads.length>=p.count) break;
    const loX=Math.floor(x-a),hiX=Math.ceil(x+a),loY=Math.floor(y-b),hiY=Math.ceil(y+b);
    let valid=true;
    for(let j=loY;valid&&j<=hiY;j++) for(let i=loX;i<=hiX;i++) {
      const k=j*w+i;
      if(!region[k]) {valid=false;break;}
      const z=field.data[k];
      const gx=i<hiX?field.data[k+1]-z:0,gy=j<hiY?field.data[k+w]-z:0;
      if(!Number.isFinite(z)||Math.hypot(gx,gy)*factor>maxRise+1e-8) {valid=false;break;}
    }
    if(!valid) continue;
    const q={x:x/(w-1),y:y/(h-1)};
    pads.push({...q,width:p.width,length:p.length,transition:p.transition,rotation:0,
      height:Math.max(0,Math.min(1,sampleHeight(field,q.x,q.y)))});
  }
  return pads;
}
export function settlement(field,parameters={}) {
  requireTerrain(field);
  const p=placementParameters(definition,parameters),pads=settlementPads(field,p);
  const terrain=new Float32Array(field.data),mask=new Float32Array(terrain.length);
  for(const pad of pads) applyPad(field,pad,pad.height,terrain,mask);
  return {heightmap:{...field,data:terrain,metadata:{...field.metadata,operation:definition.type,settlementPads:pads}},
    mask:placementMask(field,mask,"building-mask")};
}
