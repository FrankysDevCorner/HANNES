import { materialLayerParameters } from '../../../engine/materials/layer-parameters.js';
export { DEFAULT_MATERIAL_LAYERS } from '../../../engine/materials/layer-parameters.js';

export function materialLayers(node) {
  return materialLayerParameters(node.parameters);
}

