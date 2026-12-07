/** User-defined scalar controls for trusted Script Heightmap nodes. */
const identifier = /^[A-Za-z_$][\w$]*$/;
const reserved = new Set(['__proto__', 'prototype', 'constructor']);
export function normalizeScriptControls(controls) {
  if (controls == null) return [];
  if (!Array.isArray(controls) || controls.length > 32) throw new Error('Script controls must be an array of at most 32 items');
  const names = new Set();
  return controls.map((control) => {
    const id = String(control?.id ?? '').trim();
    if (!identifier.test(id) || reserved.has(id) || names.has(id)) throw new Error(`Invalid or duplicate script control: ${id}`);
    names.add(id);
    const type = control.type;
    if (!['number', 'boolean'].includes(type)) throw new Error(`Unsupported script control type: ${type}`);
    const value = type === 'boolean' ? Boolean(control.value) : Number(control.value);
    if (type === 'number' && !Number.isFinite(value)) throw new Error(`Invalid numeric script control: ${id}`);
    return {id, type, value};
  });
}
export function scriptControlValues(controls) {
  const values = Object.create(null);
  for (const control of normalizeScriptControls(controls)) values[control.id] = control.value;
  return values;
}
