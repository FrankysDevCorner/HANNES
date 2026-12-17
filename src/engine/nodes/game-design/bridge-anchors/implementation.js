import {definition} from "./definition.js";
import {placementParameters,requireTerrain,placementMask} from "../placement.js";
import {applyPad} from "../building-pad/implementation.js";
import {sampleHeight} from "../../shared/terrain-sampling.js";

export function bridgePads(field,p) {
  if(p.points.length!==2) return [];
  const [a,b]=p.points;
  const dx=(b.x-a.x)*(field.width-1),dy=(b.y-a.y)*(field.height-1);
  const scale=Math.min(field.width-1,field.height-1)/100;
  // Do not fill the gap when the pads are too close.
  if(Math.hypot(dx,dy)<=scale*(p.length+2*p.transition)) return [];
  const rotation=Math.atan2(dy,dx)*180/Math.PI+90;
  const heights=p.points.map(q=>sampleHeight(field,q.x,q.y));
  if(!heights.every(Number.isFinite)) throw new RangeError("Invalid anchor height.");
  const common=Math.max(...heights);
  return p.points.map((q,i)=>({...q,width:p.width,length:p.length,rotation,transition:p.transition,
    height:Math.max(0,Math.min(1,p.target==="Same height"?common:heights[i]))}));
}

export function bridgeAnchors(field,parameters={}) {
  requireTerrain(field);
  const p=placementParameters(definition,parameters),pads=bridgePads(field,p);
  const terrain=new Float32Array(field.data),mask=new Float32Array(terrain.length);
  for(const pad of pads) applyPad(field,pad,pad.height,terrain,mask);
  return {heightmap:{...field,data:terrain,metadata:{...field.metadata,operation:definition.type,bridgePads:pads}},
    mask:placementMask(field,mask,"anchor-mask")};
}
