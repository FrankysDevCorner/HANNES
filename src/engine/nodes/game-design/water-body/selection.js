// Match the exact analysis-cell rectangles. Each basin has one canonical pick.
export function containsWaterPoint(body,point) {
  return body.rects.some(([x,y,a,b])=>point.x>=x&&point.x<a&&point.y>=y&&point.y<b);
}
export function toggleWaterBody(points,body) {
  const others=points.filter(point=>!containsWaterPoint(body,point));
  if(others.length!==points.length)return others;
  return [...others,{x:body.center[0],y:body.center[1]}];
}
