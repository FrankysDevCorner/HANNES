import { generateTexture } from '../../engine/textures/texture-generator.js';
self.onmessage = ({ data }) => {
  try {
    const result = generateTexture(data);
    self.postMessage(result, Object.values(result.maps).map(map => map.buffer));
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
