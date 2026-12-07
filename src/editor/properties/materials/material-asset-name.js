// Asset names are layer metadata, independent of the browser file input.
export function setMaterialAsset(layer, key, data, name, assetId, pbrId) {
  layer[key] = data;
  if(data && pbrId) layer[`${key}PbrAssetId`]=pbrId; else delete layer[`${key}PbrAssetId`];
  if(data && assetId) layer[`${key}AssetId`] = assetId; else delete layer[`${key}AssetId`];
  layer[`${key}Name`] = data ? (name || null) : null;
}
export function materialAssetLabel(layer, key) {
  return layer[key] ? (layer[`${key}Name`] || 'Embedded image (filename unavailable)') : '';
}
