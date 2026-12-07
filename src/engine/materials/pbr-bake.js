/** Stage 58.2: CPU-bake two PBR bundles into the existing renderer/export map contract. */
const clamp = v => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const imageFor = (material, channel) => channel === 'albedo'
  ? (material.sourceColorImage && { ...material.sourceColorImage, rgba: material.sourceColorImage.data })
  : material.maps?.[channel];
function valid(image) {
  return image?.width > 0 && image?.height > 0 && image.rgba?.length === image.width * image.height * 4;
}
function sample(image, x, y, width, height, fallback) {
  if (!valid(image)) return fallback;
  const sx = Math.min(image.width - 1, Math.floor((x + .5) * image.width / width));
  const sy = Math.min(image.height - 1, Math.floor((y + .5) * image.height / height));
  const i = (sy * image.width + sx) * 4;
  return [image.rgba[i], image.rgba[i+1], image.rgba[i+2], image.rgba[i+3]];
}
export function bakePbrPair(a, b, mask, blend = .5) {
  if (a?.kind !== 'pbr-material' || b?.kind !== 'pbr-material') throw new TypeError('PBR Merge requires two PBR Materials');
  const images = ['albedo','normal','roughness','bump'].flatMap(channel => [imageFor(a,channel),imageFor(b,channel)]).filter(valid);
  const width = mask?.width ?? images[0]?.width;
  const height = mask?.height ?? images[0]?.height;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('PBR Merge needs a connected mask or at least one texture map to determine resolution');
  if (mask && (mask.data?.length !== width * height)) throw new RangeError('Invalid PBR blend mask');
  const maps = {};
  const fallback = {albedo:[255,255,255,255], normal:[128,128,255,255], roughness:[255,255,255,255], bump:[128,128,128,255]};
  const outputs = {};
  for (const channel of ['albedo','normal','roughness','bump']) {
    const ia = imageFor(a,channel), ib = imageFor(b,channel);
    if (!valid(ia) && !valid(ib)) continue;
    const rgba = new Uint8Array(width * height * 4);
    for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
      const p=y*width+x, t=clamp(blend * (mask ? clamp(Number(mask.data[p])) : 1));
      const ca=sample(ia,x,y,width,height,fallback[channel]), cb=sample(ib,x,y,width,height,fallback[channel]);
      const k=p*4;
      if (channel === 'normal') {
        const v=[0,1,2].map(j => ((ca[j]/255*2-1)*(1-t)+(cb[j]/255*2-1)*t));
        const len=Math.hypot(...v)||1;
        for(let j=0;j<3;j++) rgba[k+j]=Math.round(clamp((v[j]/len+1)/2)*255);
      } else for(let j=0;j<3;j++) rgba[k+j]=Math.round(ca[j]*(1-t)+cb[j]*t);
      rgba[k+3]=255;
    }
    outputs[channel]={width,height,rgba};
  }
  if (outputs.albedo) {
    const {rgba,...rest}=outputs.albedo;
    outputs.albedo={...rest,rgba};
  }
  return {kind:'pbr-material', maps:Object.fromEntries(Object.entries(outputs).filter(([k])=>k!=='albedo')),
    ...(outputs.albedo ? {sourceColorImage:{width,height,data:outputs.albedo.rgba}} : {})};
}
