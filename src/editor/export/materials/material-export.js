import { macroColorFactor } from "../../../engine/nodes/shared/algorithms/materials/material-uv.js";
import { materialWeights, hexRgb } from "../../../engine/nodes/shared/algorithms/materials/material-layers.js";

/** All exported channels derive from the same material metadata used by the preview. */
export function materialExportData(terrain, sampleTexture = () => null, options = {}) {
  const { width, height, data, metadata = {} } = terrain ?? {};
  const stops = metadata.materialLayers;
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    !data ||
    data.length !== width * height ||
    !Array.isArray(stops) ||
    !stops.length
  )
    throw new TypeError("A evaluated material terrain is required");
  const supplied = metadata.materialWeightMaps;
  if (
    supplied &&
    (!Array.isArray(supplied) ||
      supplied.length !== stops.length ||
      supplied.some((m) => m?.length !== data.length))
  )
    throw new RangeError("Material weight dimensions do not match terrain");
  const outWidth = options.width ?? width,
    outHeight = options.height ?? height;
  if (
    !Number.isInteger(outWidth) ||
    !Number.isInteger(outHeight) ||
    outWidth < 1 ||
    outHeight < 1 ||
    outWidth * outHeight > 16777216
  )
    throw new RangeError("Invalid material export dimensions (maximum 16 million pixels)");
  const masks = stops.map(() => new Uint8Array(outWidth * outHeight));
  const splats = Array.from(
    { length: Math.ceil(stops.length / 4) },
    () => new Uint8Array(outWidth * outHeight * 4),
  );
  const colors = new Uint8Array(outWidth * outHeight * 4);
  const roughness = new Uint8Array(outWidth * outHeight * 4);
  const metallic = new Uint8Array(outWidth * outHeight * 4);
  const normal = new Uint8Array(outWidth * outHeight * 4);
  const bump = new Uint8Array(outWidth * outHeight * 4);
  const hasNormalMap=stops.some(stop=>!!stop.normalMap),hasBumpMap=stops.some(stop=>!!stop.bumpMap);
  for (let i = 0; i < outWidth * outHeight; i++) {
    const x = i % outWidth,
      y = Math.floor(i / outWidth),
      u = (x + 0.5) / outWidth,
      v = (y + 0.5) / outHeight;
    // Source material weights remain tied to the original heightmap; only the
    // texture raster is resampled. Re-sample source weights bilinearly to avoid
    // nearest-neighbor blocks at high output resolutions.
    const sx = Math.max(0, Math.min(width - 1, u * width - 0.5)),
      sy = Math.max(0, Math.min(height - 1, v * height - 0.5));
    const x0 = Math.floor(sx),
      y0 = Math.floor(sy),
      x1 = Math.min(width - 1, x0 + 1),
      y1 = Math.min(height - 1, y0 + 1),
      fx = sx - x0,
      fy = sy - y0;
    const interpolate = (arr) => {
      const a = arr[y0 * width + x0] * (1 - fx) + arr[y0 * width + x1] * fx;
      const b = arr[y1 * width + x0] * (1 - fx) + arr[y1 * width + x1] * fx;
      return a * (1 - fy) + b * fy;
    };
    const raw = supplied
      ? stops.map((_, k) => Math.max(0, interpolate(supplied[k])))
      : materialWeights(interpolate(data), stops);
    const sum = raw.reduce((a, b) => a + b, 0);
    const normalized = raw.map((value, k) => (sum > 0 ? value / sum : k === 0 ? 1 : 0));
    let r = 0, g = 0, b = 0, rough = 0, metal = 0, nx=0,ny=0,nz=0,bumpHeight=0;
    for (let k = 0; k < stops.length; k++) {
      const byte = Math.max(0, Math.min(255, Math.round(normalized[k] * 255)));
      masks[k][i] = byte;
      splats[Math.floor(k / 4)][i * 4 + (k % 4)] = byte;
      const tex = sampleTexture(stops[k], u, v);
      const ao=options.sampleChannel?.(stops[k],u,v,"aoMap");
      const macro=macroColorFactor(stops[k],u,v);
      const rgb = (tex ?? hexRgb(stops[k].color)).map(channel=>Math.max(0,Math.min(1,channel*macro))*(ao?.[0]??1));
      r += normalized[k] * rgb[0];
      g += normalized[k] * rgb[1];
      b += normalized[k] * rgb[2];
      const roughMap=options.sampleChannel?.(stops[k],u,v,"roughnessMap");
      const metalMap=options.sampleChannel?.(stops[k],u,v,"metallicMap");
      const normalMap=options.sampleChannel?.(stops[k],u,v,"normalMap");
      const heightMap=options.sampleChannel?.(stops[k],u,v,"bumpMap");
      rough+=normalized[k]*(roughMap?.[0]??Math.max(.04,Math.min(1,Number(stops[k].roughness??1))));
      metal+=normalized[k]*(metalMap?.[0]??Math.max(0,Math.min(1,Number(stops[k].metallic)||0)));
      const strength=Math.max(0,Math.min(2,Number(stops[k].normalStrength??1)));
      let vx=0,vy=0,vz=1;
      if(normalMap){vx=(normalMap[0]*2-1)*strength;vy=(normalMap[1]*2-1)*strength;vz=Math.max(0,normalMap[2]*2-1);const len=Math.hypot(vx,vy,vz)||1;vx/=len;vy/=len;vz/=len;}
      nx+=normalized[k]*vx;ny+=normalized[k]*vy;nz+=normalized[k]*vz;
      bumpHeight+=normalized[k]*(heightMap?.[0]??.5);
    }
    colors.set(
      [
        Math.round(Math.max(0, Math.min(1, r)) * 255),
        Math.round(Math.max(0, Math.min(1, g)) * 255),
        Math.round(Math.max(0, Math.min(1, b)) * 255),
        255,
      ],
      i * 4,
    );
    const roughByte=Math.round(Math.max(0,Math.min(1,rough))*255),metalByte=Math.round(Math.max(0,Math.min(1,metal))*255);
    roughness.set([roughByte,roughByte,roughByte,255],i*4);
    metallic.set([metalByte,metalByte,metalByte,255],i*4);
    const nlen=Math.hypot(nx,ny,nz)||1;
    normal.set([Math.round(255*(nx/nlen*.5+.5)),Math.round(255*(ny/nlen*.5+.5)),Math.round(255*(nz/nlen*.5+.5)),255],i*4);
    const bumpByte=Math.round(255*bumpHeight);
    bump.set([bumpByte,bumpByte,bumpByte,255],i*4);
  }
  return {
    width: outWidth,
    height: outHeight,
    sourceWidth: width,
    sourceHeight: height,
    stops,
    masks,
    splats,
    colors,
    roughness,
    metallic,
    normal:hasNormalMap?normal:null,
    bump:hasBumpMap?bump:null,
  };
}
export function materialExportManifest(bundle) {
  return {
    format: "hannes-material-export",
    version: 1,
    width: bundle.width,
    height: bundle.height,
    sourceWidth: bundle.sourceWidth ?? bundle.width,
    sourceHeight: bundle.sourceHeight ?? bundle.height,
    colorMap: "color-map.png",
    channels: { roughness: "roughness-map.png", metallic: "metallic-map.png", normal: "normal-map.png" },
    weightEncoding: "8-bit linear material weight (0–255)",
    coordinateConvention: "Image rows top-to-bottom; match heightmap orientation in target engine",
    materialProjection: "Preview triplanar projection is shader-side; not baked into splatmaps",
    textureAssetsIncluded: false,
    textureAssetNote: "Use original tiling texture files from your project. This bundle exports baked color, material masks and RGBA weight maps, not the original texture images or a target-engine shader.",
    splatmaps: bundle.splats.map((_, i) => ({
      file: `splatmap-${String(i + 1).padStart(2, "0")}.png`,
      channels: ["R", "G", "B", "A"].map((channel, j) => {
        const k = i * 4 + j;
        return { channel, layerIndex: k < bundle.stops.length ? k : null };
      }),
    })),
    layers: bundle.stops.map((layer, i) => ({
      index: i,
      name: layer.name,
      height: layer.height,
      color: layer.color,
      textureScale: layer.textureScale ?? 1,
      textureVariation: layer.textureVariation ?? 0,
      macroVariation: layer.macroVariation ?? 0,
      textureRotation: layer.textureRotation ?? 0,
      roughness: layer.roughness ?? 1,
      metallic: layer.metallic ?? 0,
      normalStrength: layer.normalStrength ?? 1,
      hasNormalMap: !!layer.normalMap,
      maskFile: `mask-${String(i + 1).padStart(2, "0")}.png`,
      splatmap: Math.floor(i / 4) + 1,
      channel: ["R", "G", "B", "A"][i % 4],
    })),
  };
}
