import { materialWeights } from "../../engine/nodes/shared/algorithms/materials/material-layers.js";
import { textureVariation, macroVariation } from "../../engine/nodes/shared/algorithms/materials/material-uv.js";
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
  const uniforms = { hannesWeights: { value: weightTex }, hannesMacro: { value: new THREE.Vector4(...Array.from({length:4},(_,i)=>macroVariation(stops[i]))) } };
  for (let i = 0; i < 4; i++) {
    uniforms[`hannesLayer${i}`] = { value: textures[i] || textures[0] };
    const stop = stops[i];
    uniforms[`hannesVariation${i}`] = { value: textureVariation(stop) };
    const scale = Number(stop?.textureScale);
    const rotation = Number(stop?.textureRotation);
    const a = (Number.isFinite(rotation) ? rotation : 0) * Math.PI / 180;
    uniforms[`hannesTransform${i}`] = { value: new THREE.Vector3(
      Number.isFinite(scale) && scale > 0 ? Math.min(128, Math.max(.05, scale)) : 1,
      Math.cos(a), Math.sin(a)) };
  }
  view.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    // Object-space position/normal keep the projection stable while orbiting the camera.
    shader.vertexShader = shader.vertexShader.replace('void main() {', `
      varying vec2 hannesUv;
      varying vec3 hannesPosition;
      varying vec3 hannesNormal;
      void main() {
        hannesUv = uv;
        hannesPosition = position;
        hannesNormal = normalize(normal);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `
      varying vec2 hannesUv;
      varying vec3 hannesPosition;
      varying vec3 hannesNormal;
      uniform sampler2D hannesWeights;
      uniform sampler2D hannesLayer0; uniform sampler2D hannesLayer1;
      uniform sampler2D hannesLayer2; uniform sampler2D hannesLayer3;
      uniform vec3 hannesTransform0; uniform vec3 hannesTransform1;
      uniform vec3 hannesTransform2; uniform vec3 hannesTransform3;
      uniform float hannesVariation0, hannesVariation1, hannesVariation2, hannesVariation3;
      uniform vec4 hannesMacro;
      vec2 hannesTile(vec2 uv, vec3 t) {
        vec2 p = uv - 0.5;
        return vec2(p.x*t.y-p.y*t.z, p.x*t.z+p.y*t.y)*t.x + 0.5;
      }
      // Terrain plane spans [-1,1] in X/Z. Each projection uses the same
      // tile density, so cliff faces don't stretch the top-down texture.
      float hannesHash(vec2 p,float k) { float n=mod(dot(p,vec2(37.0,57.0))+k*101.0,251.0); return mod(n*n,251.0)/251.0; }
      float hannesMacroNoise(vec2 uv,float n,float seed) {
        vec2 p=fract(uv)*n,cell=floor(p),f=smoothstep(vec2(0.0),vec2(1.0),fract(p));
        float a=mix(hannesHash(mod(cell,n),seed),hannesHash(mod(cell+vec2(1.0,0.0),n),seed),f.x);
        float b=mix(hannesHash(mod(cell+vec2(0.0,1.0),n),seed),hannesHash(mod(cell+vec2(1.0),n),seed),f.x);
        return mix(a,b,f.y);
      }
      vec4 hannesMacroFactors(vec2 uv) {
        if(dot(hannesMacro,vec4(1.0))<=0.0)return vec4(1.0);
        vec2 p=vec2(uv.x,1.0-uv.y);
        float field=.72*hannesMacroNoise(p,4.0,3.0)+.28*hannesMacroNoise(p,9.0,7.0);
        // Texture samples are linear; the CPU bake modulates encoded sRGB.
        return pow(vec4(1.0)+.34*hannesMacro*(2.0*field-1.0),vec4(2.2));
      }
      vec3 hannesSample(sampler2D tex,vec2 p,float amount) {
        if(amount<=0.0) return texture2D(tex,p).rgb;
        vec2 cell=floor(p), f=smoothstep(vec2(0.0),vec2(1.0),fract(p));
        vec3 result=vec3(0.0);
        for(int j=0;j<2;j++) for(int i=0;i<2;i++) {
          vec2 q=cell+vec2(float(i),float(j));
          vec2 offset=vec2(hannesHash(q,0.0),hannesHash(q,1.0))-.5;
          float w=(i==0?1.0-f.x:f.x)*(j==0?1.0-f.y:f.y);
          result+=texture2D(tex,p+amount*offset).rgb*w;
        }
        return result;
      }
      vec3 hannesTriplanar(sampler2D tex, vec3 t, vec3 blend,float amount) {
        vec3 p = hannesPosition * 0.5 + 0.5;
        vec3 x = hannesSample(tex, hannesTile(vec2(p.z, p.y), t),amount);
        vec3 y = hannesSample(tex, hannesTile(vec2(p.x, 1.0-p.z), t),amount);
        vec3 z = hannesSample(tex, hannesTile(vec2(p.x, p.y), t),amount);
        return x * blend.x + y * blend.y + z * blend.z;
      }
      void main() {`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', triplanar ? `
      vec4 hannesW = texture2D(hannesWeights, hannesUv) * hannesMacroFactors(hannesUv);
      vec3 hannesBlend = pow(abs(normalize(hannesNormal)), vec3(4.0));
      hannesBlend /= max(dot(hannesBlend, vec3(1.0)), 0.00001);
      vec3 hannesColor = hannesTriplanar(hannesLayer0, hannesTransform0, hannesBlend,hannesVariation0) * hannesW.r
        + hannesTriplanar(hannesLayer1, hannesTransform1, hannesBlend,hannesVariation1) * hannesW.g
        + hannesTriplanar(hannesLayer2, hannesTransform2, hannesBlend,hannesVariation2) * hannesW.b
        + hannesTriplanar(hannesLayer3, hannesTransform3, hannesBlend,hannesVariation3) * hannesW.a;
      diffuseColor.rgb *= hannesColor;
    ` : `
      vec4 hannesW = texture2D(hannesWeights, hannesUv) * hannesMacroFactors(hannesUv);
      vec3 hannesColor = hannesSample(hannesLayer0, hannesTile(hannesUv, hannesTransform0),hannesVariation0) * hannesW.r
        + hannesSample(hannesLayer1, hannesTile(hannesUv, hannesTransform1),hannesVariation1) * hannesW.g
        + hannesSample(hannesLayer2, hannesTile(hannesUv, hannesTransform2),hannesVariation2) * hannesW.b
        + hannesSample(hannesLayer3, hannesTile(hannesUv, hannesTransform3),hannesVariation3) * hannesW.a;
      diffuseColor.rgb *= hannesColor;
    `);
  };
  // A fresh program is needed whenever the texture/uniform objects are rebuilt.
  // Otherwise Three.js can reuse a cached shader bound to disposed textures.
  const revision = materialShaderRevision;
  view.material.customProgramCacheKey = () => `hannes-splat-${triplanar ? 'triplanar' : 'planar'}-${revision}`;
  view.material.map = null;
  view.material.normalMap = null;
  view.material.roughnessMap = null;
  view.material.bumpMap = null;
  return true;
}
