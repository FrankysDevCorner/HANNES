// One disposable worker and one fresh WebAssembly instance per invocation.
// No host callbacks, module loader, browser APIs or native JS fallback in the guest.
import { createEngine, Scope } from '../../../vendor/quickjs/runtime.js';
import { normalizeScriptOutputs } from './script-outputs.js';

const MiB = 1024 * 1024;

// This fixed program runs entirely inside QuickJS. Source is a string argument,
// never interpolated into the host program. Only a flat buffer can be returned.
const evaluator = String.raw`
(function (source, config, primary, ...secondary) {
  const asString = String;
  const {width, height, names, ports, parameters} = JSON.parse(config);
  const values = new Float32Array(primary);
  const extra = secondary.map(buffer => new Float32Array(buffer));
  const size = values.length;
  const output = new Float32Array(size * ports.length);
  const buffer = output.buffer;
  const dx = Math.max(1, width - 1), dy = Math.max(1, height - 1);
  const finite = Number.isFinite, min = Math.min, max = Math.max;
  const multi = ports.length > 1;
  let index = 0;
  try {
    const pixel = Function('height','x','y','params','inputs','"use strict";\n' + JSON.parse(source));
    // A single channel without aliases is the common preview path.
    // Allocate a fresh object even here: scripts can retain input references.
    if (!multi && names.length === 0) {
      for (let row = 0; row < height; row++) {
        const y = row / dy;
        for (let col = 0; col < width; col++, index++) {
          const h = values[index];
          const v = pixel(h, col / dx, y, parameters, {heightmap:h});
          if (!finite(v)) return 'Non-finite or missing output heightmap at pixel ' + index;
          output[index] = v;
        }
      }
      return buffer;
    }
    for (let row = 0; row < height; row++) {
      const y = row / dy;
      for (let col = 0; col < width; col++, index++) {
        const h = values[index];
        const inputs = {heightmap:h};
        for (let k = 0; k < names.length; k++) inputs[names[k]] = extra[k][index];
        const value = pixel(h, col / dx, y, parameters, inputs);
        if (!multi) {
          if (!finite(value)) return 'Non-finite or missing output heightmap at pixel ' + index;
          output[index] = value;
          continue;
        }
        if (!value || typeof value !== 'object') return 'Multiple outputs require an object return.';
        for (let k = 0; k < ports.length; k++) {
          const port = ports[k], v = value[port.name];
          if (!finite(v)) return 'Non-finite or missing output ' + port.name + ' at pixel ' + index;
          output[k * size + index] = port.kind === 'mask' ? max(0, min(1, v)) : v;
        }
      }
    }
    return buffer;
  } catch (error) {
    const message = asString(error);
    return message.length <= 384 ? message : 'Script failed at pixel ' + index;
  }
})
`;

function run(engine, data) {
  const {source, field, parameters = {}, extraFields = {}, outputPorts = []} = data;
  if (typeof source !== 'string' || source.length > 65536) throw Error('Invalid script source');
  const {width, height, values} = field ?? {};
  const size = width * height;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      size > 16777216 || !(values instanceof Float32Array) || values.length !== size) throw Error('Invalid input heightmap');
  const names = Object.keys(extraFields);
  if (names.length > 31 || names.some(name => !/^[a-zA-Z_$][\w$]*$/.test(name) ||
      ['__proto__','constructor','prototype','heightmap'].includes(name))) throw Error('Invalid script inputs');
  const fields = [values];
  for (const name of names) {
    const candidate = extraFields[name];
    if (candidate?.width !== width || candidate.height !== height ||
        !(candidate.values instanceof Float32Array) || candidate.values.length !== size)
      throw Error('Script input resolution mismatch');
    fields.push(candidate.values);
  }
  const ports = [{id:'heightmap',name:'heightmap',kind:'heightmap'}, ...normalizeScriptOutputs(outputPorts)];
  if ((fields.length + ports.length) * size * 4 > 128 * MiB)
    throw Error('Script buffers exceed 128 MiB. Reduce resolution or channel count.');
  if (Object.values(parameters).some(v => !Number.isFinite(v) && typeof v !== 'boolean'))
    throw Error('Script parameters must be finite numbers or booleans.');
  const config = JSON.stringify({width,height,names,ports,parameters});
  if (config.length > 65536) throw Error('Script configuration is too large.');

  return Scope.withScope(scope => {
    const vm = scope.manage(engine.newContext());
    vm.runtime.setMemoryLimit(192 * MiB);
    vm.runtime.setMaxStackSize(512 * 1024);
    const fn = scope.manage(vm.unwrapResult(vm.evalCode(evaluator, 'heightmap.js', {type:'global'})));
    const args = [scope.manage(vm.newString(JSON.stringify(source))), scope.manage(vm.newString(config))];
    for (const field of fields) {
      const raw = field.byteOffset || field.byteLength !== field.buffer.byteLength ? field.slice().buffer : field.buffer;
      args.push(scope.manage(vm.newArrayBuffer(raw)));
    }
    const result = vm.callFunction(fn, vm.undefined, ...args);
    if (result.error) {
      result.error.dispose();
      throw Error('Isolated script failed or exceeded its resource limit.');
    }
    const handle = scope.manage(result.value);
    if (vm.typeof(handle) === 'string') throw Error(vm.getString(handle).slice(0, 384) || 'Script failed');
    const bytes = scope.manage(vm.getArrayBuffer(handle)).value;
    if (bytes.byteLength !== ports.length * size * 4) throw Error('Unexpected script result size');
    const output = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
    const results = {};
    for (const [i, port] of ports.entries()) {
      const channel = output.slice(i * size, (i + 1) * size);
      for (let j = 0; j < channel.length; j++) {
        if (!Number.isFinite(channel[j])) throw Error('Script output exceeds the finite Float32 range');
      }
      results[port.id] = channel;
    }
    return results;
  });
}

self.onmessage = async ({data}) => {
  try {
    let engine, wasmModule;
    try {
      // Recheck the new worker's own policy even for a previously compiled module.
      if (data.compiled) await WebAssembly.compile(new Uint8Array([0,97,115,109,1,0,0,0]));
      ({engine, wasmModule} = await createEngine(data.compiled));
    }
    catch { throw Error('Isolated script engine unavailable. Check WebAssembly support and site policy.'); }
    const outputs = run(engine, data);
    const message = data.outputPorts?.length ? {outputs} : {values:outputs.heightmap};
    const transfers = Object.values(outputs).map(channel => channel.buffer);
    // Only the immutable module can be shared. The instance, heap and guest die here.
    if (!data.compiled) {
      try { self.postMessage({...message, compiled:wasmModule}, transfers); return; }
      catch (error) { if (error.name !== 'DataCloneError') throw error; }
    }
    self.postMessage(message, transfers);
  } catch (error) {
    self.postMessage({error: String(error?.message ?? error).slice(0, 512)});
  }
};
