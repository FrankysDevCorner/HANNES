import { definition } from './definition.js';
import { placementParameters, placementMask, requireTerrain } from '../placement.js';
import { sampleHeight } from '../../shared/terrain-sampling.js';

export const MAX_ANALYSIS_SIDE = 256;
export const MAX_WATER_BODIES = 32;
export const MAX_WATER_RECTS = 16384;
const EPS = 1e-7;

// A bounded, deterministic min-heap. Every analysis cell is visited once.
function priorityFlood(heights,w,h) {
  const n=heights.length, filled=new Float32Array(n), seen=new Uint8Array(n), heap=new Int32Array(n);
  let length=0;
  const less=(a,b)=>filled[a]<filled[b] || (filled[a]===filled[b] && a<b);
  function push(i,level) {
    filled[i]=level; seen[i]=1;
    let p=length++;
    while(p>0) {
      const q=(p-1)>>1;
      if(!less(i,heap[q])) break;
      heap[p]=heap[q];p=q;
    }
    heap[p]=i;
  }
  function pop() {
    const first=heap[0],last=heap[--length];
    if(length) {
      let p=0;
      while(p*2+1<length) {
        let q=p*2+1;
        if(q+1<length&&less(heap[q+1],heap[q])) q++;
        if(!less(heap[q],last)) break;
        heap[p]=heap[q];p=q;
      }
      heap[p]=last;
    }
    return first;
  }
  // Only actual terrain boundaries are outlets. Drawing a selection region
  // must never lower a natural lake's spill elevation.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)
    if(x===0||x===w-1||y===0||y===h-1)push(y*w+x,heights[y*w+x]);
  while(length) {
    const i=pop(),level=filled[i];
    neighbors(i,w,h,j=>{if(!seen[j]) push(j,Math.max(level,heights[j]));});
  }
  return filled;
}
function neighbors(i,w,h,fn) {
  const x=i%w,y=(i-x)/w;
  if(x>0)fn(i-1);if(x+1<w)fn(i+1);if(y>0)fn(i-w);if(y+1<h)fn(i+w);
}
function grid(field) {
  const scale=Math.min(1,MAX_ANALYSIS_SIDE/Math.max(field.width-1,field.height-1));
  const w=Math.max(1,Math.round((field.width-1)*scale)),h=Math.max(1,Math.round((field.height-1)*scale));
  const heights=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const value=sampleHeight(field,(x+.5)/w,(y+.5)/h);
    if(!Number.isFinite(value))throw Error('Water Body requires finite terrain heights.');
    heights[y*w+x]=value;
  }
  return {w,h,heights};
}
function inside(x,y,points) {
  let yes=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[i],b=points[j];
    if((a.y>y)!==(b.y>y) && x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)yes=!yes;
  }
  return yes;
}
// Convert exact occupied analysis cells to row runs, merging equal runs in
// consecutive rows. Rectangles can represent concave lakes and dry islands
// without triangulating an enormous polygon or generating overlapping quads.
function rectangles(cells,w,h) {
  const runs=[];
  cells.sort((a,b)=>a-b);
  for(let k=0;k<cells.length;) {
    const i=cells[k++],y=Math.floor(i/w),x=i%w;
    let end=x+1;
    while(k<cells.length&&cells[k]===y*w+end&&end<w){end++;k++;}
    runs.push([y,x,end]);
  }
  const rects=[],active=new Map();
  for(const [y,x,end] of runs) {
    const key=x+':'+end,old=active.get(key);
    if(old&&old[3]===y)old[3]=y+1;
    else {const r=[x,y,end,y+1];rects.push(r);active.set(key,r);}
  }
  return rects.map(([x,y,a,b])=>[x/w,y/h,a/w,b/h]);
}

export function waterBody(field,parameters={}) {
  requireTerrain(field);
  const p=placementParameters(definition,parameters),{w,h,heights}=grid(field),n=w*h;
  const manual=p.mode==='Manual region',levels=new Float32Array(n).fill(NaN);
  let region=null;
  if(manual) {
    region=new Uint8Array(n);
    if(p.points.length>=3)for(let y=0;y<h;y++)for(let x=0;x<w;x++)
      region[y*w+x]=inside((x+.5)/w,(y+.5)/h,p.points)?1:0;
  }
  const filled=priorityFlood(heights,w,h),visited=new Uint8Array(n),floodQueue=new Int32Array(n);
  // All modes derive levels from actual depressions; the polygon selects
  // complete basins rather than introducing artificial outlets.
  for(let i=0;i<n;i++) {
    if(visited[i]||filled[i]-heights[i]<=EPS)continue;
    let begin=0,end=1,low=heights[i];floodQueue[0]=i;visited[i]=1;
    while(begin<end) {
      const j=floodQueue[begin++];low=Math.min(low,heights[j]);
      neighbors(j,w,h,k=>{
        if(!visited[k]&&filled[k]===filled[i]&&filled[k]-heights[k]>EPS){
          visited[k]=1;floodQueue[end++]=k;
        }
      });
    }
    const level=low+(filled[i]-low)*p.fill/100;
    for(let j=0;j<end;j++)if(heights[floodQueue[j]]+EPS<level)levels[floodQueue[j]]=level;
  }
  // Partial filling can separate a basin into several independent surfaces.
  const seen=new Uint8Array(n),queue=new Int32Array(n),bodies=[];
  let detected=0,filtered=0;
  for(let i=0;i<n;i++) {
    if(seen[i]||!Number.isFinite(levels[i]))continue;
    const level=levels[i];let begin=0,end=1,low=heights[i],lowest=i;
    seen[i]=1;queue[0]=i;
    while(begin<end) {
      const j=queue[begin++];
      if(heights[j]<low){low=heights[j];lowest=j;}
      neighbors(j,w,h,k=>{if(!seen[k]&&levels[k]===level){seen[k]=1;queue[end++]=k;}});
    }
    const area=end/n*100,depth=level-low;
    detected++;
    if(!manual&&(area<p.minArea||depth<p.minDepth)){filtered++;continue;}
    bodies.push({level,depth,area,lowest,cells:Array.from(queue.subarray(0,end))});
  }
  bodies.sort((a,b)=>b.cells.length-a.cells.length||a.lowest-b.lowest);
  const selectedMode=p.mode==='Automatic (selected)';
  const cellIndex=q=>Math.min(h-1,Math.floor(q.y*h))*w+Math.min(w-1,Math.floor(q.x*w));
  const seeds=new Set(p.points.map(cellIndex));
  // A tiny region can miss analysis cell centres: its vertices still pick
  // wet cells. Incomplete polygons intentionally select nothing.
  const regionSeeds=manual&&p.points.length>=3 ? seeds : new Set();
  const chosen=bodies.map((body,i)=>({...body,number:i+1,selected:
    manual ? p.points.length>=3&&body.cells.some(j=>region[j]||regionSeeds.has(j))
    : !selectedMode||body.cells.some(j=>seeds.has(j))}));
  // Prioritize actual picks so a small selected basin is not lost to the
  // limit on visible candidates. Keep the stable analysis number for UI.
  const ordered=manual||selectedMode?[...chosen.filter(b=>b.selected),...chosen.filter(b=>!b.selected)]:chosen;
  const kept=ordered.slice(0,MAX_WATER_BODIES),omitted=ordered.length-kept.length;
  const selectedOmitted=ordered.slice(MAX_WATER_BODIES).filter(b=>b.selected).length;
  const selectedCount=kept.filter(b=>b.selected).length;
  const metadata=[],selectedLevels=new Float32Array(n).fill(NaN);
  let selectedRectCount=0;
  for(const b of kept) {
    const rects=rectangles(b.cells,w,h);
    if(b.selected) {
      selectedRectCount+=rects.length;
      if(selectedRectCount>MAX_WATER_RECTS)throw Error('Water Body exceeds the surface detail limit. Increase minimum area or select fewer basins.');
      for(const i of b.cells)selectedLevels[i]=b.level;
    }
    metadata.push({number:b.number,level:b.level,depth:b.depth,area:b.area,selected:b.selected,
      center:[(b.lowest%w+.5)/w,(Math.floor(b.lowest/w)+.5)/h],rects});
  }
  const mask=new Float32Array(field.data.length);
  for(let y=0;y<field.height;y++) {
    const row=Math.min(h-1,Math.floor(y/(field.height-1)*h))*w;
    for(let x=0;x<field.width;x++) {
      const level=selectedLevels[row+Math.min(w-1,Math.floor(x/(field.width-1)*w))];
      if(field.data[y*field.width+x]+EPS<level)mask[y*field.width+x]=1;
    }
  }
  return {heightmap:{...field,metadata:{...field.metadata,operation:'water-body',
    waterCandidates:metadata,waterBodies:metadata.filter(b=>b.selected),waterOmitted:omitted,waterAnalysis:[w,h],
    waterDiagnostics:{mode:p.mode,detected,filtered,candidates:chosen.length,selected:selectedCount,selectedOmitted,pointCount:p.points.length}}},
    mask:placementMask(field,mask,'water-mask')};
}
