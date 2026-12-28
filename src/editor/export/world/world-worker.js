import { evaluateWorld } from './world-package.js';
self.onmessage = ({ data: { plan, options } }) => {
  try {
    let last = -Infinity;
    const result = evaluateWorld(plan, options, { onProgress: progress => {
      const now = performance.now();
      if (now - last >= 100) {
        last = now;
        self.postMessage({ progress });
      }
    } });
    self.postMessage(result);
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
