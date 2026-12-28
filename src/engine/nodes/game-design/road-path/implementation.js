import { definition as riverDefinition } from "../river-path/definition.js";
import { definition as roadDefinition, validPoints } from "./definition.js";
import { edgeExtension } from "./edge-extension.js";
import { sampleHeight } from "../../shared/terrain-sampling.js";

const clip = (v, max=1) => Math.max(0, Math.min(max,v));
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

// Centripetal Catmull–Rom as cubic Bezier spans. Clipping the control hull keeps
// the whole curve on the tile, including bends between two boundary points.
export function roadSpans(points, shape, w, h) {
  const anchors = points.map(p=>({x:p.x*w,y:p.y*h}));
  const spans = [];
  const tolerance = Math.min(w,h)/4096;
  function handle(a,b,c) {
    if (!a) return {x:(2*b.x+c.x)/3,y:(2*b.y+c.y)/3};
    const u=Math.sqrt(distance(a,b)), v=Math.sqrt(distance(b,c));
    if (!u || !v) return b;
    const axis = k => b[k]+v/3*((b[k]-a[k])/u-(c[k]-a[k])/(u+v)+(c[k]-b[k])/v);
    return {x:clip(axis("x"),w),y:clip(axis("y"),h)};
  }
  const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  for (let i=1;i<anchors.length;i++) {
    const a=anchors[i-1], b=anchors[i];
    const line=[{...a,s:0}];
    function append(p) {
      const prev=line.at(-1), length=distance(prev,p);
      if (length>1e-12) line.push({...p,s:prev.s+length});
    }
    function flatten(p,q,r,t,depth) {
      const error=(a,b,c)=>Math.hypot(a.x-2*b.x+c.x,a.y-2*b.y+c.y);
      if (depth===6 || Math.max(error(p,q,r),error(q,r,t))<=tolerance) return append(t);
      const l=mid(p,q), m=mid(q,r), n=mid(r,t), u=mid(l,m), v=mid(m,n), centre=mid(u,v);
      flatten(p,l,u,centre,depth+1);
      flatten(centre,v,n,t,depth+1);
    }
    if (shape==="Straight" || anchors.length===2) append(b);
    else flatten(a,handle(anchors[i-2],a,b),handle(anchors[i+1],b,a),b,0);
    spans.push(line);
  }
  return spans;
}

export const roadPath = (field,p={}) => rasterPath(field,p,roadDefinition);
export const riverPath = (field,p={}) => rasterPath(field,p,riverDefinition);

// Fit the highest straight grade that stays below the sampled channel.
// A low point limits the available drop to keep the mouth above zero.
function riverGrade(lines,sample,p) {
  const length=lines.reduce((n,line)=>n+line.at(-1).s,0);
  let fall=p.fall, source=1;
  function scan(visit) {
    let offset=0;
    for (const line of lines) {
      for (let j=1;j<line.length;j++) {
        const a=line[j-1], b=line[j], steps=Math.ceil(b.s-a.s);
        for (let i=0;i<=steps;i++) {
          const t=i/steps, u=clip((offset+a.s+(b.s-a.s)*t)/length);
          visit(u,clip(sample(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)-p.depth));
        }
      }
      offset+=line.at(-1).s;
    }
  }
  scan((u,z)=>{ if(u<1) fall=Math.min(fall,z/(1-u)); });
  scan((u,z)=>{ source=Math.min(source,z+fall*u); });
  return s=>source-fall*s/(length||1);
}

function rasterPath(field,parameters,definition) {
  const river=definition===riverDefinition;
  const {width,height,data}=field??{};
  if (![width,height].every(n=>Number.isInteger(n)&&n>=2) ||
      !(data instanceof Float32Array) || data.length!==width*height) throw TypeError(definition.label+" requires a heightmap.");
  const p={};
  for (const spec of definition.parameters) {
    const v=parameters[spec.id]===undefined ? spec.default : parameters[spec.id];
    const ok=spec.type==="points" ? validPoints(v) : spec.type==="enum" ? spec.options.includes(v)
      : Number.isFinite(v) && v>=spec.min && v<=spec.max;
    if (!ok) throw RangeError("Invalid "+definition.label+" parameter: "+spec.id);
    p[spec.id]=v;
  }
  const terrain=new Float32Array(data), mask=new Float32Array(data.length);
  const w=width-1,h=height-1,scale=Math.min(w,h)/100;
  const radius=p.width*scale/2, fade=p.shoulder*scale, reach=radius+fade;
  const follow=p.profile==="Follow terrain";
  const sample=(x,y)=>sampleHeight(field,clip(x/w),clip(y/h));
  const size=16, rows=new Map();
  // Index only tiles intersecting an expanded segment. Each list stays in path order.
  const lines=roadSpans(p.points,p.shape,w,h);
  const grade=river && riverGrade(lines,sample,p);
  let offset=0;
  lines.forEach((line,span)=>{
    const start=line[0], end=line.at(-1);
    const z=river ? grade(offset) : sample(start.x,start.y);
    offset+=end.s;
    const dz=(river ? grade(offset) : sample(end.x,end.y))-z;
    for (let j=1;j<line.length;j++) {
      const a=line[j-1],b=line[j],dx=b.x-a.x,dy=b.y-a.y,len=b.s-a.s;
      const seg={span,x:a.x,y:a.y,dx,dy,inv:1/(len*len),z:z+dz*a.s/end.s,dz:dz*len/end.s};
      // Only true path endpoints may continue past an edge, at their own
      // constant end grade. Authoring/serialized anchors stay in bounds.
      const lo=span===0&&j===1 ? -edgeExtension(a.x,a.y,-dx/len,-dy/len,reach,w,h)/len : 0;
      const hi=span===lines.length-1&&j===line.length-1 ? 1+edgeExtension(b.x,b.y,dx/len,dy/len,reach,w,h)/len : 1;
      const ax=a.x+lo*dx,ay=a.y+lo*dy,bx=a.x+hi*dx,by=a.y+hi*dy;
      const left=Math.floor(clip(Math.min(ax,bx)-reach,w)/size);
      const top=Math.floor(clip(Math.min(ay,by)-reach,h)/size);
      const right=Math.floor(clip(Math.max(ax,bx)+reach,w)/size);
      const bottom=Math.floor(clip(Math.max(ay,by)+reach,h)/size);
      Object.assign(seg,{left,right,lo,hi});
      for(let row=top;row<=bottom;row++) {
        if(!rows.has(row)) rows.set(row,[]);
        rows.get(row).push(seg);
      }
    }
  });
  const distances=new Float64Array(64), levels=new Float64Array(64);
  // Keep only one row of tile lists in memory even with very wide roads.
  for (const [row,segments] of rows) {
    const tiles=new Map();
    for (const seg of segments) for(let col=seg.left;col<=seg.right;col++) {
      const x=(col+0.5)*size-seg.x,y=(row+0.5)*size-seg.y,t=Math.max(seg.lo,Math.min(seg.hi,(x*seg.dx+y*seg.dy)*seg.inv));
      if (Math.hypot(x-seg.dx*t,y-seg.dy*t)>reach+size*Math.SQRT1_2) continue;
      if(!tiles.has(col)) tiles.set(col,[]);
      tiles.get(col).push(seg);
    }
    for (const [col,list] of tiles) paintTile(col*size,row*size,list);
  }
  function paintTile(left,top,list) {
    for(let y=top;y<Math.min(top+size,height);y++) for(let x=left;x<Math.min(left+size,width);x++) {
      let best=Infinity, count=0, prev=-1;
      for(const s of list) {
        const u=x-s.x,v=y-s.y,t=Math.max(s.lo,Math.min(s.hi,(u*s.dx+v*s.dy)*s.inv));
        const dx=u-t*s.dx,dy=v-t*s.dy,d2=dx*dx+dy*dy;
        if(d2>reach*reach+1e-10) continue;
        if(prev!==s.span) { prev=s.span; distances[count++]=Infinity; }
        if(d2>=distances[count-1]) continue;
        distances[count-1]=d2;
        const gradeT=clip(t);
        levels[count-1]=follow ? (t===gradeT?sample(x-dx,y-dy):sample(s.x+gradeT*s.dx,s.y+gradeT*s.dy)) : s.z+gradeT*s.dz;
        best=Math.min(best,d2);
      }
      if(!count) continue;
      const d=Math.sqrt(best), f=d<=radius+1e-10?0:fade?clip((d-radius)/fade):1;
      if(f===1) continue;
      if (river) {
        let bed=Infinity;
        for(let k=0;k<count;k++) if(distances[k]===best) bed=Math.min(bed,levels[k]);
        const i=y*width+x;
        mask[i]=1-f*f*(3-2*f);
        terrain[i]=data[i]+(Math.min(data[i],clip(bed))-data[i])*mask[i];
        continue;
      }
      // One vote per span, independent of subdivision density. Ease between
      // competing grades near a crossing, retaining the nearest profile elsewhere.
      let sum=0,weights=0;
      for(let k=0;k<count;k++) {
        const delta=Math.sqrt(distances[k])-d;
        const weight=delta===0?1:clip(1-delta/Math.max(1e-12,Math.min(radius,reach-d)))**2;
        sum+=levels[k]*weight;
        weights+=weight;
      }
      const i=y*width+x, target=clip(sum/weights+p.offset);
      if (!Number.isFinite(target)) throw RangeError("Invalid road height.");
      mask[i]=1-f*f*(3-2*f);
      terrain[i]=f===0?target:data[i]+(target-data[i])*mask[i];
    }
  }
  const output=(data,kind)=>({width,height,data,metadata:{...field.metadata,operation:definition.type,kind}});
  return {heightmap:output(terrain,"terrain"),mask:output(mask,river?"river-mask":"road-mask")};
}
