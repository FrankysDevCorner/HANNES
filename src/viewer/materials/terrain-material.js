import { materialChannelRgba } from "../../engine/materials/material-channel.js";
import { $ } from "../../shared/dom.js";
import { previewMaterialMode } from "../field-preview.js";
import { terrainPbrTextures, view } from "../state.js";
import * as THREE from "../../../vendor/three-0.160.0/three.module.js";
import { sampleMaterialImage } from "./image-sampling.js";
import { disposeTerrainPbrTextures, bakeTerrainPbrMaps } from "./baked-pbr.js";
import { applyConnectedPbrMaps } from "./connected-pbr.js";
import { invalidateSplatMaterial, createSplatMaterial } from "./splat-shader.js";

export function applyTerrainMaterial(heightmapData) {
  if (!view.geometry) return;
  invalidateSplatMaterial();
  const mode = previewMaterialMode($("terrain-material").value, heightmapData);
  const channelStatus = $("terrain-channel-status");
  if (channelStatus) channelStatus.hidden = true;
  disposeTerrainPbrTextures();
  view.geometry.computeVertexNormals();
  // Reset the compiled shader hook before changing modes; force a distinct
  // cache key for the next material program, including repeated mode changes.
  view.material.onBeforeCompile = () => { };
  view.material.customProgramCacheKey = () => "terraforge-classic-v2";
  view.material.vertexColors = false;
  view.material.color.setRGB(1, 1, 1);
  view.material.roughness = 1;
  view.material.metalness = 0;
  view.material.bumpScale = 0;
  view.material.emissive.setRGB(0, 0, 0);
  if (mode === "splat" || mode === "splat-planar") {
    for (const stop of heightmapData.metadata?.materialLayers || [])
      if (stop.texture) sampleMaterialImage(stop, 0, 0);
  }
  if (mode.startsWith("channel-")) {
    const channel = mode.slice(8);
    const metadata = heightmapData.metadata || {};
    let texture = null;
    if (channel === "albedo" && metadata.materialLayers?.length) texture = bakeTerrainPbrMaps(heightmapData).color;
    else {
      const image = channel === "albedo" ? metadata.sourceColorImage : metadata.terrainOutputPbr?.[channel];
      const pixels = image?.rgba ?? image?.data;
      const valid = image?.width > 0 && image?.height > 0 && pixels?.length === image.width * image.height * 4;
      const w = valid ? image.width : Math.min(1024, heightmapData.width), h = valid ? image.height : Math.min(1024, heightmapData.height);
      const bytes = valid ? pixels : ["normal", "roughness", "metallic", "splat"].includes(channel) ? materialChannelRgba(heightmapData, channel, w, h, (stop, u, v) => sampleMaterialImage(stop, u, v, "normalMap")) : null;
      if (bytes) {
        texture = new THREE.DataTexture(new Uint8Array(bytes), w, h, THREE.RGBAFormat);
        texture.flipY = !valid || channel === "albedo";
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        terrainPbrTextures.push(texture);
      }
    }
    view.material.color.setRGB(0, 0, 0);
    view.material.emissive.setRGB(1, 1, 1);
    view.material.emissiveMap = texture;
    if (!texture) {
      view.material.emissive.setRGB(.12, .12, .12);
      if (channelStatus) {
        channelStatus.textContent = "Channel unavailable";
        channelStatus.hidden = false;
      }
    }
  } else if ((mode === "pbr" || mode === "pbr-bump") && (heightmapData.metadata?.materialLayers?.length || heightmapData.metadata?.sourceColorImage?.data)) {
    applyConnectedPbrMaps(heightmapData, mode === "pbr-bump" ? "bump" : "normal");
  } else if (mode === "pbr" || mode === "pbr-bump") {
    // No Albedo texture: keep terrain colors instead of showing a white mesh.
    // Reuse the standard terrain palette below, while retaining connected PBR maps.
    applyConnectedPbrMaps(heightmapData, mode === "pbr-bump" ? "bump" : "normal");
    const positions = view.geometry.attributes.position;
    const palette = [[0.12, 0.25, 0.3], [0.22, 0.42, 0.29], [0.43, 0.49, 0.31], [0.58, 0.53, 0.43], [0.89, 0.91, 0.88]];
    const colors = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      const x = Math.min(heightmapData.width - 1, Math.max(0, Math.floor((positions.getX(i) + 1) * 0.5 * heightmapData.width)));
      const z = Math.min(heightmapData.height - 1, Math.max(0, Math.floor((positions.getZ(i) + 1) * 0.5 * heightmapData.height)));
      const v = Math.max(0, Math.min(1, heightmapData.data[z * heightmapData.width + x] || 0)) * 4;
      const lo = Math.min(3, Math.floor(v)), t = v - lo;
      for (let c = 0; c < 3; c++) colors[i * 3 + c] = palette[lo][c] * (1 - t) + palette[lo + 1][c] * t;
    }
    view.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    view.material.vertexColors = true;
  } else if ((mode === "splat" || mode === "splat-planar") && createSplatMaterial(heightmapData, mode === "splat")) {
    // The GPU samples tiled material images and the RGBA weight map per pixel.
  } else if ((mode === "layers" || mode === "splat" || mode === "splat-planar") && heightmapData.metadata?.materialLayers) {
    const maps = bakeTerrainPbrMaps(heightmapData);
    view.material.map = maps.color;
    view.material.normalMap = maps.normal;
    view.material.roughnessMap = maps.roughness;
    view.material.metalnessMap = maps.metallic;
    view.material.bumpMap = maps.bump;
    view.material.bumpScale = 0.035;
    view.material.metalness = 1;
    view.material.roughness = 1;
  } else {
    // Keep legacy terrain/grayscale/elevation previews as vertex-color modes.
    const palette = {
      terrain: [
        [0.12, 0.25, 0.3],
        [0.22, 0.42, 0.29],
        [0.43, 0.49, 0.31],
        [0.58, 0.53, 0.43],
        [0.89, 0.91, 0.88],
      ],
      grayscale: [
        [0.12, 0.12, 0.12],
        [0.32, 0.32, 0.32],
        [0.52, 0.52, 0.52],
        [0.75, 0.75, 0.75],
        [0.98, 0.98, 0.98],
      ],
      elevation: [
        [0.1, 0.2, 0.53],
        [0.14, 0.54, 0.62],
        [0.28, 0.65, 0.29],
        [0.81, 0.67, 0.28],
        [0.95, 0.94, 0.91],
      ],
    }[mode] ?? [
        [0.12, 0.25, 0.3],
        [0.22, 0.42, 0.29],
        [0.43, 0.49, 0.31],
        [0.58, 0.53, 0.43],
        [0.89, 0.91, 0.88],
      ];
    const positions = view.geometry.attributes.position;
    const colors = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      const x = Math.min(
        heightmapData.width - 1,
        Math.max(0, Math.floor((positions.getX(i) + 1) * 0.5 * heightmapData.width)),
      );
      const z = Math.min(
        heightmapData.height - 1,
        Math.max(0, Math.floor((positions.getZ(i) + 1) * 0.5 * heightmapData.height)),
      );
      const value = Math.max(0, Math.min(1, heightmapData.data[z * heightmapData.width + x] || 0));
      const scaled = value * 4,
        lo = Math.min(3, Math.floor(scaled)),
        t = scaled - lo;
      for (let c = 0; c < 3; c++)
        colors[i * 3 + c] = palette[lo][c] * (1 - t) + palette[lo + 1][c] * t;
    }
    view.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    view.material.vertexColors = true;
  }
  const cells = heightmapData.metadata?.lowPolyCells;
  const lowPoly = Number.isInteger(cells) && cells >= 4 && cells <= 64;
  view.material.flatShading = lowPoly;
  if (lowPoly && !mode.startsWith("channel-")) {
    // Keep geometric face normals; baked detail maps obscure the facets.
    if (!heightmapData.metadata?.terrainOutputPbr?.normal || mode !== "pbr") view.material.normalMap = null;
    if (!heightmapData.metadata?.terrainOutputPbr?.bump || mode !== "pbr-bump") view.material.bumpMap = null;
  }
  view.material.needsUpdate = true;
}
