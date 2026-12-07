/** Pure stylized geological heightmap modifier. Coordinates are normalized. */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function sample(data, w, h, u, v) {
  const x = clamp(u) * (w - 1), y = clamp(v) * (h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
  const fx = x - x0, fy = y - y0;
  return (data[y0*w+x0]*(1-fx)+data[y0*w+x1]*fx)*(1-fy) + (data[y1*w+x0]*(1-fx)+data[y1*w+x1]*fx)*fy;
}
export function geologicalForces(map, p = {}) {
  const w = map?.width, h = map?.height;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || !(map.data instanceof Float32Array) || map.data.length !== w*h)
    throw new TypeError("Geological Forces requires a valid Float32 heightmap");
  const mode = p.mode ?? "Compression", strength = clamp(Number(p.strength ?? 0.35));
  if (!["Compression", "Extension", "Shear", "Uplift", "Subsidence"].includes(mode)) throw new RangeError("Unknown geological force");
  const angle = (Number(p.direction ?? 0) * Math.PI) / 180, ca = Math.cos(angle), sa = Math.sin(angle);
  const cx = clamp(Number(p.centerX ?? 0.5)), cy = clamp(Number(p.centerY ?? 0.5));
  const width = clamp(Number(p.width ?? 0.3), 0.01, 1), folds = clamp(Math.round(Number(p.folds ?? 4)), 1, 20);
  const data = new Float32Array(w*h);
  const materialMaps = map.metadata?.materialWeightMaps ?? [];
  const weights = materialMaps.map(m => { if (m.length !== w*h) throw new Error("Material map resolution mismatch"); return new Uint8Array(w*h); });
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const u=x/(w-1), v=y/(h-1), dx=u-cx, dy=v-cy;
    const across=dx*ca+dy*sa, along=-dx*sa+dy*ca;
    const influence=Math.exp(-0.5*(across/width)**2) * Math.exp(-0.5*(along/(width*2))**2);
    let su=u, sv=v, delta=0;
    if (mode === "Compression" || mode === "Extension") {
      const sign=mode === "Compression" ? 1 : -1;
      const shift=sign*strength*0.18*influence*Math.tanh(across/Math.max(0.01,width*0.3));
      su+=ca*shift; sv+=sa*shift;
      delta=sign*strength*0.25*influence*(0.65+0.35*Math.cos(along/width*Math.PI*folds));
    } else if (mode === "Shear") {
      const shift=strength*0.3*Math.tanh(across/Math.max(0.01,width*0.18))*influence;
      su+=-sa*shift; sv+=ca*shift;
    } else {
      delta=(mode === "Uplift" ? 1 : -1)*strength*0.45*influence;
    }
    const i=y*w+x;
    data[i]=clamp(sample(map.data,w,h,su,sv)+delta);
    for(let j=0;j<weights.length;j++) weights[j][i]=Math.round(sample(materialMaps[j],w,h,su,sv));
  }
  const metadata={...map.metadata};
  if(weights.length) metadata.materialWeightMaps=weights;
  return {...map, data, metadata};
}
