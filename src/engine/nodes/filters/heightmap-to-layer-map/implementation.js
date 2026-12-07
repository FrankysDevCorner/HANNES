const palette = [[36,99,217],[50,168,82],[230,193,90],[154,88,52],[238,238,238]];
export function heightmapToLayerMap(field) {
  const {width,height,data} = field ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data?.length !== width*height)
    throw new TypeError("Heightmap to Layer Map requires a valid heightmap");
  const rgba = new Uint8ClampedArray(width*height*4);
  for (let i=0; i<data.length; i++) {
    const v = Number.isFinite(data[i]) ? Math.max(0,Math.min(1,data[i])) : 0;
    const segment = Math.min(palette.length-2,Math.floor(v*4));
    const t = v===1 ? 1 : v*4-segment;
    for (let c=0; c<3; c++) rgba[i*4+c] = Math.round(palette[segment][c]*(1-t)+palette[segment+1][c]*t);
    rgba[i*4+3]=255;
  }
  const metadata={...(field.metadata??{})};
  delete metadata.sourceColorProjection;
  metadata.sourceColorImage={width,height,data:rgba};
  metadata.layerMap={type:"hypsometric",palette:"terraforge-default"};
  metadata.operation="heightmap-to-layer-map";
  return {width,height,data:new Float32Array(data),metadata};
}
