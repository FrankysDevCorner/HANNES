import { largestRaster, resizeRaster } from '../resolution/node-resolution-policy.js';
import { normalizeScriptOutputs } from './script-outputs.js';
import { normalizeScriptInputs } from './script-inputs.js';
/**
 * Async heightmap scripts on the dependency path of the requested output.
 * Each script receives its input from the normal graph evaluator, with already
 * completed script results injected as caller-owned, per-evaluation values.
 * Unrelated scripts are never executed, including scripts in other groups.
 */
import { evaluateGraph } from '../core/graph.js';
import { executeScriptHeightmap } from './script-heightmap-client.js';
import { scriptControlValues } from './script-controls.js';

const outputTypes = new Set(['output', 'terrain-output-simple', 'terrain-output-material', 'seamless-terrain-output']);
const cancelled = () => new DOMException('Script execution cancelled', 'AbortError');

export async function evaluateScriptGraph(graph, {signal, timeoutMs, cache, outputNodeId, outputPort, profile = false, worldTileCapture, runScript = executeScriptHeightmap} = {}) {
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.connections))
    throw new TypeError('Invalid graph');
  const byId = new Map(graph.nodes.map(node => [node.id, node]));
  const outputs = graph.nodes.filter(node => outputTypes.has(node.type));
  const terminal = outputNodeId ? (outputPort !== undefined ? byId.get(outputNodeId) : outputs.find(node => node.id === outputNodeId)) : (outputs.length === 1 ? outputs[0] : null);
  if (!terminal) throw new Error('Script evaluation requires a selected Terrain Output');

  const visited = new Set();
  const visiting = new Set();
  const order = [];
  function visit(id) {
    if (visiting.has(id)) throw new Error(`cycle detected at node: ${id}`);
    if (visited.has(id)) return;
    const node = byId.get(id);
    if (!node) throw new Error(`connection references unknown node: ${id}`);
    visiting.add(id);
    for (const edge of graph.connections.filter(edge => edge.to?.node === id)) visit(edge.from.node);
    visiting.delete(id);
    visited.add(id);
    order.push(id);
  }
  visit(terminal.id);
  const scripts = order.filter(id => byId.get(id).type === 'script-heightmap');
  const precomputedOutputs = new Map();
  for (const id of scripts) {
    if (signal?.aborted) throw cancelled();
    const script = byId.get(id);
    const incoming = graph.connections.filter(edge => edge.to?.node === id && edge.to?.input === 'heightmap');
    const customMode = script.parameters?.scriptInputMode === 'custom';
    if (!customMode && incoming.length !== 1) throw new Error(`Script must have one heightmap input: ${id}`);
    const customPorts = normalizeScriptInputs(script.parameters?.scriptInputs);
    const firstPort = customMode ? customPorts.find(port => graph.connections.some(edge => edge.to?.node === id && edge.to?.input === port.id)) : null;
    const source = customMode ? graph.connections.find(edge => edge.to?.node === id && edge.to?.input === firstPort?.id)?.from : incoming[0].from;
    let tempId = '__script_upstream_output__';
    while (byId.has(tempId)) tempId += '_';
    // Preserve the full graph for correct validation and processing of any
    // upstream modifiers. Only add a temporary output for this script input.
    const upstream = {
      nodes: [...graph.nodes, {id:tempId,type:'output',parameters:{}}],
      connections: [...graph.connections, {from:{...source},to:{node:tempId,input:'heightmap'}}],
    };
    const resolution = Number(script.parameters?.scriptResolution ?? 256);
    if (customMode && (!Number.isInteger(resolution) || resolution < 16 || resolution > 2048))
      throw new Error('Script resolution must be an integer from 16 to 2048');
    let input = source ? evaluateGraph(upstream, {outputNodeId:tempId,precomputedOutputs,cache}).result
      : {width:resolution,height:resolution,data:new Float32Array(resolution * resolution)};
    if (signal?.aborted) throw cancelled();
    const extraFields = {};
    const aliases = customMode ? customPorts.filter(port => port.id !== firstPort?.id) : [{id:'terrainB',name:'terrainB'}, ...customPorts];
    for (const alias of aliases) {
      const edges = graph.connections.filter(edge => edge.to?.node === id && edge.to?.input === alias.id);
      for (const edge of edges) {
        let extraId = '__script_secondary_output__';
        while (byId.has(extraId)) extraId += '_';
        const secondaryGraph = {
          nodes: [...graph.nodes, {id:extraId,type:'output',parameters:{}}],
          connections: [...graph.connections, {from:{...edge.from},to:{node:extraId,input:'heightmap'}}],
        };
        const field = evaluateGraph(secondaryGraph, {outputNodeId:extraId,precomputedOutputs,cache}).result;
        extraFields[alias.name] = field;
      }
    }
    // Connected inputs share the script iteration grid. Standalone scripts
    // use their configured resolution; custom mode can explicitly generate a new grid.
    const target = customMode && script.parameters?.resolutionMode === 'Custom'
      ? {width:resolution,height:resolution}
      : largestRaster([input,...Object.values(extraFields)]);
    input = resizeRaster(input,target.width,target.height);
    for (const [name,field] of Object.entries(extraFields))
      extraFields[name] = resizeRaster(field,target.width,target.height);
    if (customMode && firstPort) extraFields[firstPort.name] = input;
    const outputPorts = normalizeScriptOutputs(script.parameters?.scriptOutputs);
    const result = await runScript(input, script.parameters?.source ?? 'return height;',
      {...(script.parameters?.params ?? {}), ...scriptControlValues(script.parameters?.scriptControls)}, {signal,timeoutMs,extraFields,outputPorts});
    if (signal?.aborted) throw cancelled();
    precomputedOutputs.set(id, result);
  }
  if (signal?.aborted) throw cancelled();
  const final = evaluateGraph(graph, {outputNodeId:terminal.id,outputPort,precomputedOutputs,cache,profile,worldTileCapture});
  return {...final, executionOrder:final.executionOrder};
}
