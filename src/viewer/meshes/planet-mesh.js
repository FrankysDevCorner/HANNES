/** Stage 37 experimental spherical visualization, without changing heightmap evaluation. */
import * as THREE from "../../../vendor/three-0.160.0/three.module.js";
import { $ } from "../../shared/dom.js";
import { disposeTerrainCutaway, syncTerrainCutaway } from "./terrain-cutaway.js";
import { disposeTerrainWater, syncTerrainWater } from "./terrain-water.js";
import { view } from "../state.js";

export function buildPlanet(heightmap, { relief = 0.16, seaLevel = 0.45, ocean = true } = {}) {
  const w = heightmap.width, h = heightmap.height;
  const lon = Math.min(256, Math.max(32, w - 1));
  const lat = Math.min(128, Math.max(16, h - 1));
  const geometry = new THREE.SphereGeometry(1, lon, lat);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  // Bilinear interpolation with periodic longitude and shared polar samples.
  const sample = (u, v) => {
    const periodic = heightmap.metadata?.spherical === true;
    const x = (periodic ? (((u % 1) + 1) % 1) : Math.max(0, Math.min(1, u))) * (w - 1);
    const y = Math.max(0, Math.min(h - 1, (1 - v) * (h - 1)));
    const x0 = Math.floor(x), x1 = periodic ? (x0 + 1) % (w - 1) : Math.min(w - 1, x0 + 1);
    const y0 = Math.floor(y), y1 = Math.min(h - 1, y0 + 1);
    const tx = x - x0, ty = y - y0;
    const at = (xx, yy) => { const z = Number(heightmap.data[yy * w + xx]); return Number.isFinite(z) ? z : 0; };
    return (at(x0,y0)*(1-tx)+at(x1,y0)*tx)*(1-ty) + (at(x0,y1)*(1-tx)+at(x1,y1)*tx)*ty;
  };
  for (let i = 0; i < position.count; i++) {
    const z = sample(uv.getX(i), uv.getY(i));
    const elevation = ocean ? Math.max(z, seaLevel) : z;
    const radius = 1 + (elevation - 0.5) * relief;
    position.setXYZ(i, position.getX(i) * radius, position.getY(i) * radius, position.getZ(i) * radius);
    if (ocean && z < seaLevel) color.setRGB(0.025, 0.13 + z * 0.12, 0.27 + z * 0.18);
    else if (z < 0.58) color.setRGB(0.18 + z * 0.24, 0.27 + z * 0.35, 0.13 + z * 0.12);
    else if (z < 0.78) color.setRGB(0.37 + z * 0.28, 0.32 + z * 0.23, 0.25 + z * 0.17);
    else color.setRGB(0.68 + z * 0.28, 0.7 + z * 0.26, 0.73 + z * 0.25);
    colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  // SphereGeometry duplicates vertices at the seam and poles for UVs.
  // Merge their normals so the lighting does not reveal the longitude seam.
  const normals = geometry.attributes.normal;
  const stride = lon + 1;
  for (let row = 0; row <= lat; row++) {
    const a = row * stride, b = a + lon;
    const nx = normals.getX(a)+normals.getX(b), ny = normals.getY(a)+normals.getY(b), nz = normals.getZ(a)+normals.getZ(b);
    const len = Math.hypot(nx,ny,nz)||1;
    normals.setXYZ(a,nx/len,ny/len,nz/len);
    normals.setXYZ(b,nx/len,ny/len,nz/len);
  }
  for (const row of [0,lat]) {
    let nx=0,ny=0,nz=0;
    for(let col=0;col<=lon;col++){const i=row*stride+col;nx+=normals.getX(i);ny+=normals.getY(i);nz+=normals.getZ(i);}
    const len=Math.hypot(nx,ny,nz)||1;
    for(let col=0;col<=lon;col++) normals.setXYZ(row*stride+col,nx/len,ny/len,nz/len);
  }

  if (view.mesh) {
    disposeTerrainCutaway();
    disposeTerrainWater();
    view.scene.remove(view.mesh);
    view.geometry?.dispose();
    if (view.mesh.userData.planetMaterial) view.mesh.material.dispose();
  }
  view.geometry = geometry;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  view.mesh = new THREE.Mesh(geometry, material);
  view.mesh.userData.planetMaterial = true;
  view.mesh.userData.planetSettings = { relief, seaLevel, ocean };
  view.scene.add(view.mesh);
  syncTerrainCutaway($("terrain-cutaway"), heightmap);
  syncTerrainWater($("terrain-water"),heightmap);
  if (view.brushCursor) view.brushCursor.visible = false;
}
