// Experimental worker boundary. Trusted code only; a Worker is not a security sandbox.
self.onmessage = ({data}) => {
  try {
    const {source, field, parameters = {}, extraFields = {}, outputPorts = []} = data;
    if (typeof source !== 'string' || source.length > 65536) throw new Error('Invalid script source');
    const {width, height, values} = field ?? {};
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 16777216 || !(values instanceof Float32Array) || values.length !== width * height) throw new Error('Invalid input heightmap');
    const extra = {};
    for (const [name, candidate] of Object.entries(extraFields)) {
      if (!candidate || candidate.width !== width || candidate.height !== height ||
          !(candidate.values instanceof Float32Array) || candidate.values.length !== values.length)
        throw new Error(`Input ${name} must match the primary heightmap resolution`);
      extra[name] = candidate.values;
    }
    const fn = new Function('height', 'x', 'y', 'params', 'inputs', '"use strict";\n' + source);
    const ports = [{id:'heightmap',name:'heightmap',kind:'heightmap'}, ...outputPorts];
    const multi = outputPorts.length > 0;
    const outputs = Object.fromEntries(ports.map(port => [port.id, new Float32Array(values.length)]));
    for (let i = 0; i < values.length; i++) {
      const inputs = {heightmap: values[i]};
      for (const [name, values] of Object.entries(extra)) inputs[name] = values[i];
      const value = fn(values[i], (i % width) / Math.max(1, width - 1), Math.floor(i / width) / Math.max(1, height - 1), parameters, inputs);
      if (multi && (!value || typeof value !== 'object')) throw new Error('Multiple outputs require an object return, e.g. return {heightmap: height, mask: 1};');
      for (const port of ports) {
        const v = multi ? value[port.name] : value;
        if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Non-finite or missing output ${port.name} at pixel ${i}`);
        outputs[port.id][i] = port.kind === 'mask' ? Math.max(0, Math.min(1, v)) : v;
      }
    }
    if (!multi) self.postMessage({values:outputs.heightmap}, [outputs.heightmap.buffer]);
    else self.postMessage({outputs}, Object.values(outputs).map(channel => channel.buffer));
  } catch (error) { self.postMessage({error: String(error?.message ?? error)}); }
};
