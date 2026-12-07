import { materialWeights } from "../../engine/nodes/shared/algorithms/materials/material-layers.js";
import { textureVariation } from "../../engine/nodes/shared/algorithms/materials/material-uv.js";
import { materialImageCache, terrainPbrTextures, view } from "../state.js";
import * as THREE from "../../../vendor/three-0.160.0/three.module.js";

// Stage 41.2: GPU-side texture splatting. Uses the same material weights and UV
// parameters as the existing shared material algorithms. Classic remains intact.
let materialShaderRevision = 0;

export function invalidateSplatMaterial() {
  materialShaderRevision += 1;
}

export function createSplatMaterial(heightmapData, triplanar = true) {
  const stops = heightmapData.metadata?.materialLayers;
  const maps = heightmapData.metadata?.materialWeightMaps;
  if (!Array.isArray(stops) || !stops.length || stops.length > 4 ||
      !stops.every(stop => stop.texture && materialImageCache.get(stop.texture)?.pixels)) return false;
  const width = Math.min(1024, Math.max(256, heightmapData.width));
  const height = Math.min(1024, Math.max(256, heightmapData.height));
  const bytes = new Uint8Array(width * height * 4);
  const hasMaps = Array.isArray(maps) && maps.length === stops.length;
  for (let y = 0; y < height; y++) {
    const sy = Math.min(heightmapData.height - 1, Math.floor((1 - (y + .5) / height) * heightmapData.height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(heightmapData.width - 1, Math.floor((x + .5) / width * heightmapData.width));
      const sample = sy * heightmapData.width + sx;
      const weights = hasMaps ? stops.map((_, i) => (maps[i]?.[sample] ?? 0) / 255)
        : materialWeights(heightmapData.data[sample] || 0, stops);
      const sum = weights.reduce((a, b) => a + b, 0) || 1;
      for (let i = 0; i < 4; i++) bytes[(y * width + x) * 4 + i] =
        Math.round(255 * (weights[i] || 0) / sum);
    }
  }
  const weightTex = new THREE.DataTexture(bytes, width, height, THREE.RGBAFormat);
  weightTex.wrapS = weightTex.wrapT = THREE.ClampToEdgeWrapping;
  weightTex.minFilter = THREE.LinearFilter;
  weightTex.magFilter = THREE.LinearFilter;
  weightTex.needsUpdate = true;
  terrainPbrTextures.push(weightTex);
  const textures = stops.map(stop => {
    const tex = new THREE.DataTexture(materialImageCache.get(stop.texture).pixels, 512, 512, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    terrainPbrTextures.push(tex);
    return tex;
  });
  const uniforms = { tfWeights: { value: weightTex } };
  for (let i = 0; i < 4; i++) {
    uniforms[`tfLayer${i}`] = { value: textures[i] || textures[0] };
    const stop = stops[i];
    uniforms[`tfVariation${i}`] = { value: textureVariation(stop) };
    const scale = Number(stop?.textureScale);
    const rotation = Number(stop?.textureRotation);
    const a = (Number.isFinite(rotation) ? rotation : 0) * Math.PI / 180;
    uniforms[`tfTransform${i}`] = { value: new THREE.Vector3(
      Number.isFinite(scale) && scale > 0 ? Math.min(128, Math.max(.05, scale)) : 1,
      Math.cos(a), Math.sin(a)) };
  }
  view.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    // Object-space position/normal keep the projection stable while orbiting the camera.
    shader.vertexShader = shader.vertexShader.replace('void main() {', `
      varying vec2 tfUv;
      varying vec3 tfPosition;
      varying vec3 tfNormal;
      void main() {
        tfUv = uv;
        tfPosition = position;
        tfNormal = normalize(normal);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `
      varying vec2 tfUv;
      varying vec3 tfPosition;
      varying vec3 tfNormal;
      uniform sampler2D tfWeights;
      uniform sampler2D tfLayer0; uniform sampler2D tfLayer1;
      uniform sampler2D tfLayer2; uniform sampler2D tfLayer3;
      uniform vec3 tfTransform0; uniform vec3 tfTransform1;
      uniform vec3 tfTransform2; uniform vec3 tfTransform3;
      uniform float tfVariation0, tfVariation1, tfVariation2, tfVariation3;
      vec2 tfTile(vec2 uv, vec3 t) {
        vec2 p = uv - 0.5;
        return vec2(p.x*t.y-p.y*t.z, p.x*t.z+p.y*t.y)*t.x + 0.5;
      }
      // Terrain plane spans [-1,1] in X/Z. Each projection uses the same
      // tile density, so cliff faces don't stretch the top-down texture.
      float tfHash(vec2 p,float k) { float n=mod(dot(p,vec2(37.0,57.0))+k*101.0,251.0); return mod(n*n,251.0)/251.0; }
      vec3 tfSample(sampler2D tex,vec2 p,float amount) {
        if(amount<=0.0) return texture2D(tex,p).rgb;
        vec2 cell=floor(p), f=smoothstep(vec2(0.0),vec2(1.0),fract(p));
        vec3 result=vec3(0.0);
        for(int j=0;j<2;j++) for(int i=0;i<2;i++) {
          vec2 q=cell+vec2(float(i),float(j));
          vec2 offset=vec2(tfHash(q,0.0),tfHash(q,1.0))-.5;
          float w=(i==0?1.0-f.x:f.x)*(j==0?1.0-f.y:f.y);
          result+=texture2D(tex,p+amount*offset).rgb*w;
        }
        return result;
      }
      vec3 tfTriplanar(sampler2D tex, vec3 t, vec3 blend,float amount) {
        vec3 p = tfPosition * 0.5 + 0.5;
        vec3 x = tfSample(tex, tfTile(vec2(p.z, p.y), t),amount);
        vec3 y = tfSample(tex, tfTile(vec2(p.x, 1.0-p.z), t),amount);
        vec3 z = tfSample(tex, tfTile(vec2(p.x, p.y), t),amount);
        return x * blend.x + y * blend.y + z * blend.z;
      }
      void main() {`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', triplanar ? `
      vec4 tfW = texture2D(tfWeights, tfUv);
      vec3 tfBlend = pow(abs(normalize(tfNormal)), vec3(4.0));
      tfBlend /= max(dot(tfBlend, vec3(1.0)), 0.00001);
      vec3 tfColor = tfTriplanar(tfLayer0, tfTransform0, tfBlend,tfVariation0) * tfW.r
        + tfTriplanar(tfLayer1, tfTransform1, tfBlend,tfVariation1) * tfW.g
        + tfTriplanar(tfLayer2, tfTransform2, tfBlend,tfVariation2) * tfW.b
        + tfTriplanar(tfLayer3, tfTransform3, tfBlend,tfVariation3) * tfW.a;
      diffuseColor.rgb *= tfColor;
    ` : `
      vec4 tfW = texture2D(tfWeights, tfUv);
      vec3 tfColor = tfSample(tfLayer0, tfTile(tfUv, tfTransform0),tfVariation0) * tfW.r
        + tfSample(tfLayer1, tfTile(tfUv, tfTransform1),tfVariation1) * tfW.g
        + tfSample(tfLayer2, tfTile(tfUv, tfTransform2),tfVariation2) * tfW.b
        + tfSample(tfLayer3, tfTile(tfUv, tfTransform3),tfVariation3) * tfW.a;
      diffuseColor.rgb *= tfColor;
    `);
  };
  // A fresh program is needed whenever the texture/uniform objects are rebuilt.
  // Otherwise Three.js can reuse a cached shader bound to disposed textures.
  const revision = materialShaderRevision;
  view.material.customProgramCacheKey = () => `terraforge-splat-${triplanar ? 'triplanar' : 'planar'}-${revision}`;
  view.material.map = null;
  view.material.normalMap = null;
  view.material.roughnessMap = null;
  view.material.bumpMap = null;
  return true;
}
