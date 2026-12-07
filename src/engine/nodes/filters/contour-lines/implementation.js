/** Deterministic topographic contour and band fields; preserves input resolution. */
const elevationPalette = [[36,99,217],[50,168,82],[230,193,90],[154,88,52],[238,238,238]];

function elevationColor(value) {
  const scaled = Math.max(0,Math.min(1,value))*4;
  const segment = Math.min(3,Math.floor(scaled));
  const t = segment === 3 && value >= 1 ? 1 : scaled-segment;
  return [0,1,2].map(channel => Math.round(elevationPalette[segment][channel]*(1-t)+elevationPalette[segment+1][channel]*t));
}

export function contourLines(field, {levels=12, thickness=0.08, offset=0}={}) {
  const {width, height, data} = field ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data?.length !== width*height)
    throw new TypeError("Contour Lines requires a valid heightmap");
  if (!Number.isInteger(levels) || levels < 2 || levels > 128 || !Number.isFinite(thickness) || thickness <= 0 || thickness >= 0.5 || !Number.isFinite(offset) || Math.abs(offset)>1)
    throw new RangeError("Invalid contour parameters");
  const lines = new Float32Array(data.length), bands = new Float32Array(data.length);
  for (let i=0; i<data.length; i++) {
    const v = data[i];
    if (!Number.isFinite(v)) throw new TypeError("Heightmap contains non-finite values");
    const scaled = (v + offset)*levels;
    const fraction = scaled-Math.floor(scaled);
    lines[i] = Math.min(fraction, 1-fraction) <= thickness ? 1 : 0;
    bands[i] = Math.floor(scaled)/levels;
  }
  const lineImage = new Uint8ClampedArray(data.length*4);
  const bandImage = new Uint8ClampedArray(data.length*4);
  for (let i=0;i<data.length;i++) {
    const lineColor = lines[i] ? [42,45,43] : [242,238,225];
    const bandColor = elevationColor(bands[i]);
    lineImage.set([...lineColor,255],i*4);
    bandImage.set([...bandColor,255],i*4);
  }
  const make=(data,operation,image)=>({width,height,data,metadata:{kind:"heightmap",operation,mapPreview:{type:operation,width,height,data:image}}});
  return {heightmap:make(lines,"contour-lines",lineImage),bands:make(bands,"elevation-bands",bandImage)};
}
