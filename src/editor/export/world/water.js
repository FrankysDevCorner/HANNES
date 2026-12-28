import { waterBody } from '../../../engine/nodes/game-design/water-body/implementation.js';
import { roadSpans } from '../../../engine/nodes/game-design/road-path/implementation.js';

// Use the same flattened curve as the actual Studio channel. Resample by arc
// length so Game can build a bounded ribbon against its final terrain geometry.
export function riverRecord(field, p, size, amplitude) {
  if (p.points.length < 2 || p.depth <= 0) return null;
  if (field.width !== field.height) throw Error('River export requires a square terrain raster.');
  const w = field.width - 1;
  const lines = roadSpans(p.points,p.shape,w,w);
  const points = [lines[0][0]];
  for (const line of lines) points.push(...line.slice(1));
  const lengths = [0];
  for (let i=1;i<points.length;i++) lengths.push(lengths.at(-1)+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
  const total = lengths.at(-1);
  if (!(total > 0)) return null;
  const width = p.width*size/100;
  const shoulder = p.shoulder*size/100;
  const count = Math.min(256,Math.max(1,Math.ceil(total/w*size/Math.max(.25,Math.min(1,width/2)))));
  const path = [];
  let i=1;
  for (let j=0;j<=count;j++) {
    const s = j/count*total;
    while (i<points.length-1 && lengths[i]<s) i++;
    const a=points[i-1],b=points[i],t=(s-lengths[i-1])/(lengths[i]-lengths[i-1]);
    path.push([Math.max(0,Math.min(1,(a.x+(b.x-a.x)*t)/w)),Math.max(0,Math.min(1,(a.y+(b.y-a.y)*t)/w))]);
  }
  const depth=Math.min(50,p.depth*size*.4*amplitude*.6);
  if (depth < .000001) return null;
  return { points:path,width,shoulder,depth };
}


// The final terrain determines the water elevation, also when a downstream
// height transform changes the originally evaluated water node's surface.
export function evaluatedWaterField(field,result,p) {
  return result?.data && result.data!==field.data ? waterBody(result,p).heightmap : field;
}
