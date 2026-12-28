import {requireTerrain} from "../placement.js";
import {paintMask} from "../../masks/mask-painter/implementation.js";
import {sampleHeight} from "../../shared/terrain-sampling.js";
export const MAX_VEGETATION_SIDE=256;

export function vegetation(terrain,mask,parameters={}) {
  requireTerrain(terrain);
  if(mask)requireTerrain(mask);
  const {startArea="Empty",density=50,seed=2026,strokes=[]}=parameters;
  if(!["Empty","Entire terrain"].includes(startArea)||!Number.isFinite(density)||density<0||density>100||
      !Number.isInteger(seed)||seed<0||seed>2147483647)throw Error("Invalid Vegetation parameters.");
  const scale=Math.min(1,MAX_VEGETATION_SIDE/Math.max(terrain.width,terrain.height));
  const width=Math.max(2,Math.round(terrain.width*scale)),height=Math.max(2,Math.round(terrain.height*scale));
  const data=new Float32Array(width*height);
  if(mask)for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const value=sampleHeight(mask,x/(width-1),y/(height-1));
    if(!Number.isFinite(value))throw Error("Vegetation mask must contain finite values.");
    data[y*width+x]=Math.min(1,Math.max(0,value));
  }
  else if(startArea==="Entire terrain")data.fill(1);
  const painted=paintMask({width,height,data},{strokes,useInput:true,hard:true});
  for(let i=0;i<painted.data.length;i++)painted.data[i]*=density/100;
  return {heightmap:terrain,mask:{width,height,data:painted.data,metadata:{kind:"vegetation-mask"}}};
}
