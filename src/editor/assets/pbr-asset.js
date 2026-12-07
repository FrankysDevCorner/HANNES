import {assetMetadata} from './asset-visual.js';
export const pbrChannels=['albedo','normal','roughness','height','ao','metallic'];
export function makePbrAsset(values, images, previous=null){
  const name=String(values.name??'').trim();if(!name)throw Error('Material name is required.');
  const ids=new Set(images.filter(a=>a.kind==='texture').map(a=>a.id));
  const channels={};for(const key of pbrChannels){const id=values.channels?.[key];if(!id)continue;if(!ids.has(id))throw Error(`Missing image for ${key}.`);channels[key]=id;}
  if(!Object.keys(channels).length)throw Error('Assign at least one texture.');
  const normalConvention=values.normalConvention||'opengl';if(!['opengl','directx'].includes(normalConvention))throw Error('Invalid normal convention.');
  return {...assetMetadata(values),id:previous?.id??`pbr:${crypto.randomUUID()}`,kind:'pbr',channels,normalConvention,createdAt:previous?.createdAt??Date.now(),updatedAt:Date.now(),size:0};
}
export function pbrUsesImage(records,id){return records.some(a=>a.kind==='pbr'&&Object.values(a.channels||{}).includes(id));}
