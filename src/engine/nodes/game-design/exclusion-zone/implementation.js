import {definition} from "./definition.js";
import {placementParameters,requireTerrain,regionMask,placementMask} from "../placement.js";
export function exclusionZone(field,parameters={}) {
  requireTerrain(field);
  const p=placementParameters(definition,parameters),mask=regionMask(field,p.points);
  const allowed=new Float32Array(mask.length);
  for(let i=0;i<mask.length;i++) allowed[i]=1-mask[i];
  return {mask:placementMask(field,mask,"exclusion-mask"),
    allowed:placementMask(field,allowed,"allowed-mask")};
}
