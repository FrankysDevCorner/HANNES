/** Shared helper for node executors: fetch a required input port value. */
export function requireInput(inputs, id) {
  const value = inputs?.[id];
  if (!value) throw new TypeError(`missing required input: ${id}`);
  return value;
}
