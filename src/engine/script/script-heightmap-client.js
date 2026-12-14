/** Experimental asynchronous script execution boundary.
 * The disposable worker hosts the isolated QuickJS runtime.
 * Each call owns its worker, allowing independent cancellation and timeouts.
 */
let compiled;
export function scriptTimeoutMs(pixels) {
  // 2 seconds up to 1024², proportional above that, 8 seconds maximum.
  return Math.min(8000, Math.max(2000, Math.ceil(2000 * pixels / (1024 * 1024))));
}

export function executeScriptHeightmap(field, source, parameters = {}, {timeoutMs, signal, extraFields = {}, outputPorts = []} = {}) {
  if (!field || !Number.isInteger(field.width) || !Number.isInteger(field.height) ||
      field.width < 1 || field.height < 1 || field.width * field.height > 16777216 ||
      !(field.data instanceof Float32Array) || field.data.length !== field.width * field.height)
    return Promise.reject(new TypeError('Invalid heightmap'));
  // Check before structured cloning any input into the disposable worker.
  const extras = Object.keys(extraFields).length;
  if (!Array.isArray(outputPorts) || outputPorts.length > 29 || extras > 31)
    return Promise.reject(new Error('Invalid script channel count'));
  if ((2 + extras + outputPorts.length) * field.data.byteLength > 128 * 1024 * 1024)
    return Promise.reject(new Error('Script buffers exceed 128 MiB. Reduce resolution or channel count.'));
  for (const [name, extra] of Object.entries(extraFields)) {
    if (!extra || extra.width !== field.width || extra.height !== field.height ||
        !(extra.data instanceof Float32Array) || extra.data.length !== field.data.length)
      return Promise.reject(new TypeError(`Input ${name} must match the primary heightmap resolution`));
  }
  if (typeof source !== 'string' || source.length > 65536)
    return Promise.reject(new TypeError('Invalid script source'));
  if (timeoutMs === undefined) timeoutMs = scriptTimeoutMs(field.data.length);
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000)
    return Promise.reject(new RangeError('Invalid timeout'));
  if (signal?.aborted)
    return Promise.reject(new DOMException('Script execution cancelled', 'AbortError'));
  return new Promise((resolve, reject) => {
    let worker;
    try { worker = new Worker(new URL('./script-heightmap-worker.js', import.meta.url), {type:'module'}); }
    catch (error) { reject(error); return; }
    let settled = false;
    let timer;
    const abort = () => finish(new DOMException('Script execution cancelled', 'AbortError'));
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      worker.terminate();
      if (error) reject(error); else resolve(result);
    };
    signal?.addEventListener('abort', abort, {once:true});
    if (signal?.aborted) { abort(); return; }
    timer = setTimeout(() => finish(new Error('Script execution timed out')), timeoutMs);
    worker.onmessage = ({data}) => {
      if (data?.error) return finish(new Error(data.error));
      const channels = outputPorts.length ? [{id:'heightmap'},...outputPorts] : [{id:'heightmap'}];
      const results = {};
      for (const port of channels) {
        const values = outputPorts.length ? data?.outputs?.[port.id] : data?.values;
        if (!(values instanceof Float32Array) || values.length !== field.data.length)
          return finish(new Error(`Invalid script worker result for ${port.id}`));
        results[port.id] = {...field, data:values, metadata:{...field.metadata, operation:'script-heightmap'}};
      }
      if (data?.compiled && globalThis.WebAssembly && data.compiled instanceof WebAssembly.Module)
        compiled = data.compiled;
      finish(null, outputPorts.length ? results : results.heightmap);
    };
    worker.onerror = (event) => finish(new Error(event.message || 'Script worker failed'));
    worker.onmessageerror = () => finish(new Error('Script worker response unreadable'));
    try {
      worker.postMessage({compiled, source, parameters, field:{width:field.width,height:field.height,values:field.data},
        outputPorts, extraFields:Object.fromEntries(Object.entries(extraFields).map(([name, value]) =>
          [name, {width:value.width,height:value.height,values:value.data}]))});
    } catch (error) { finish(error); }
  });
}
