import { texturePixelOffset, sampleVariedPixels, textureVariation } from "../../engine/nodes/shared/algorithms/materials/material-uv.js";
import { $ } from "../../shared/dom.js";
import { materialImageCache, view } from "../state.js";
import { applyTerrainMaterial } from "./terrain-material.js";

// All maps for a displayed material are requested during the synchronous bake.
// Wait for the decode batch before regenerating the preview, rather than
// repeating a CPU texture bake for each individual image as it arrives.
let pendingDecodes=0, refreshQueued=false;
function scheduleMaterialRefresh(){
  if(pendingDecodes || refreshQueued)return;
  refreshQueued=true;
  requestAnimationFrame(()=>{
    refreshQueued=false;
    if(pendingDecodes)return;
    const mode=$("terrain-material")?.value;
    if(view.heightmap && ["pbr","pbr-bump","layers","splat","splat-planar","channel-albedo","channel-normal","channel-roughness","channel-metallic"].includes(mode))
      applyTerrainMaterial(view.heightmap);
  });
}

export function sampleMaterialImage(stop, u, v, kind = "texture") {
  const source = stop[kind];
  if (!source) return null;
  let entry = materialImageCache.get(source);
  if (!entry) {
    entry = { pixels: null };
    materialImageCache.set(source, entry);
    const img = new Image();
    pendingDecodes++;
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 512;
        canvas.height = 512;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(img, 0, 0, 512, 512);
        entry.pixels = context.getImageData(0, 0, 512, 512).data;

      } catch (error) {
        console.warn("Material image could not be decoded", error);
      } finally {
        pendingDecodes--;
        scheduleMaterialRefresh();
      }
    };
    img.onerror = () => {
      console.warn("Material image failed to load");
      pendingDecodes--;
      scheduleMaterialRefresh();
    };
    img.src = source;
  }
  if (!entry.pixels) return null;
  if (textureVariation(stop)) return sampleVariedPixels(stop,u,v,entry.pixels,512,512).slice(0,3).map(v=>v/255);
  const offset = texturePixelOffset(stop, u, v, 512, 512);
  return [
    entry.pixels[offset] / 255,
    entry.pixels[offset + 1] / 255,
    entry.pixels[offset + 2] / 255,
  ];
}
