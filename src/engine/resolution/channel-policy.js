// @ts-check
/** Pure planning contracts. No raster manipulation or production integration. */
export const CHANNEL_METHODS = Object.freeze({
  heightmap: ['bilinear', 'nearest'],
  mask: ['bilinear', 'nearest'],
  'vector-field': ['bilinear', 'nearest'],
  albedo: ['linear-light-bilinear', 'nearest'],
  normal: ['vector-bilinear-renormalize', 'nearest-renormalize'],
  bump: ['bilinear', 'nearest'],
  roughness: ['bilinear', 'nearest'],
  material: ['per-channel']
});

export function validateChannelPolicy(semantic, policy) {
  if (!Object.hasOwn(CHANNEL_METHODS, semantic)) return {valid:false,code:'UNKNOWN_CHANNEL'};
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) return {valid:false,code:'MISSING_CHANNEL_POLICY'};
  if (!CHANNEL_METHODS[semantic].includes(policy.method)) return {valid:false,code:'INVALID_CHANNEL_METHOD'};
  if (semantic === 'material') {
    const channels = policy.channels;
    if (!channels || typeof channels !== 'object' || Array.isArray(channels) || !Object.keys(channels).length)
      return {valid:false,code:'MISSING_MATERIAL_CHANNELS'};
    for (const [channel, channelPolicy] of Object.entries(channels)) {
      if (channel === 'material') return {valid:false,code:'NESTED_MATERIAL_UNSUPPORTED'};
      const result = validateChannelPolicy(channel,channelPolicy);
      if (!result.valid) return {valid:false,code:'INVALID_MATERIAL_CHANNEL',channel,cause:result.code};
    }
  } else if (policy.channels !== undefined) return {valid:false,code:'UNEXPECTED_CHANNELS'};
  return {valid:true,semantic,method:policy.method};
}
