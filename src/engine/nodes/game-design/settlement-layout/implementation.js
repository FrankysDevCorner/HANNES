import {definition} from "./definition.js";
import {placementParameters,requireTerrain,placementMask} from "../placement.js";

const TAU=2*Math.PI;
const maskPorts=definition.outputs.map(port=>port.id);
function random(seed) {
  let s=seed>>>0;
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
}
const white=(field,i)=>field.data[i]>=.5;
function validateMask(mask,w,h) {
  if(mask===undefined) return;
  requireTerrain(mask);
  if(mask.width!==w||mask.height!==h) throw new RangeError("Settlement Layout masks must match the terrain grid");
}

// Area is also the placement control: use its white bounding box, and measure
// the settlement diameter against the shorter side. Exclusion never moves it.
function areaBounds(area,w,h) {
  if(!area) return {minX:0,maxX:w-1,minY:0,maxY:h-1};
  let minX=w,maxX=-1,minY=h,maxY=-1;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(white(area,y*w+x)) {
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);
    minY=Math.min(minY,y);maxY=Math.max(maxY,y);
  }
  return {minX,maxX,minY,maxY};
}

// A smooth coordinate warp bends connected streets without breaking junctions.
// The two shear steps are explicitly invertible, avoiding iterative searches.
function geometry(p) {
  const rand=random(p.seed), organic=p.style==="Organic";
  const phaseX=rand()*TAU,phaseY=rand()*TAU,phaseR=rand()*TAU;
  const angle=organic?(rand()-.5)*.8:0, c=Math.cos(angle),s=Math.sin(angle);
  const amplitude=organic?.060:0;
  const wx=y=>amplitude*(Math.sin(TAU*1.35*y+phaseX)-Math.sin(phaseX));
  const wy=x=>amplitude*(Math.sin(TAU*1.12*x+phaseY)-Math.sin(phaseY));
  const radius=t=>organic?.47+.045*Math.sin(3*t+phaseR)+.025*Math.cos(5*t-phaseX):.47;
  const toPlan=(x,y)=>{
    const u=c*x+s*y,v=-s*x+c*y;
    const a=u+wx(v);
    return [a,v+wy(a)];
  };
  const toWorld=(a,b)=>{
    const v=b-wy(a),u=a-wx(v);
    return [c*u-s*v,s*u+c*v];
  };
  return {rand,organic,radius,toPlan,toWorld};
}

// Connected blocks, each cut into four frontage lots. Build integral, rigid
// rectangles in world coordinates (the street warp never bends houses).
function layoutSites(p,geo,step,road,b) {
  const {rand,organic,toWorld}=geo,sites=[];
  const extent=Math.ceil(.85/step);
  for(let j=-extent;j<=extent;j++) for(let i=-extent;i<=extent;i++) {
    if(i===0&&j===0) continue; // central square, not a building block
    const usable=step-road;
    for(const sy of [-1,1]) for(const sx of [-1,1]) {
      // Consume randomness independently of the density cutoff.
      const pick=rand(),variation=rand(),aspect=rand(),jitterX=rand(),jitterY=rand();
      if(pick>=p.density/100) continue;
      const a=i*step+sx*usable*.26+(organic?(jitterX-.5)*b*.18:0);
      const q=j*step+sy*usable*.26+(organic?(jitterY-.5)*b*.18:0);
      const [x,y]=toWorld(a,q);
      if(Math.hypot(x,y)>.58) continue;
      const [tx,ty]=toWorld(a+.001,q);
      const angle=Math.atan2(ty-y,tx-x);
      const width=b*(organic?.80+.32*variation:1);
      const length=b*(organic?.67+.35*aspect:.82);
      sites.push({x,y,c:Math.cos(angle),s:Math.sin(angle),width,length});
    }
  }
  return sites;
}

/**
 * Four binary masks on the input vertex grid. All dimensions use the short
 * terrain span, preserving physical proportions on rectangular rasters.
 * Work is O(grid samples + total bounded lot areas), not pixels × buildings.
 * Roads/plaza are clipped to masks; a building touching a forbidden sample is
 * rejected as a whole, never truncated into a partial footprint.
 */
export function settlementLayout(field,area,exclusion,parameters={}) {
  requireTerrain(field);
  const p=placementParameters(definition,parameters),{width:w,height:h}=field;
  validateMask(area,w,h); validateMask(exclusion,w,h);
  const data=Object.fromEntries(maskPorts.map(id=>[id,new Float32Array(w*h)]));
  const result=()=>Object.fromEntries(maskPorts.map(id=>[id,placementMask(field,data[id],id==="buildings"?"building-mask":id==="roads"?"road-mask":id+"-mask")]));
  const {minX,maxX,minY,maxY}=areaBounds(area,w,h);
  const diameter=Math.min(maxX-minX,maxY-minY)*p.size/100;
  if(diameter<=0) return result();
  const cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const geo=geometry(p);
  const b=p.buildingSize/100,road=p.roadWidth/100;
  const step=b*3.1+road;
  const left=Math.max(0,Math.floor(cx-diameter*.56)),right=Math.min(w-1,Math.ceil(cx+diameter*.56));
  const top=Math.max(0,Math.floor(cy-diameter*.56)),bottom=Math.min(h-1,Math.ceil(cy+diameter*.56));

  for(let y=top;y<=bottom;y++) for(let x=left;x<=right;x++) {
    const k=y*w+x;
    if(area&&!white(area,k)||exclusion&&white(exclusion,k)) continue;
    const u=(x-cx)/diameter,v=(y-cy)/diameter;
    if(Math.hypot(u,v)>geo.radius(Math.atan2(v,u))) continue;
    data.settlement[k]=1;
    const [a,q]=geo.toPlan(u,v);
    const i=Math.round(a/step),j=Math.round(q/step);
    const dx=Math.abs(a-i*step),dy=Math.abs(q-j*step);
    if(dx>=step/2-road/2||dy>=step/2-road/2) data.roads[k]=1;
    else if(i===0&&j===0) data.plaza[k]=1;
  }

  for(const site of layoutSites(p,geo,step,road,b)) {
    const x0=cx+site.x*diameter,y0=cy+site.y*diameter;
    const a=site.width*diameter/2,bh=site.length*diameter/2;
    const rx=Math.abs(site.c)*a+Math.abs(site.s)*bh,ry=Math.abs(site.s)*a+Math.abs(site.c)*bh;
    if(x0-rx<0||x0+rx>w-1||y0-ry<0||y0+ry>h-1) continue;
    const loX=Math.ceil(x0-rx),hiX=Math.floor(x0+rx),loY=Math.ceil(y0-ry),hiY=Math.floor(y0+ry);
    // Revisit only accepted footprints; avoid allocating a list of covered pixels.
    const inside=(x,y)=>Math.abs((x-x0)*site.c+(y-y0)*site.s)<=a &&
      Math.abs(-(x-x0)*site.s+(y-y0)*site.c)<=bh;
    let valid=true,covered=false;
    for(let y=loY;valid&&y<=hiY;y++) for(let x=loX;x<=hiX;x++) if(inside(x,y)) {
      covered=true;
      const k=y*w+x;
      if(!data.settlement[k]||data.roads[k]||data.plaza[k]||data.buildings[k]) {valid=false;break;}
    }
    if(!valid||!covered) continue;
    for(let y=loY;y<=hiY;y++) for(let x=loX;x<=hiX;x++) if(inside(x,y)) data.buildings[y*w+x]=1;
  }
  return result();
}
