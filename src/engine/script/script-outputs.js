/** Configurable per-pixel scalar outputs. Mask channels use heightmap data for compatibility. */
const validName = /^[A-Za-z_$][\w$]*$/;
const forbidden = new Set(['__proto__','prototype','constructor','heightmap']);
export function normalizeScriptOutputs(outputs) {
  if (outputs == null) return [];
  if (!Array.isArray(outputs) || outputs.length > 29) throw new Error('At most 29 additional script outputs are supported');
  const ids = new Set(['heightmap']);
  const names = new Set(['heightmap']);
  return outputs.map(item => {
    const id = String(item?.id ?? '');
    const name = String(item?.name ?? '').trim();
    if (!/^script-out-[a-zA-Z0-9_-]+$/.test(id) || ids.has(id)) throw new Error(`Invalid or duplicate script output ID: ${id}`);
    if (!validName.test(name) || forbidden.has(name) || names.has(name)) throw new Error(`Invalid or duplicate script output name: ${name}`);
    const kind = item?.kind === 'mask' ? 'mask' : 'heightmap';
    ids.add(id); names.add(name);
    return {id,name,kind};
  });
}
