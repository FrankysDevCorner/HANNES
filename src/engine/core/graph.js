import { resolutionDescriptor, portResolutions } from "../resolution/resolution-descriptor.js";
import { worldInputDefinition } from "./dynamic-inputs.js";
import { worldTileStore } from "../nodes/compositing/world/tile-evaluation.js";
import { composeWorld } from "../nodes/compositing/world/implementation.js";
import { composerDefinition } from "../nodes/compositing/terrain-composer/definition.js";
import { scriptDefinition } from "../script/script-inputs.js";
import { autoVectorResolutionBoundaries } from "../resolution/vector-auto-boundaries.js";
import { validateTypedResult } from "./typed-results.js";
import { executeVectorResolutionBoundary } from "../resolution/vector-plan-execution.js";
import { prepareNativeResampleGraph } from "../resolution/editor-native-graph.js";
import { evaluateSeamless } from "../nodes/shared/algorithms/seamless/seamless-terrain.js";
import { resolveGeneratedOutputs, alignNodeInputs } from "../resolution/node-resolution-policy.js";
import { getOperation, executeOperation } from "../nodes/registry.js";
import { digestFingerprint } from "./graph-hash.js";

// Bypass is available for every processing node. The first matching input
// type is passed through for each output; generators have no input and emit
// no data. Output nodes are deliberately excluded by the editor.
export function bypassInput(definition) {
  if (!definition?.outputs?.length) return null;
  const output = definition.outputs[0];
  return definition.inputs.find((input) => input.type === output.type)?.id ?? null;
}

function bypassValues(definition, inputs, parameters) {
  // A mask-only layout has no terrain output to pass through.
  if (definition.type === "settlement-layout" && inputs.heightmap) {
    const {width,height}=alignNodeInputs(definition.type,{heightmap:inputs.heightmap},parameters).heightmap;
    return definition.outputs.map(port=>[port.id,{width,height,data:new Float32Array(width*height),metadata:{kind:port.id==="buildings"?"building-mask":port.id==="roads"?"road-mask":port.id+"-mask"}}]);
  }
  if (["building-pad","road-path","river-path","bridge-anchors","settlement","exclusion-zone"].includes(definition.type) && inputs.heightmap) {
    const source = inputs.heightmap;
    const mask = {width:source.width,height:source.height,data:new Float32Array(source.data.length),
      metadata:{kind:({"river-path":"river-mask","road-path":"road-mask","bridge-anchors":"anchor-mask","settlement":"building-mask","exclusion-zone":"exclusion-mask"})[definition.type] ?? "pad-mask"}};
    const values = definition.type === "exclusion-zone"
      ? {mask,allowed:{...mask,data:new Float32Array(source.data.length).fill(1),metadata:{kind:"allowed-mask"}}}
      : {heightmap:source,mask};
    return Object.entries(resolveGeneratedOutputs(definition.type,values,parameters));
  }
  return new Map(definition.outputs.map((output) => {
    const input = definition.inputs.find((port) => port.type === output.type && inputs[port.id] !== undefined);
    return [output.id, input ? inputs[input.id] : undefined];
  }));
}

/**
 * Evaluate the dependencies of a selected Output node.
 * Graph connections use named ports, independent of UI node positions.
 */
export function evaluateGraph(graph, options = {}) {
  return completeEvaluation(evaluateGraphSteps(graph, options));
}

function completeEvaluation(steps) {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/**
 * Evaluate the same graph as evaluateGraph, but give the worker an opportunity
 * to process cancellation messages between complete, validated node results.
 * The caller-owned cache survives cancellation; partial results never enter it.
 * A synchronous node (including nested World/Seamless operations) is atomic.
 */
export async function evaluateGraphCooperatively(graph, options = {}, {
  signal, sliceMs = 12, yieldControl = () => new Promise(resolve => setTimeout(resolve, 0)),
} = {}) {
  const steps = evaluateGraphSteps(graph, options);
  const check = () => {
    if (signal?.aborted) throw Object.assign(new Error("Graph evaluation cancelled."), { name: "AbortError" });
  };
  let nextYield = performance.now() + sliceMs;
  try {
    check();
    let step = steps.next();
    while (!step.done) {
      if (performance.now() >= nextYield) {
        await yieldControl();
        check();
        nextYield = performance.now() + sliceMs;
      }
      check();
      step = steps.next();
    }
    check();
    return step.value;
  } finally {
    steps.return();
  }
}

function* evaluateGraphSteps(graph, options = {}) {
  graph = prepareNativeResampleGraph(graph);
  if (options.vectorResolutionBoundaries == null) {
    const inferred = autoVectorResolutionBoundaries(graph);
    if (Object.keys(inferred).length) options = {...options, vectorResolutionBoundaries: inferred};
  }
  const targets = graph?.nodes?.filter((n) => isPreviewTarget(n)) ?? [];
  const target =
    options.outputNodeId === undefined
      ? targets.length === 1
        ? targets[0]
        : null
      : targets.find((n) => n.id === options.outputNodeId);
  if (target?.type === "seamless-terrain-output" &&
      !graph.nodes.some((n) => n.bypassed === true))
    return evaluateSeamless(graph, { ...target.parameters, enabled: true }, (g) => {
      const r = evaluateSingleGraph(g, { ...options, outputNodeId: target.id });
      if (options.cache instanceof Map)
        while (options.cache.size > 160) options.cache.delete(options.cache.keys().next().value);
      return r;
    });
  return yield* evaluateSingleGraphSteps(graph, options);
}
export function isPreviewTarget(node) {
  return ["output", "terrain-output-simple", "terrain-output-material", "seamless-terrain-output"].includes(node?.type);
}
function evaluateSingleGraph(graph, options) {
  return completeEvaluation(evaluateSingleGraphSteps(graph, options));
}

function* evaluateSingleGraphSteps(graph, { outputNodeId, outputPort, profile = false, cache = null, vectorResolutionBoundaries = null, precomputedOutputs = null, onProgress } = {}) {
  if (vectorResolutionBoundaries !== null && (typeof vectorResolutionBoundaries !== "object" || Array.isArray(vectorResolutionBoundaries)))
    throw new TypeError("vectorResolutionBoundaries must be a keyed object");
  const clock = () => performance.now();
  const evaluationStart = profile ? clock() : 0;
  if (
    !graph ||
    typeof graph !== "object" ||
    !Array.isArray(graph.nodes) ||
    !Array.isArray(graph.connections) ||
    graph.nodes.length === 0
  ) {
    throw new TypeError("graph requires nonempty nodes and a connections array");
  }

  const nodes = new Map();
  const definitions = new Map();
  for (const node of graph.nodes) {
    if (!node || typeof node.id !== "string" || !node.id.trim()) {
      throw new TypeError("node id must be a nonempty string");
    }
    if (nodes.has(node.id)) throw new Error(`duplicate node id: ${node.id}`);
    if (
      node.parameters !== undefined &&
      (!node.parameters || typeof node.parameters !== "object" || Array.isArray(node.parameters))
    ) {
      throw new TypeError(`invalid parameters on node: ${node.id}`);
    }
    nodes.set(node.id, node);
    definitions.set(node.id, worldInputDefinition(node, composerDefinition(node, scriptDefinition(node, getOperation(node.type)))));
  }

  const display = (id) => nodes.get(id)?.title?.trim() || id;
  const incoming = new Map([...nodes.keys()].map((id) => [id, new Map()]));
  for (const connection of graph.connections) {
    const from = connection?.from;
    const to = connection?.to;
    if (!from || !to || !nodes.has(from.node) || !nodes.has(to.node)) {
      throw new Error("connection references unknown node");
    }
    const sourcePort = definitions.get(from.node).outputs.find((p) => p.id === from.output);
    const targetPort = definitions.get(to.node).inputs.find((p) => p.id === to.input);
    if (!sourcePort || !targetPort || targetPort.dynamicPlaceholder) throw new Error("connection references unknown port");
    if (sourcePort.type !== targetPort.type) throw new Error("connection port type mismatch");
    const inputs = incoming.get(to.node);
    if (inputs.has(to.input))
      throw new Error(`duplicate connection to ${display(to.node)}.${to.input}`);
    inputs.set(to.input, { node: from.node, port: from.output });
  }

  // Keep the serialized wiring intact, but treat an OFF reroute as an unplugged output.
  for (const inputs of incoming.values()) {
    for (const [port, source] of inputs) {
      const node = nodes.get(source.node);
      if (node.type.startsWith("reroute-") && node.parameters?.enabled === false)
        inputs.delete(port);
    }
  }

  const outputs = graph.nodes.filter(isPreviewTarget);
  let target;
  if (outputNodeId !== undefined) {
    target = nodes.get(outputNodeId);
    if (
      !target ||
      (outputPort === undefined && !["output", "terrain-output-simple", "terrain-output-material", "seamless-terrain-output", "multi-channel-output"].includes(target.type))
    )
      throw new Error(`unknown output node: ${outputNodeId}`);
  } else if (outputs.length === 1) {
    target = outputs[0];
  } else if (outputs.length === 0) {
    throw new Error("graph has no output node");
  } else {
    throw new Error("multiple output nodes; specify outputNodeId");
  }

  if (outputPort !== undefined && !definitions.get(target.id).outputs.some(p => p.id === outputPort))
    throw Object.assign(new Error(`unknown output port: ${outputPort}`), { nodeId: target.id });
  const state = new Map();
  const executionOrder = [];
  function visit(id) {
    if (state.get(id) === "visiting") throw Object.assign(new Error(`cycle detected at node: ${display(id)}`), { nodeId: id });
    if (state.get(id) === "done") return;
    state.set(id, "visiting");
    for (const port of definitions.get(id).inputs) {
      const connection = incoming.get(id).get(port.id);
      if (!connection) {
        if (port.optional || nodes.get(id).bypassed === true) continue;
        throw Object.assign(new Error(`missing required connection: ${display(id)}.${port.id}`), { nodeId: id });
      }
      visit(connection.node);
    }
    state.set(id, "done");
    executionOrder.push(id);
  }
  visit(target.id);

  // World consumes source references, not the regular raster values. Keep
  // full dependency validation above, but execute only raster consumers.
  // Bypassed World still needs its ordinary pass-through input.
  const referenceOnly = id => nodes.get(id).type === "world" &&
    nodes.get(id).bypassed !== true && Array.isArray(nodes.get(id).parameters?.worldInputs);
  const required = new Set();
  function requireRaster(id) {
    if (required.has(id)) return;
    required.add(id);
    if (!referenceOnly(id)) for (const source of incoming.get(id).values()) requireRaster(source.node);
  }
  requireRaster(target.id);
  // Preserve seamless metadata propagation for graphs containing seamless stages.
  if (!graph.nodes.some(n => n.type === "seamless-terrain" || n.type === "seamless-terrain-output")) {
    for (let i = executionOrder.length - 1; i >= 0; i--)
      if (!required.has(executionOrder[i])) executionOrder.splice(i, 1);
  }

  const nodeOutputs = new Map();
  const terminalResults = new Map();
  const useCache = cache instanceof Map;
  const fingerprints = useCache ? new Map() : null;
  // A precomputed script may change despite identical parameters. Neither it
  // nor any consumer may reuse or populate persistent cache entries.
  const volatile = useCache && precomputedOutputs instanceof Map ? new Set(precomputedOutputs.keys()) : null;
  const timings = [];
  let cacheHits = 0,
    cacheMisses = 0;
  // A caller-owned Map keeps results between evaluations. Keys incorporate the
  // operation, parameters, incoming ports and transitive upstream fingerprints.
  // The cache is optional; callers can always run uncached.
  const stable = (value) =>
    JSON.stringify(value, (_key, val) =>
      val && typeof val === "object" && !Array.isArray(val)
        ? Object.fromEntries(
            Object.keys(val)
              .sort()
              .map((key) => [key, val[key]]),
          )
        : val,
    );

  function expandTerrain(id) {
    const source = incoming.get(id).get("heightmap");
    const ancestors = new Set();
    function collect(key) {
      if (ancestors.has(key)) return;
      ancestors.add(key);
      for (const s of incoming.get(key).values()) collect(s.node);
    }
    collect(source.node);
    if ([...ancestors].some((key) => nodes.get(key).type === "seamless-terrain"))
      throw new Error("Nested Seamless Terrain nodes are not supported yet.");
    let terminal = "__terrain_stage__";
    while (nodes.has(terminal)) terminal += "_";
    const upstream = {
      nodes: [
        ...graph.nodes.filter((n) => ancestors.has(n.id)),
        { id: terminal, type: "output", parameters: {} },
      ],
      connections: [
        ...graph.connections.filter((c) => ancestors.has(c.from.node) && ancestors.has(c.to.node)),
        {
          from: { node: source.node, output: source.port },
          to: { node: terminal, input: "heightmap" },
        },
      ],
    };
    return evaluateSeamless(upstream, { ...nodes.get(id).parameters, enabled: true }, (g) =>
      evaluateSingleGraph(g, { outputNodeId: terminal }),
    ).result;
  }
  for (const id of executionOrder) {
    const definition = definitions.get(id);
    const inputs = {};
    for (const port of definition.inputs) {
      const source = incoming.get(id).get(port.id);
      if (source) {
        let value = nodeOutputs.get(source.node)?.get(source.port);
        const boundary = vectorResolutionBoundaries?.[`${id}:${port.id}`];
        if (boundary !== undefined) {
          if (port.type !== "vector-field") throw new TypeError(`vector resolution boundary requires a vector-field input: ${id}.${port.id}`);
          if (boundary?.sourceNodeId !== source.node || boundary?.sourcePort !== source.port)
            throw new Error(`vector resolution boundary source mismatch: ${id}.${port.id}`);
          value = executeVectorResolutionBoundary(boundary.plan, value);
        }
        inputs[port.id] = value;
      }
    }
    // Boundaries must be attached to real connected vector inputs, never silently ignored.
    if (vectorResolutionBoundaries) for (const port of definition.inputs) {
      if (`${id}:${port.id}` in vectorResolutionBoundaries && !incoming.get(id).has(port.id))
        throw new Error(`vector resolution boundary has no connection: ${id}.${port.id}`);
    }
    const node = nodes.get(id);
    const bypassed = node.bypassed === true && definition.outputs.length > 0;
    const missingInput = definition.inputs.some((port) =>
      !port.optional && inputs[port.id] === undefined);
    // A bypassed generator (or a missing upstream result) produces no output.
    // Downstream processors do not run on nonexistent data.
    const noData = !bypassed && missingInput;
    if (volatile && [...incoming.get(id).values()].some(source => volatile.has(source.node)))
      volatile.add(id);
    const cacheable = useCache && !volatile?.has(id);
    let key;
    if (cacheable) {
      const signature = digestFingerprint(stable([
        node.type,
        node.bypassed === true,
        node.parameters ?? {},
        node.type === "world" ? (node.worldContext ?? graph) : null,
        definition.inputs.map((port) => {
          const source = incoming.get(id).get(port.id);
          return source ? [port.id, fingerprints.get(source.node), source.port, vectorResolutionBoundaries?.[`${id}:${port.id}`]?.plan ?? null] : [port.id, null];
        }),
      ]));
      fingerprints.set(id, signature);
      key = stable([id, signature]);
    }
    const hit = cacheable && cache.has(key);
    // Publish only real work, not cache hits or skipped nodes. The worker
    // reports the outer operation for nested synchronous evaluations.
    if (!hit && !bypassed && !noData && !(precomputedOutputs instanceof Map && precomputedOutputs.has(id)))
      onProgress?.({id, label:node.title?.trim() || definition.label || node.type});
    const started = profile ? clock() : 0;
    let result;
    try {
      result = hit
        ? cache.get(key)
        : bypassed || noData
          ? undefined
          : precomputedOutputs instanceof Map && precomputedOutputs.has(id)
            ? precomputedOutputs.get(id)
            : node.type === "seamless-terrain"
            ? expandTerrain(id)
            : node.type === "world"
            ? composeWorld(node.parameters, node.worldContext ?? {graph,groups:[],worldId:id}, worldTileStore(cache))
            : executeOperation(node.type, inputs, node.parameters ?? {});
    } catch (error) {
      throw Object.assign(node.title?.trim() ? new Error(`${display(id)}: ${error.message}`, { cause: error }) : new Error(error?.message ?? String(error), { cause: error }), { nodeId: id });
    }
    // Unary heightmap filters retain the grid layout even if they rebuild metadata.
    const sourceMap =
      definition.inputs.filter((p) => p.type === "heightmap").length === 1
        ? inputs[definition.inputs.find((p) => p.type === "heightmap").id]
        : null;
    if (
      !hit &&
      sourceMap?.metadata?.seamlessTerrain &&
      definition.outputs.length === 1 &&
      definition.outputs[0].type === "heightmap" &&
      result?.data &&
      sourceMap.width === result.width && sourceMap.height === result.height &&
      !result.metadata?.seamlessTerrain
    ) {
      result = {
        ...result,
        metadata: { ...result.metadata, seamlessTerrain: sourceMap.metadata.seamlessTerrain },
      };
    }
    if (isPreviewTarget(node)) terminalResults.set(id, result);
    // Multi-output operations return an explicitly port-keyed result object.
    // Legacy single-output operations continue to return the field directly.
    const values = isPreviewTarget(node)
      ? []
      : bypassed
        ? [...bypassValues(definition, inputs, node.parameters)]
        : noData
          ? definition.outputs.map((port) => [port.id, undefined])
        : definition.outputs.length > 1
        ? definition.outputs.map((port) => {
            if (!result || typeof result !== "object" || !(port.id in result))
              throw Object.assign(new Error(`operation ${node.type} did not return output ${port.id}`), { nodeId: id });
            return [port.id, result[port.id]];
          })
        : [[definition.outputs[0].id, result]];
    // Capture actual port dimensions, including bypass routes and independent
    // material maps. Only metadata crosses the worker boundary.
    if (profile) timings.push({
      id, type:node.type, durationMs:clock()-started, cached:hit,
      inputResolution:portResolutions(Object.entries(inputs)),
      outputResolution:portResolutions(values),
      ...(isPreviewTarget(node) ? {terminalResolution:resolutionDescriptor(result)} : {}),
      ...(node.type==="settlement" && !bypassed && !noData &&
        Array.isArray(result?.heightmap?.metadata?.settlementPads)
        ? {settlementStatus:{placed:result.heightmap.metadata.settlementPads.length,
            requested:node.parameters?.count ?? 8}} : {}),
    });
    for (const [portId, value] of values) {
      const port = definition.outputs.find((p) => p.id === portId);
      if (port) {
        try { validateTypedResult(port.type, value, `${display(id)}.${portId}`); }
        catch (error) { throw Object.assign(error, { nodeId: id }); }
      }
    }
    if (cacheable) {
      if (hit) cacheHits++;
      else {
        cacheMisses++;
        cache.set(key, result);
      }
    }
    nodeOutputs.set(id, new Map(values));
    yield; // Only a fully validated node is allowed to be cached before yielding.
  }

  return {
    result:
      outputPort !== undefined ? nodeOutputs.get(target.id)?.get(outputPort) :
      target.type === "multi-channel-output"
        ? Object.fromEntries(nodeOutputs.get(target.id))
        : target.type === "output" || target.type === "terrain-output-simple" || target.type === "terrain-output-material"
          ? terminalResults.get(target.id)
        : incoming.get(target.id).has("heightmap")
          ? nodeOutputs
              .get(incoming.get(target.id).get("heightmap").node)
              .get(incoming.get(target.id).get("heightmap").port)
          : undefined,
    executionOrder,
    nodeOutputs,
    outputNodeId: target.id,
    ...(profile
      ? { profile: { totalMs: clock() - evaluationStart, timings, cacheHits, cacheMisses } }
      : {}),
  };
}

export { digestFingerprint } from "./graph-hash.js";
