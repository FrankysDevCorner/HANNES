// A shared presentation order for both PBR editing and generation.
import { generatedChannels } from '../../engine/textures/texture-generator.js';
export const pbrDisplayChannels = generatedChannels;
export const pbrChannelLabel = key => key === 'ao' ? 'Ambient occlusion' : key[0].toUpperCase() + key.slice(1);
