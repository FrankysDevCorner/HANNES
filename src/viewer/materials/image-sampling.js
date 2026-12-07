import { texturePixelOffset, sampleVariedPixels, textureVariation } from "../../engine/nodes/shared/algorithms/materials/material-uv.js";
import { $ } from "../../shared/dom.js";
import { materialImageCache, view } from "../state.js";
import { applyTerrainMaterial } from "./terrain-material.js";

export function sampleMaterialImage(stop, u, v, kind = "texture") {
  const source = stop[kind];
  if (!source) return null;
  let entry = materialImageCache.get(source);
  if (!entry) {
    entry = { pixels: null };
    materialImageCache.set(source, entry);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 512;
        canvas.height = 512;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(img, 0, 0, 512, 512);
        entry.pixels = context.getImageData(0, 0, 512, 512).data;
        if (view.heightmap && ["pbr", "pbr-bump", "layers", "splat", "splat-planar", "channel-albedo", "channel-normal"].includes($("terrain-material").value))
          applyTerrainMaterial(view.heightmap);
      } catch (error) {
        console.warn("Material image could not be decoded", error);
      }
    };
    img.onerror = () => console.warn("Material image failed to load");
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
