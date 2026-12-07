/** Use the existing Fault Lines field as an optional overlay on terrain. */
const clamp = (v) => Math.max(0, Math.min(1, v));
export function overlayFaults(fault, terrain, { blend = 0.65 } = {}) {
  if (terrain && (
    !terrain.data ||
    !(terrain.data instanceof Float32Array) ||
    terrain.width !== fault.width ||
    terrain.height !== fault.height ||
    terrain.data.length !== fault.data.length
  ))
    throw new RangeError("Fault Lines base terrain must match generator resolution");
  const data = new Float32Array(fault.data.length),
    strength = clamp(blend);
  const mask = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const displacement = (fault.data[i] - 0.5) * 2;
    mask[i] = clamp(Math.abs(displacement));
    if (terrain) data[i] = clamp(terrain.data[i] + displacement * strength * 0.5);
  }
  return {
    heightmap: terrain ? {
      width: fault.width,
      height: fault.height,
      data,
      metadata: { ...terrain.metadata, operation: "fault-lines", kind: "modified-terrain" },
    } : fault,
    faults: {
      width: fault.width,
      height: fault.height,
      data: mask,
      metadata: { operation: "fault-lines", kind: "fault-influence-mask" },
    },
  };
}
