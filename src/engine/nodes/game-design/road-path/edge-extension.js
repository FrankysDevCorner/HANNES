/** Distance to extend a terminal cross-section past the terrain boundary.
 * x/y and width/height use the caller's coordinate units; dx/dy is the outward
 * unit tangent. A corner needs to clear only one of its two boundary planes.
 * A cap parallel to an edge is not extended. Interior endpoints stay rounded.
 */
export function edgeExtension(x,y,dx,dy,reach,w,h) {
  const epsilon=1e-8*Math.max(w,h);
  let length=Infinity;
  if ((x<=epsilon&&dx< -1e-10)||(x>=w-epsilon&&dx>1e-10))
    length=Math.min(length,reach*Math.abs(dy/dx));
  if ((y<=epsilon&&dy< -1e-10)||(y>=h-epsilon&&dy>1e-10))
    length=Math.min(length,reach*Math.abs(dx/dy));
  // A nearly grazing tangent may imply an enormous intersection distance.
  // Past the diagonal plus the radius the strip cannot touch the terrain.
  return Number.isFinite(length)?Math.min(length,Math.hypot(w,h)+reach):0;
}
