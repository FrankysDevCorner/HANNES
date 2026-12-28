// @ts-check
/** Bounded immutable snapshot history. No browser dependencies. */
function canonical(value) {
  if (value instanceof Map)
    return ["Map", [...value].map(([k, v]) => [canonical(k), canonical(v)])];
  if (value instanceof Set) return ["Set", [...value].map(canonical)];
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, canonical(v)]));
  return value;
}
export function createHistory(limit = 100) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError("Invalid history limit");
  let undo = [],
    redo = [];
  const copy = (v) => structuredClone(v);
  return {
    push(before, after) {
      if (JSON.stringify(canonical(before)) === JSON.stringify(canonical(after))) return false;
      undo.push(copy(before));
      if (undo.length > limit) undo.shift();
      redo = [];
      return true;
    },
    switchesProject(direction) {
      return !!(direction === "undo" ? undo : redo).at(-1)?.projectContext;
    },
    undo(current) {
      if (!undo.length) return null;
      redo.push(copy(current));
      return copy(undo.pop());
    },
    redo(current) {
      if (!redo.length) return null;
      undo.push(copy(current));
      return copy(redo.pop());
    },
    reset() {
      undo = [];
      redo = [];
    },
    get canUndo() {
      return undo.length > 0;
    },
    get canRedo() {
      return redo.length > 0;
    },
    get undoCount() {
      return undo.length;
    },
    get redoCount() {
      return redo.length;
    },
  };
}
