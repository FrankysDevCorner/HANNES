import { curveRemap as curveRemapAnchors } from "../../../math-values/curve-remap/implementation.js";
import { clamp, createHeightmap, validate, unary, binary, sample } from "./heightfield.js";
import { heightBandMask } from "./compositing.js";

export function remap(a, p) {
  if (p.mode === "anchors")
    return curveRemapAnchors(a, { ...p, low: p.anchorLow, high: p.anchorHigh });
  const { low = 0.2, high = 0.8, gamma = 1, steps = 0 } = p;
  return unary(
    a,
    (v) => {
      const t = low === high ? (v >= low ? 1 : 0) : clamp((v - low) / (high - low));
      const r = Math.pow(t, Math.max(0.01, gamma));
      return steps > 1 ? Math.round(r * (steps - 1)) / (steps - 1) : r;
    },
    "curve-remap",
  );
}
export function blur(a, p) {
  validate(a);
  const { radius = 2, direction = "both" } = p,
    r = Math.min(20, Math.max(1, Math.round(radius)));
  return createHeightmap(
    a.width,
    a.height,
    (x, y) => {
      let sum = 0,
        n = 0;
      for (let d = -r; d <= r; d++) {
        if (direction !== "vertical") {
          sum += sample(a, x + d, y);
          n++;
        }
        if (direction !== "horizontal") {
          sum += sample(a, x, y + d);
          n++;
        }
      }
      return sum / n;
    },
    "directional-blur",
  );
}
/** Spatial pixel blocks; unlike Curve Remap steps, this changes spatial resolution. */
export function pixelate(a, p) {
  validate(a);
  const block = p.blockSize ?? 8,
    mode = p.mode ?? "average";
  if (!Number.isInteger(block) || block < 1 || block > 256)
    throw new RangeError("Pixel block size must be an integer from 1 to 256");
  if (!["average", "center"].includes(mode)) throw new RangeError("Invalid pixel sampling mode");
  const { width: w, height: h } = a,
    data = new Float32Array(a.data.length);
  for (let by = 0; by < h; by += block)
    for (let bx = 0; bx < w; bx += block) {
      const endX = Math.min(w, bx + block),
        endY = Math.min(h, by + block);
      let value = 0;
      if (mode === "center") {
        value =
          a.data[
            Math.min(h - 1, by + Math.floor((endY - by) / 2)) * w +
              Math.min(w - 1, bx + Math.floor((endX - bx) / 2))
          ];
      } else {
        for (let y = by; y < endY; y++) for (let x = bx; x < endX; x++) value += a.data[y * w + x];
        value /= (endX - bx) * (endY - by);
      }
      for (let y = by; y < endY; y++) for (let x = bx; x < endX; x++) data[y * w + x] = value;
    }
  return {
    width: w,
    height: h,
    data,
    metadata: { ...a.metadata, operation: "pixelate-field", blockSize: block, mode },
  };
}
export function slope(a, p) {
  validate(a);
  const { strength = 4 } = p;
  return createHeightmap(
    a.width,
    a.height,
    (x, y) =>
      clamp(
        Math.hypot(
          sample(a, x + 1, y) - sample(a, x - 1, y),
          sample(a, x, y + 1) - sample(a, x, y - 1),
        ) * strength,
      ),
    "slope",
  );
}
function angularSlopeMask(a, p) {
  validate(a);
  const {sizeX=100,sizeY=100,heightSpan=40,minAngle=0,maxAngle=15,softnessDeg=0}=p;
  if (![sizeX,sizeY,heightSpan,minAngle,maxAngle,softnessDeg].every(Number.isFinite) ||
      sizeX<=0 || sizeY<=0 || heightSpan<0 ||
      [minAngle,maxAngle,softnessDeg].some(v=>v<0 || v>90)) throw RangeError("Invalid angle or terrain scale.");
  const w=a.width-1, h=a.height-1;
  const angles=createHeightmap(a.width,a.height,(x,y)=>{
    // Use the physical distance between the samples, including one-sided edges.
    const l=Math.max(0,x-1), r=Math.min(w,x+1), t=Math.max(0,y-1), b=Math.min(h,y+1);
    const dx=w ? (sample(a,r,y)-sample(a,l,y))*heightSpan*w/((r-l)*sizeX) : 0;
    const dy=h ? (sample(a,x,b)-sample(a,x,t))*heightSpan*h/((b-t)*sizeY) : 0;
    return Math.atan(Math.hypot(dx,dy))*2/Math.PI;
  },"slope-degrees");
  return heightBandMask(angles,{low:minAngle/90,high:maxAngle/90,feather:softnessDeg/90});
}
export function slopeMask(a, p) {
  if (p.units==="Degrees") return angularSlopeMask(a,p);
  const start = p.low ?? 0.25,
    end = p.high ?? 0.75,
    feather = p.feather ?? 0.05,
    strength = p.strength ?? 4;
  if (![start, end, feather, strength].every(Number.isFinite) || feather < 0 || strength < 0)
    throw new RangeError("invalid slope mask range");
  const field = slope(a, { strength });
  return heightBandMask(field, { low: start, high: end, feather });
}
export function sharpen(a, p) {
  const b = blur(a, { radius: p.radius ?? 2 });
  return binary(a, b, (v, sm) => v + (v - sm) * (p.amount ?? 1.5), "sharpen");
}
