/** Static water visualization only. A child of the displayed terrain follows
 * its rotation, but is ignored by terrain picking and never exported. */
import * as THREE from '../../../vendor/three-0.160.0/three.module.js';
import { previewElevation, isPaintedScalarField } from '../field-preview.js';
import { view } from '../state.js';
import { edgeExtension } from '../../engine/nodes/game-design/road-path/edge-extension.js';

const clamp=n=>Math.min(1,Math.max(0,n));

// Sample the actual preview mesh's triangles, including its reduced-resolution
// or low-poly geometry. This matches the terrain's render depth, not just the
// native heightmap's interpolated values.
export function terrainSurfaceSampler(geometry) {
  const pos=geometry.attributes.position;
  const w=geometry.parameters.widthSegments,h=geometry.parameters.heightSegments;
  return (u,v)=>{
    if(u<0||u>1||v<0||v>1)return NaN;
    const x=u*w,z=v*h,ix=Math.min(w-1,Math.floor(x)),iz=Math.min(h-1,Math.floor(z));
    const dx=x-ix,dz=z-iz,a=iz*(w+1)+ix;
    const tl=pos.getY(a),tr=pos.getY(a+1),bl=pos.getY(a+w+1),br=pos.getY(a+w+2);
    return dx+dz<=1?tl+dx*(tr-tl)+dz*(bl-tl):br+(1-dx)*(bl-br)+(1-dz)*(tr-br);
  };
}
function geometryOf(positions,indices) {
  if(!indices.length)return null;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  // Matching Game's water lighting: horizontal normals even on graded rivers.
  const normals=new Float32Array(positions.length);
  for(let i=1;i<normals.length;i+=3)normals[i]=1;
  geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));
  geometry.computeBoundingSphere();
  return geometry;
}
export function lakeGeometry(body,amplitude,field) {
  const positions=[],indices=[],y=previewElevation(body.level,amplitude,field);
  if(!Number.isFinite(y))return null;
  for(const [x,z,a,b] of body.rects) {
    const i=positions.length/3;
    positions.push(2*x-1,y,2*z-1,2*a-1,y,2*z-1,2*a-1,y,2*b-1,2*x-1,y,2*b-1);
    indices.push(i,i+2,i+1,i,i+3,i+2);
  }
  return geometryOf(positions,indices);
}
// Clip each ribbon triangle to the terrain rectangle instead of clamping
// independent vertices (which shortens an oblique river mouth). Preserve
// the interpolated elevation of each exact edge intersection.
function clipTriangle(triangle,positions,indices) {
  let poly=triangle;
  for(const [axis,bound,sign] of [[0,0,1],[0,1,-1],[2,0,1],[2,1,-1]]) {
    if(!poly.length)return;
    const next=[];
    let a=poly.at(-1),insideA=sign*(a[axis]-bound)>=0;
    for(const b of poly) {
      const insideB=sign*(b[axis]-bound)>=0;
      if(insideA!==insideB) {
        const t=(bound-a[axis])/(b[axis]-a[axis]);
        const q=a.map((v,k)=>v+(b[k]-v)*t);
        q[axis]=bound;
        next.push(q);
      }
      if(insideB)next.push(b);
      a=b;insideA=insideB;
    }
    poly=next;
  }
  for(let i=1;i+1<poly.length;i++) {
    const [a,b,c]=[poly[0],poly[i],poly[i+1]];
    const area=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
    if(Math.abs(area)<1e-14)continue;
    const start=positions.length/3;
    for(const q of [a,b,c])positions.push(2*clamp(q[0])-1,q[1],2*clamp(q[2])-1);
    indices.push(start,start+1,start+2);
  }
}
function connectSections(a,b,positions,indices) {
  clipTriangle([a[0],b[0],a[1]],positions,indices);
  clipTriangle([a[1],b[0],b[1]],positions,indices);
}
export function riverGeometry(river,amplitude,sample) {
  const positions=[],indices=[];
  const path=river.points,reach=river.width*.5+river.shoulder,half=river.width*.5+river.shoulder*.5;
  let previous=null,startCap=null;
  for(let i=0;i<path.length;i++) {
    const [u,v]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    if(length<1e-10){previous=null;continue;}
    const tx=dx/length,tz=dz/length,sx=-tz,sz=tx;
    const bed=sample(u,v);
    if(!Number.isFinite(bed)){previous=null;continue;}
    let level=bed+river.depth*.8*amplitude;
    // Same bank-cap rule as HANNES Game's static river ribbon.
    for(const sign of [-1,1]) {
      const bank=sample(u+sx*reach*sign,v+sz*reach*sign);
      if(Number.isFinite(bank))level=Math.min(level,bed+(bank-bed)*.8);
    }
    if(level<=bed+1e-7){previous=null;continue;}
    const section=(x,z)=>[[x-sx*half,level,z-sz*half],[x+sx*half,level,z+sz*half]];
    const current=section(u,v);
    if(i===0) {
      const distance=edgeExtension(u,v,-tx,-tz,half,1,1);
      if(distance>0)startCap=section(u-tx*distance,v-tz*distance);
    }
    if(previous) {
      if(i===1&&startCap)connectSections(startCap,previous,positions,indices);
      connectSections(previous,current,positions,indices);
    }
    if(previous&&i===path.length-1) {
      const distance=edgeExtension(u,v,tx,tz,half,1,1);
      if(distance>0)connectSections(current,section(u+tx*distance,v+tz*distance),positions,indices);
    }
    previous=current;
  }
  return geometryOf(positions,indices);
}

export function createWaterGroup(field,amplitude,terrainGeometry) {
  const data=field?.metadata?.waterPreview;
  if(!data||field.metadata.spherical||isPaintedScalarField(field)||!(data.bodies.length||data.rivers.length))return null;
  const group=new THREE.Group();
  group.name='Water preview';
  const material=new THREE.MeshStandardMaterial({color:0x2586ad,roughness:.32,metalness:0,
    transparent:true,opacity:.76,depthTest:true,depthWrite:false,side:THREE.DoubleSide});
  const sample=terrainSurfaceSampler(terrainGeometry);
  const add=(geometry,name)=>{
    if(!geometry)return;
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=name; group.add(mesh);
  };
  data.bodies.forEach((body,i)=>add(lakeGeometry(body,amplitude,field),'Lake '+(i+1)));
  data.rivers.forEach((river,i)=>add(riverGeometry(river,amplitude,sample),'River '+(i+1)));
  if(!group.children.length){material.dispose();return null;}
  group.userData.waterMaterial=material;
  return group;
}
export function disposeTerrainWater(mesh=view.mesh) {
  const group=mesh?.userData.waterPreview;
  if(!group)return;
  mesh.remove(group);
  group.children.forEach(child=>child.geometry.dispose());
  group.userData.waterMaterial.dispose();
  delete mesh.userData.waterPreview;
}
export function syncTerrainWater(control,result=view.heightmap,mesh=view.mesh,amplitude=1) {
  if(!control)return;
  if(mesh&&result&&!mesh.userData.planetMaterial&&!mesh.userData.waterPreview) {
    const group=createWaterGroup(result,amplitude,mesh.geometry);
    if(group){mesh.add(group);mesh.userData.waterPreview=group;}
  }
  const group=mesh?.userData.waterPreview;
  control.disabled=!group;
  if(group)group.visible=control.checked;
  const omitted=result?.metadata?.waterPreview?.omitted??0;
  if(control.parentElement) {
    control.parentElement.hidden=!group&&!omitted;
    control.parentElement.title=omitted?'Show Water · '+omitted+' surfaces omitted by preview limits or unsupported terrain':'Show Water';
  }
}
