// @ts-check
/** @typedef {import("../../engine/core/types.js").Graph} Graph */

/** @param {object} target @param {object} source */
function replaceContents(target, source) {
  for (const key of Object.keys(target)) if (!(key in source)) delete target[key];
  return Object.assign(target, source);
}

/**
 * Remember one graph and return a function that restores it in place.
 * Node objects keep their identity because an open inspector or dialog holds
 * a reference to the node it edits.
 * @param {Graph} graph
 * @returns {() => void}
 */
export function graphRollback(graph) {
  const saved = structuredClone(graph);
  const live = new Map(graph.nodes.map(node => [node.id, node]));
  return () => {
    replaceContents(graph, saved);
    graph.nodes = saved.nodes.map(node => replaceContents(live.get(node.id) ?? {}, node));
  };
}
