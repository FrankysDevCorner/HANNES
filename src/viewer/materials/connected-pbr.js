import { terrainPbrTextures, view } from "../state.js";
import * as THREE from "../../../vendor/three-0.160.0/three.module.js";
import { bakeTerrainPbrMaps } from "./baked-pbr.js";

/** PBR preview uses the exact optional map outputs wired to Terrain Output. */
export function applyConnectedPbrMaps(heightmapData, detailMode = "normal") {
  const connected = heightmapData.metadata?.terrainOutputPbr || {};
  const hasLayers = Array.isArray(heightmapData.metadata?.materialLayers) && heightmapData.metadata.materialLayers.length > 0;
  const sourceImage = heightmapData.metadata?.sourceColorImage;
  const hasImage = sourceImage?.width > 0 && sourceImage?.height > 0 && sourceImage.data?.length === sourceImage.width * sourceImage.height * 4;
  // Textured Terrain is a valid Albedo source even without material layers.
  const baked = hasLayers ? bakeTerrainPbrMaps(heightmapData) : null;
  if (!baked && hasImage) {
    const texture = new THREE.DataTexture(new Uint8Array(sourceImage.data), sourceImage.width, sourceImage.height, THREE.RGBAFormat);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = true;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    terrainPbrTextures.push(texture);
    view.material.map = texture;
  }
  if (baked) {
    view.material.map = baked.color;
    if (detailMode === "normal") view.material.normalMap = baked.normal;
    view.material.roughnessMap = baked.roughness;
    view.material.metalnessMap = baked.metallic;
    view.material.metalness = 1;
  }
  for (const [port, property] of [["normal", "normalMap"], ["roughness", "roughnessMap"]]) {
    if (port === "normal" && detailMode !== "normal") continue;
    const image = connected[port];
    if (!image || image.width < 1 || image.height < 1 || image.rgba?.length !== image.width * image.height * 4) continue;
    const texture = new THREE.DataTexture(new Uint8Array(image.rgba), image.width, image.height, THREE.RGBAFormat);
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    terrainPbrTextures.push(texture);
    view.material[property] = texture;
  }
  // The preview selects one detail map; export retains both independently.
  // In bump mode, baked layer normals must not suppress the connected bump map.
  const bump = connected.bump;
  if (detailMode === "bump" && bump?.width > 0 && bump?.height > 0 &&
      bump.rgba?.length === bump.width * bump.height * 4) {
    const texture = new THREE.DataTexture(new Uint8Array(bump.rgba), bump.width, bump.height, THREE.RGBAFormat);
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    terrainPbrTextures.push(texture);
    view.material.bumpMap = texture;
    view.material.bumpScale = 0.12;
  }
  view.material.roughness = view.material.roughnessMap ? 1 : 0.85;
}
