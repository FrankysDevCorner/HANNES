import { validAssetPoints } from "./asset-placement/catalog.js";
import { validPoints, pointLimit } from "./road-path/definition.js";

export const regionTypes = ["exclusion-zone","settlement"];
export const pointPlacementTypes = ["road-path","river-path","bridge-anchors","water-body","asset-placement",...regionTypes];
export const terrainPlacementTypes = ["building-pad","player-spawn",...pointPlacementTypes];
export const maxPlacementPoints = type => type === "bridge-anchors" ? 2 : pointLimit;

export function validPlacementPoints(type, points) {
  if (type==="asset-placement") return validAssetPoints(points);
  if (!validPoints(points) || points.length > maxPlacementPoints(type)) return false;
  return !regionTypes.includes(type) ||
    new Set(points.map(p => p.x + "," + p.y)).size === points.length;
}

export const pointsParameter = {id:"points",label:"Points",type:"points",default:[]};
export const number = (id,label,defaultValue,min,max,step=.1) =>
  ({id,label,type:"number",default:defaultValue,min,max,step});
export const terrainInput = {id:"heightmap",label:"Heightmap",type:"heightmap"};
export const terrainOutput = {id:"heightmap",label:"Terrain",type:"heightmap"};
export const maskOutput = label => ({id:"mask",label,type:"heightmap"});

export function placementParameters(definition, parameters = {}) {
  const values = {};
  for (const spec of definition.parameters) {
    const value = parameters[spec.id] === undefined ? spec.default : parameters[spec.id];
    const valid = spec.type === "points" ? validPlacementPoints(definition.type,value)
      : spec.type === "enum" ? spec.options.includes(value)
      : Number.isFinite(value) && value >= spec.min && value <= spec.max &&
        (spec.type !== "integer" || Number.isInteger(value));
    if (!valid) throw new RangeError("Invalid " + definition.label + " parameter: " + spec.id);
    values[spec.id] = value;
  }
  return values;
}

export function requireTerrain(field) {
  if (!field || ![field.width,field.height].every(n=>Number.isInteger(n) && n>=2) ||
      !(field.data instanceof Float32Array) || field.data.length !== field.width*field.height)
    throw new TypeError("A valid heightmap is required.");
  return field;
}

// Even-odd polygon rasterization. Scanlines are clipped to the input grid;
// a boundary follows terrain vertices, and an unfinished region is empty.
export function regionMask(field, points) {
  const {width:w,height:h}=field, data=new Float32Array(w*h);
  if (points.length<3) return data;
  for(let y=0;y<h;y++) {
    const v=y/(h-1), intersections=[], boundary=[];
    for(let i=0,j=points.length-1;i<points.length;j=i++) {
      const a=points[j],b=points[i];
      if ((a.y>v)!==(b.y>v)) intersections.push(a.x+(v-a.y)*(b.x-a.x)/(b.y-a.y));
      if(a.y===b.y && Math.abs(v-a.y)<1e-10) boundary.push([Math.min(a.x,b.x),Math.max(a.x,b.x)]);
      else if(v>=Math.min(a.y,b.y) && v<=Math.max(a.y,b.y) && a.y!==b.y) {
        const x=a.x+(v-a.y)*(b.x-a.x)/(b.y-a.y);
        boundary.push([x,x]);
      }
    }
    intersections.sort((a,b)=>a-b);
    for(let i=0;i+1<intersections.length;i+=2) boundary.push([intersections[i],intersections[i+1]]);
    for(const [a,b] of boundary) {
      const left=Math.max(0,Math.ceil(a*(w-1)-1e-8));
      const right=Math.min(w-1,Math.floor(b*(w-1)+1e-8));
      if(left<=right) data.fill(1,y*w+left,y*w+right+1);
    }
  }
  return data;
}
export function placementMask(field,data,kind) {
  return {width:field.width,height:field.height,data,metadata:{kind}};
}
