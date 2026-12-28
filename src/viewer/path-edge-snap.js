/** Screen-space path placement against the actual, possibly uneven preview
 * terrain perimeter. The stored point is always on the normalized rectangle. */
import { Matrix4, Vector4 } from '../../vendor/three-0.160.0/three.module.js';
import { terrainSurfaceSampler } from './meshes/terrain-water.js';

const EPS=1e-8;
const clamp=t=>Math.max(0,Math.min(1,t));
const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
export const snapsToTerrainEdge=type=>type==='road-path'||type==='river-path';

// When adding, continue the path from its previous anchor. When moving a
// source or mouth, use the neighbouring anchor to preserve the intended exit
// direction. Intermediate anchors follow their original position.
export function pathSnapReference(points,kind,grip) {
  if(kind==='place')return points.at(-1)??null;
  if(kind==='insert')return grip?.point??null;
  if(kind!=='point'||!grip)return null;
  const i=grip.index;
  return i===0 ? points[1]??points[0] : i===points.length-1 ? points[i-1] : points[i];
}
function screen(clip,viewport,u,v) {
  if(clip.w<=EPS||Math.abs(clip.z)>clip.w+EPS)return null;
  const x=(clip.x/clip.w+1)*viewport.width/2,y=(1-clip.y/clip.w)*viewport.height/2;
  return Number.isFinite(x)&&Number.isFinite(y)?{x,y,w:clip.w,u,v}:null;
}

// Clip homogeneous edge segments against the camera's near/far planes before
// perspective division. An edge partly behind the camera cannot cause a jump
// to the wrong side of the terrain.
function clipEdge(a,b,viewport) {
  let lo=0,hi=1;
  for(const [f,g] of [[a.clip.z+a.clip.w,b.clip.z+b.clip.w],[a.clip.w-a.clip.z,b.clip.w-b.clip.z],[a.clip.w-EPS,b.clip.w-EPS]]) {
    if(f<0&&g<0)return null;
    if(f<0)lo=Math.max(lo,f/(f-g));
    if(g<0)hi=Math.min(hi,f/(f-g));
    if(lo>hi)return null;
  }
  const at=t=>screen(a.clip.clone().lerp(b.clip,t),viewport,a.u+(b.u-a.u)*t,a.v+(b.v-a.v)*t);
  const x=at(lo),y=at(hi);
  return x&&y?[x,y]:null;
}

// Project the actual rendered mesh perimeter, including low-poly terrain and
// the Height slider's relief. Camera pan and terrain rotation are respected.
export function projectedTerrainBoundary(mesh,camera,viewport) {
  if(!mesh||!camera||mesh.userData.planetMaterial||viewport.width<=0||viewport.height<=0)return null;
  const geometry=mesh.geometry,pos=geometry.attributes.position;
  const w=geometry.parameters?.widthSegments,h=geometry.parameters?.heightSegments;
  if(!Number.isInteger(w)||w<1||!Number.isInteger(h)||h<1||pos.count!==(w+1)*(h+1))return null;
  mesh.updateWorldMatrix(true,false);camera.updateMatrixWorld(true);
  const matrix=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
  const vertex=(x,y)=>{
    const i=y*(w+1)+x;
    return {u:x/w,v:y/h,clip:new Vector4(pos.getX(i),pos.getY(i),pos.getZ(i),1).applyMatrix4(matrix)};
  };
  const corners=[];
  for(let x=0;x<w;x++)corners.push(vertex(x,0));
  for(let y=0;y<h;y++)corners.push(vertex(w,y));
  for(let x=w;x>0;x--)corners.push(vertex(x,h));
  for(let y=h;y>0;y--)corners.push(vertex(0,y));
  const edges=[];
  for(let i=0;i<corners.length;i++){
    const edge=clipEdge(corners[i],corners[(i+1)%corners.length],viewport);
    if(edge)edges.push(edge);
  }
  const sample=terrainSurfaceSampler(geometry);
  const project=point=>{
    if(!point)return null;
    return screen(new Vector4(2*point.x-1,sample(point.x,point.y),2*point.y-1,1).applyMatrix4(matrix),viewport,point.x,point.y);
  };
  return {edges,project};
}

// A projected edge is a straight line, but linear screen-space interpolation
// is not linear on a perspective terrain. Correct using the clip-space W of
// both endpoints so the saved UV corresponds to the real 3D intersection.
function uvOnEdge(a,b,t) {
  const ratio=(t/b.w)/((1-t)/a.w+t/b.w);
  return {x:clamp(a.u+(b.u-a.u)*ratio),y:clamp(a.v+(b.v-a.v)*ratio)};
}
export function snapProjectedBoundary(edges,pointer,reference=null) {
  if(!Number.isFinite(pointer?.x)||!Number.isFinite(pointer?.y))return null;
  let nearest=null,bestDist=Infinity,intersection=null,bestT=-Infinity;
  for(const [a,b] of edges) {
    const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
    if(len<EPS)continue;
    const t=clamp(((pointer.x-a.x)*dx+(pointer.y-a.y)*dy)/len);
    const dist=(pointer.x-a.x-t*dx)**2+(pointer.y-a.y-t*dy)**2;
    if(dist<bestDist){bestDist=dist;nearest=uvOnEdge(a,b,t);}
    if(!reference)continue;
    const rx=pointer.x-reference.x,ry=pointer.y-reference.y;
    const det=cross(rx,ry,dx,dy);
    if(Math.abs(det)<EPS)continue;
    const ax=a.x-reference.x,ay=a.y-reference.y;
    const along=cross(ax,ay,dx,dy)/det,edgeT=cross(ax,ay,rx,ry)/det;
    // The last intersection on the path is the rim closest to the outside
    // click. If there is no crossing, use the closest projected edge instead.
    if(along>EPS&&along<=1+EPS&&edgeT>=-EPS&&edgeT<=1+EPS&&along>bestT) {
      bestT=along;intersection=uvOnEdge(a,b,clamp(edgeT));
    }
  }
  return intersection??nearest;
}
export function snapPathEdge(mesh,camera,viewport,pointer,reference) {
  const boundary=projectedTerrainBoundary(mesh,camera,viewport);
  return boundary?snapProjectedBoundary(boundary.edges,pointer,boundary.project(reference)):null;
}
