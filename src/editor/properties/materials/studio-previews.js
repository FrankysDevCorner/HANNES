import { texturePixelOffset, sampleVariedPixels, textureVariation, macroColorFactor } from "../../../engine/nodes/shared/algorithms/materials/material-uv.js";
import { spherePixels } from "./material-sphere.js";

export function renderMaterialPreviews(previews, layer) {
  const preview = document.createElement("canvas");
  preview.width = 256;
  preview.height = 256;
  preview.className = "material-studio-preview";
  preview.setAttribute("aria-label", "Live material texture preview");
  previews.append(preview);
  const busy = document.createElement("span");
  busy.className = "hannes-local-busy"; busy.textContent = "Calculating material preview"; busy.hidden = true; previews.prepend(busy);
  let pending = 0;
  const begin = () => { pending++; busy.hidden = false; };
  const end = () => { pending--; busy.hidden = pending === 0; };
  const ctx = preview.getContext("2d");
  ctx.fillStyle = layer.color;
  ctx.fillRect(0, 0, 256, 256);
  if (!layer.texture && layer.macroVariation) {
    const output=ctx.getImageData(0,0,256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const factor=macroColorFactor(layer,x/255,y/255),o=(y*256+x)*4;
      for(let c=0;c<3;c++)output.data[o+c]*=factor;
    }
    ctx.putImageData(output,0,0);
  }
  if (layer.texture) {
    const img = new Image();
    begin();
    img.onerror = end;
    img.onload = () => {
      try {
      if (!preview.isConnected) return;
      const temp = document.createElement("canvas");
      temp.width = 512;
      temp.height = 512;
      const t = temp.getContext("2d", { willReadFrequently: true });
      t.drawImage(img, 0, 0, 512, 512);
      const pixels = t.getImageData(0, 0, 512, 512).data;
      const output = ctx.createImageData(256, 256);
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
          const offset = texturePixelOffset(layer, x / 255, y / 255, 512, 512),
            dest = (y * 256 + x) * 4;
          output.data.set(textureVariation(layer) ? sampleVariedPixels(layer,x/255,y/255,pixels,512,512) : pixels.subarray(offset, offset + 4), dest);
          const factor=macroColorFactor(layer,x/255,y/255);
          if(factor!==1)for(let c=0;c<3;c++)output.data[dest+c]*=factor;
        }
      ctx.putImageData(output, 0, 0);
      } finally { end(); }
    };
    img.src = layer.texture;
  }
  const sphere = document.createElement("canvas");
  sphere.width = 256;
  sphere.height = 256;
  sphere.className = "material-studio-preview";
  sphere.setAttribute("aria-label", "Interactive illuminated material sphere");
  sphere.style.touchAction = "none";
  previews.append(sphere);
  const sphereLabel = document.createElement("p");
  sphereLabel.className = "hint";
  sphereLabel.textContent =
    "Illuminated sphere · drag to rotate · preview lighting approximation";
  previews.append(sphereLabel);
  let yaw = 0,
    pitch = 0,
    drag = null;
  const maps = { texture: null, normal: null, roughness: null, metallic: null, bump: null, ao: null };
  const drawSphere = () => {
    if (!sphere.isConnected) return;
    const image = sphere.getContext("2d").createImageData(256, 256);
    image.data.set(
      spherePixels(layer, {
        size: 256, yaw, pitch,
        texture: maps.texture, normal: maps.normal, roughness: maps.roughness,
        metallic: maps.metallic, bump: maps.bump, ao: maps.ao,
      }),
    );
    sphere.getContext("2d").putImageData(image, 0, 0);
  };
  const loadSphereImage = (src, key) => {
    if (!src) return;
    const img = new Image();
    begin();
    img.onerror = end;
    img.onload = () => {
      try {
      if (!sphere.isConnected) return;
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, 256, 256);
      maps[key] = { width: 256, height: 256, data: ctx.getImageData(0, 0, 256, 256).data };
      drawSphere();
      } finally { end(); }
    };
    img.src = src;
  };
  sphere.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY };
    sphere.setPointerCapture(e.pointerId);
  });
  sphere.addEventListener("pointermove", (e) => {
    if (!drag) return;
    yaw += (e.clientX - drag.x) * 0.012;
    pitch = Math.max(-1.35, Math.min(1.35, pitch + (e.clientY - drag.y) * 0.012));
    drag = { x: e.clientX, y: e.clientY };
    drawSphere();
  });
  sphere.addEventListener("pointerup", () => (drag = null));
  sphere.addEventListener("pointercancel", () => (drag = null));
  begin();
  requestAnimationFrame(() => setTimeout(() => { try { drawSphere(); } finally { end(); } }, 0));
  loadSphereImage(layer.texture, "texture");
  loadSphereImage(layer.normalMap, "normal");
  loadSphereImage(layer.roughnessMap, "roughness");
  loadSphereImage(layer.metallicMap, "metallic");
  loadSphereImage(layer.bumpMap, "bump");
  loadSphereImage(layer.aoMap, "ao");
}
