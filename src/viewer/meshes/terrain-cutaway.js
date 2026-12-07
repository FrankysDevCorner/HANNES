/** Optional presentation-only terrain block. Never alters the surface or export data. */
import * as THREE from '../../../vendor/three-0.160.0/three.module.js';
import { view } from '../state.js';
import { isPaintedScalarField } from '../field-preview.js';

// A separate mesh with exact top-edge samples, four outward-facing walls and a bottom.
// Strata are illustrative, not simulated geology. Cost scales with perimeter, not area.
export function createCutawayGeometry(surface) {
  const p = surface.attributes.position;
  const cols = surface.parameters.widthSegments + 1;
  const rows = surface.parameters.heightSegments + 1;
  if (cols < 2 || rows < 2 || p.count !== cols * rows) return null;
  const edges = [
    Array.from({length:cols}, (_,i)=>i),
    Array.from({length:rows}, (_,i)=>i*cols+cols-1),
    Array.from({length:cols}, (_,i)=>(rows-1)*cols+cols-1-i),
    Array.from({length:rows}, (_,i)=>(rows-1-i)*cols),
  ];
  // Use the entire surface minimum so the base never intersects a deep interior valley.
  let min = Infinity;
  for (let i=0;i<p.count;i++) { const y=p.getY(i); if (!Number.isFinite(y)) return null; min=Math.min(min,y); }
  const bottom = min - .24;
  const colors = [0x49382e,0x806047,0x5d493b,0xa18a65,0x6b513c].map(c=>new THREE.Color(c));
  const positions=[], rgb=[], indices=[];
  const vertex=(x,y,z,c)=>{const i=positions.length/3;positions.push(x,y,z);rgb.push(c.r,c.g,c.b);return i;};
  const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
  const level=(i,k)=>k===5?p.getY(i):k===4? p.getY(i)-.035:bottom+(min-bottom)*[0,.23,.47,.73][k];
  for (const edge of edges) {
    for (let band=0;band<5;band++) {
      const start=positions.length/3;
      for (const i of edge) {
        const x=p.getX(i),z=p.getZ(i);
        const variation=1+.07*Math.sin(x*17+z*13+band*1.7)+.035*Math.sin(x*43-z*39);
        const c=colors[band].clone().multiplyScalar(variation);
        vertex(x,level(i,band+1),z,c);vertex(x,level(i,band),z,c);
      }
      for(let j=0;j<edge.length-1;j++){const a=start+2*j;quad(a,a+2,a+3,a+1);}
    }
  }
  // Match every wall segment along the bottom, avoiding T-junctions.
  const perimeter=edges.flatMap(edge=>edge.slice(0,-1));
  const base=perimeter.map(i=>vertex(p.getX(i),bottom,p.getZ(i),colors[0]));
  const center=vertex((p.getX(0)+p.getX(p.count-1))/2,bottom,(p.getZ(0)+p.getZ(p.count-1))/2,colors[0]);
  for(let i=0;i<base.length;i++) indices.push(center,base[i],base[(i+1)%base.length]);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return geometry;
}

export function disposeTerrainCutaway(mesh=view.mesh) {
  const block=mesh?.userData.cutaway;
  if (!block) return;
  mesh.remove(block);block.geometry.dispose();block.material.dispose();delete mesh.userData.cutaway;
}
export function syncTerrainCutaway(control, result=view.heightmap, mesh=view.mesh) {
  const eligible=Boolean(mesh && result && !result.metadata?.spherical && !mesh.userData.planetMaterial && !isPaintedScalarField(result) && result.width>1 && result.height>1);
  control.disabled=!eligible;
  if (!eligible || !control.checked) { disposeTerrainCutaway(mesh); return; }
  if (mesh.userData.cutaway) return;
  const geometry=createCutawayGeometry(mesh.geometry);
  if (!geometry) return;
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,wireframe:mesh.material.wireframe});
  const block=new THREE.Mesh(geometry,material);
  // Child transform follows auto-rotation; sculpt raycasts explicitly ignore children.
  mesh.add(block);mesh.userData.cutaway=block;
}
