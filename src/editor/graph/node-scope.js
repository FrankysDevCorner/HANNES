// Terminal terrain outputs and seamless terrain operations belong to the root graph.
const rootOnly = new Set(["seamless-terrain", "seamless-terrain-output", "output", "terrain-output-simple", "terrain-output-material"]);
export function isNodeAllowed(type, inGroup) {
  return !inGroup || !rootOnly.has(type);
}
