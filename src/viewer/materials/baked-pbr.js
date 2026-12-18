import { macroColorFactor } from "../../engine/nodes/shared/algorithms/materials/material-uv.js";
import { blendedTangentNormal, materialWeights } from "../../engine/nodes/shared/algorithms/materials/material-layers.js";
import { terrainPbrTextures, view } from "../state.js";
import * as THREE from "../../../vendor/three-0.160.0/three.module.js";
import { sampleMaterialImage } from "./image-sampling.js";

export function disposeTerrainPbrTextures() {
  for (const texture of terrainPbrTextures) texture.dispose();
  terrainPbrTextures.length = 0;
  view.material.map = null;
  view.material.metalnessMap = null;
  view.material.emissiveMap = null;
  view.material.normalMap = null;
  view.material.roughnessMap = null;
  view.material.bumpMap = null;
}

export function bakeTerrainPbrMaps(heightmapData) {
  const stops = heightmapData.metadata.materialLayers;
  const maps = heightmapData.metadata.materialWeightMaps;
  const sourceImage = heightmapData.metadata.sourceColorImage;
  const projection = heightmapData.metadata.sourceColorProjection;
  const useSource = sourceImage && sourceImage.width > 0 && sourceImage.height > 0 &&
    sourceImage.data?.length === sourceImage.width * sourceImage.height * 4;
  const hasMaps = Array.isArray(maps) && maps.length === stops.length;
  // Keep the 3D material preview independent from the high-resolution export.
  // 1024 is a bounded preview budget; export retains its existing 4096 limit.
  const width = Math.min(1024, Math.max(512, heightmapData.width));
  const height = Math.min(1024, Math.max(512, heightmapData.height));
  const color = new Uint8Array(width * height * 4);
  const normal = new Uint8Array(width * height * 4);
  const rough = new Uint8Array(width * height * 4);
  const metal = new Uint8Array(width * height * 4);
  const bump = new Uint8Array(width * height * 4);
  const colors = stops.map((stop) =>
    [1, 3, 5].map((j) => parseInt(stop.color.slice(j, j + 2), 16) / 255),
  );
  for (let row = 0; row < height; row++) {
    // DataTexture's bottom row maps to UV.v=0; terrain z increases with row.
    const v = (row + 0.5) / height;
    const z = Math.min(heightmapData.height - 1, Math.floor((1 - v) * heightmapData.height));
    for (let col = 0; col < width; col++) {
      const u = (col + 0.5) / width;
      const x = Math.min(heightmapData.width - 1, Math.floor(u * heightmapData.width));
      const sample = z * heightmapData.width + x;
      const value = heightmapData.data[sample] || 0;
      const weights = hasMaps
        ? stops.map((_, k) => (maps[k]?.[sample] ?? 0) / 255)
        : materialWeights(value, stops);
      let total = 0, r = 0, g = 0, b = 0, roughness = 0, metallic = 0, bumpHeight = 0;
      for (let k = 0; k < stops.length; k++) {
        const w = weights[k];
        if (w <= 0) continue;
        let c;
        if (useSource && k === 0 && stops.length === 1) {
          // UV transformation only affects the source image; terrain geometry stays unchanged.
          const angle = (projection?.rotation ?? 0) * Math.PI / 180;
          const cos = Math.cos(angle), sin = Math.sin(angle);
          const tx = u - 0.5, ty = (1 - v) - 0.5;
          const scale = projection?.scale ?? 1;
          let pu = (tx * cos - ty * sin) * scale + 0.5 + (projection?.offsetX ?? 0);
          let pv = (tx * sin + ty * cos) * scale + 0.5 + (projection?.offsetY ?? 0);
          if (projection?.wrap === "clamp") {
            pu = Math.max(0, Math.min(1, pu)); pv = Math.max(0, Math.min(1, pv));
          } else {
            pu = ((pu % 1) + 1) % 1; pv = ((pv % 1) + 1) % 1;
          }
          const sx = Math.min(sourceImage.width - 1, Math.floor(pu * sourceImage.width));
          const sy = Math.min(sourceImage.height - 1, Math.floor(pv * sourceImage.height));
          const offset = (sy * sourceImage.width + sx) * 4;
          const alpha = sourceImage.data[offset + 3] / 255;
          c = [0, 1, 2].map(channel => sourceImage.data[offset + channel] * alpha / 255);
        } else c = sampleMaterialImage(stops[k], u, 1 - v) ?? colors[k];
        const macro = macroColorFactor(stops[k],u,1-v);
        if(macro!==1)c=c.map(channel=>Math.max(0,Math.min(1,channel*macro)));
        const ao = sampleMaterialImage(stops[k],u,1-v,"aoMap");
        if(ao)c=c.map(channel=>channel*ao[0]);
        r += w * c[0];
        g += w * c[1];
        b += w * c[2];
        const roughMap=sampleMaterialImage(stops[k],u,1-v,"roughnessMap");
        const metalMap=sampleMaterialImage(stops[k],u,1-v,"metallicMap");
        const bumpMap=sampleMaterialImage(stops[k],u,1-v,"bumpMap");
        // Treat the layer roughness as an artist-controlled scale over the
        // roughness map, so changing the value remains visible with a PBR Set.
        const roughnessScale = Math.max(.04, Math.min(1, Number(stops[k].roughness) || 1));
        roughness += w * (roughMap ? roughMap[0] * roughnessScale : roughnessScale);
        metallic+=w*(metalMap?.[0]??Math.max(0,Math.min(1,Number(stops[k].metallic)||0)));
        bumpHeight+=w*(bumpMap?.[0]??.5);
        total += w;
      }
      const offset = (row * width + col) * 4;
      color[offset] = Math.round((255 * r) / (total || 1));
      color[offset + 1] = Math.round((255 * g) / (total || 1));
      color[offset + 2] = Math.round((255 * b) / (total || 1));
      color[offset + 3] = 255;
      const n = blendedTangentNormal(stops, weights, (stop) =>
        sampleMaterialImage(stop, u, 1 - v, "normalMap"),
      );
      normal[offset] = Math.round(255 * (n[0] * 0.5 + 0.5));
      normal[offset + 1] = Math.round(255 * (n[1] * 0.5 + 0.5));
      normal[offset + 2] = Math.round(255 * (n[2] * 0.5 + 0.5));
      normal[offset + 3] = 255;
      const roughByte = Math.round(255 * roughness / (total || 1));
      rough[offset] = roughByte;
      rough[offset + 1] = roughByte;
      rough[offset + 2] = roughByte;
      rough[offset + 3] = 255;
      const m = Math.round(255 * metallic / (total || 1));
      metal.set([m,m,m,255],offset);
      const bumpByte=Math.round(255*bumpHeight/(total||1));
      bump.set([bumpByte,bumpByte,bumpByte,255],offset);
    }
  }
  const makeTexture = (bytes, srgb = false) => {
    const texture = new THREE.DataTexture(bytes, width, height, THREE.RGBAFormat);
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    terrainPbrTextures.push(texture);
    return texture;
  };
  return {
    color: makeTexture(color, true),
    normal: makeTexture(normal),
    roughness: makeTexture(rough),
    metallic: makeTexture(metal),
    bump: makeTexture(bump),
  };
}
