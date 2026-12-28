// @ts-check
/** @typedef {import("../../../core/types.js").Graph} Graph */
/** @typedef {import("../../../core/types.js").Group} Group */

/**
 * Each draft slot keeps the original one-based port number. A new biome
 * has no prior wires, even when it fills a slot vacated in the same edit.
 * @param {number} count
 */
export const biomeSlots = count => Array.from({length: count}, (_, i) => i + 1);

/**
 * Apply one mapping to ordinary connections and group boundary references.
 * Keep external group IDs stable. Never redirect a deleted public port.
 * @param {Graph | Group} graph
 * @param {string} nodeId
 * @param {(number|null)[]} slots
 */
export function remapBiomeConnections(graph, nodeId, slots) {
  function port(node, id, prefix) {
    if (node !== nodeId || !id.startsWith(prefix)) return id;
    const suffix = id.slice(prefix.length);
    if (!/^[1-8]$/.test(suffix)) return id;
    const index = slots.indexOf(Number(suffix));
    return index < 0 ? null : prefix + (index + 1);
  }
  function exposed(node, id, prefix) {
    const next = port(node, id, prefix);
    if (next === null) throw Error(`Hide the exposed group port for ${id} before removing this biome.`);
    return next;
  }
  // Validate both sides before changing the graph, including the last output.
  const inputs = "inputs" in graph ? graph.inputs.map(p => ({
    ...p, to: {...p.to, input: exposed(p.to.node, p.to.input, "mask")}
  })) : [];
  const outputs = "outputs" in graph ? graph.outputs.map(p => ({
    ...p, from: {...p.from, output: exposed(p.from.node, p.from.output, "biome")}
  })) : [];
  graph.connections = graph.connections.flatMap(wire => {
    const {from, to} = wire;
    const output = port(from.node, from.output, "biome");
    const input = port(to.node, to.input, "mask");
    if (output === null || input === null) return [];
    if (output === from.output && input === to.input) return [wire];
    return [{...wire, from: {...from, output}, to: {...to, input}}];
  });
  if ("inputs" in graph) graph.inputs = inputs;
  if ("outputs" in graph) graph.outputs = outputs;
}
