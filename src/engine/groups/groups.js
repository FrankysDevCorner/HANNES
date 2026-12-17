import { validPlacementPoints, pointPlacementTypes } from "../nodes/game-design/placement.js";
import { parameterTargets, mappedParameterValue, numericParameter } from "./parameter-links.js";
import { getOperation } from "../nodes/registry.js";
import { evaluateGraph } from "../core/graph.js";
import { normalizeScriptControls } from "../script/script-controls.js";

/**
 * Group definitions are reusable graph templates:
 * {id, nodes, connections, inputs:[{id,to:{node,input}}],
 *  outputs:[{id,from:{node,output}}]}.
 * Group instances: {id,type:"group",groupId,parameters?:{}}
 * The compiler expands instances into ordinary engine nodes.
 * Group instances may expose multiple named outputs.
 */
function requireValid(condition, message) {
  if (!condition) throw new Error(`invalid group: ${message}`);
}
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
export function expandGroups(graph, groups = [], requestedOutputs = null) {
  requireValid(
    graph && Array.isArray(graph.nodes) && Array.isArray(graph.connections),
    "invalid graph",
  );
  requireValid(Array.isArray(groups), "groups must be an array");
  const templates = new Map();
  function checkRoad(n) {
    if (pointPlacementTypes.includes(n.type)) requireValid(validPlacementPoints(n.type,n.parameters?.points), n.type === "river-path" ? "invalid river points" : n.type === "road-path" ? "invalid road points" : "invalid "+n.type+" points");
  }
  graph.nodes.forEach(checkRoad);
  for (const group of groups) {
    requireValid(
      group && typeof group.id === "string" && group.id.length > 0 && !templates.has(group.id),
      "duplicate or missing group id",
    );
    requireValid(
      Array.isArray(group.nodes) &&
        Array.isArray(group.connections) &&
        Array.isArray(group.inputs) &&
        Array.isArray(group.outputs),
      `invalid template ${group.id}`,
    );
    requireValid(
      !group.nodes.some((n) => ["seamless-terrain-output", "seamless-terrain"].includes(n.type)),
      "Seamless Terrain Output is root-only",
    );
    requireValid(group.outputs.length > 0, "group requires at least one output");
    requireValid(
      new Set(group.outputs.map((p) => p.id)).size === group.outputs.length,
      "duplicate group output id",
    );
    requireValid(
      new Set(group.inputs.map((p) => p.id)).size === group.inputs.length,
      "duplicate group input id",
    );
    for (const port of [...group.inputs, ...group.outputs])
      requireValid(typeof port.id === "string" && port.id.length > 0, "invalid group port id");
    requireValid(
      group.parameters === undefined || Array.isArray(group.parameters),
      "invalid group parameters",
    );
    group.nodes.forEach(checkRoad);
    const parameterIds = new Set();
    const linkedTargets = new Set();
    for (const param of group.parameters ?? []) {
      requireValid(
        typeof param.id === "string" && param.id.length > 0 && !parameterIds.has(param.id),
        "duplicate or invalid group parameter",
      );
      parameterIds.add(param.id);
      requireValid(param.links === undefined || Array.isArray(param.links), "invalid parameter links");
      for (const binding of parameterTargets(param)) {
      const target = group.nodes.find((n) => n.id === binding?.node);
      requireValid(target, `unknown parameter target ${binding?.node}`);
      const targetGroup =
        target.type === "group" ? groups.find((g) => g.id === target.groupId) : null;
      const definition =
        target.type === "group"
          ? (targetGroup?.parameters ?? [])
          : getOperation(target.type).parameters;
      const scriptControlTarget = target.type === "script-heightmap" &&
        binding.parameter.startsWith("script-control:") &&
        normalizeScriptControls(target.parameters?.scriptControls)
          .some((control) => `script-control:${control.id}` === binding.parameter);
      requireValid(
        scriptControlTarget || definition.some((p) => p.id === binding.parameter && p.type !== "points"),
        `unknown parameter target ${binding?.node}.${binding?.parameter}`,
      );
      const key = JSON.stringify([binding.node,binding.parameter]);
      requireValid(!linkedTargets.has(key), "duplicate parameter target"); linkedTargets.add(key);
      if (binding.factor !== undefined || binding.offset !== undefined) {
        const spec = definition.find(p => p.id === binding.parameter);
        requireValid(numericParameter(param) && spec && numericParameter(spec), "mapping requires numeric parameters");
        requireValid(Number.isFinite(binding.factor ?? 1) && Number.isFinite(binding.offset ?? 0), "invalid mapping");
        requireValid(Boolean(binding.integer) === (spec.type === "integer"), "invalid integer mapping");
      }
      }
    }
    templates.set(group.id, group);
  }
  function compile(source, stack, prefix = "", overrides = null) {
    const localGraph = {nodes: source.nodes.map(n => ({...n, parameters:{...n.parameters,...(overrides?.get(n.id)??{})}})), connections:source.connections};
    const ids = new Set();
    const instances = new Map();
    const nodes = [],
      connections = [];
    for (const node of source.nodes) {
      requireValid(
        node && typeof node.id === "string" && node.id && !ids.has(node.id),
        "duplicate or missing node id",
      );
      ids.add(node.id);
      if (node.type === "group") {
        const group = templates.get(node.groupId);
        requireValid(group, `unknown template ${node.groupId}`);
        requireValid(
          !stack.includes(group.id),
          `recursive group reference ${[...stack, group.id].join(" -> ")}`,
        );
        const parameters = { ...node.parameters };
        if (overrides?.has(node.id)) Object.assign(parameters, overrides.get(node.id));
        const mapped = new Map();
        for (const exposed of group.parameters ?? []) {
          const value = Object.hasOwn(parameters, exposed.id)
            ? parameters[exposed.id]
            : exposed.default;
          for (const target of parameterTargets(exposed)) {
            if (!mapped.has(target.node)) mapped.set(target.node, {});
            mapped.get(target.node)[target.parameter] = mappedParameterValue(value, target);
          }
        }
        const internal = compile(group, [...stack, group.id], `${prefix}${node.id}/`, mapped);
        nodes.push(...internal.nodes);
        connections.push(...internal.connections);
        instances.set(node.id, { group, internal });
      } else {
        getOperation(node.type);
        const nodeOverrides = overrides?.get(node.id) ?? {};
        const scriptControls = node.type === "script-heightmap" &&
          Object.keys(nodeOverrides).some((key) => key.startsWith("script-control:"))
          ? (node.parameters?.scriptControls ?? []).map((control) => {
              const key = `script-control:${control.id}`;
              return Object.hasOwn(nodeOverrides, key)
                ? {...control, value: nodeOverrides[key]} : control;
            }) : node.parameters?.scriptControls;
        const plainOverrides = Object.fromEntries(Object.entries(nodeOverrides)
          .filter(([key]) => !key.startsWith("script-control:")));
        nodes.push({
          ...node,
          id: `${prefix}${node.id}`,
          ...(node.type === "world" ? {worldContext:{graph:localGraph,groups,...(Array.isArray(node.parameters?.worldInputs)?{worldId:node.id}:{})}} : {}),
          parameters: { ...node.parameters, ...plainOverrides,
            ...(pointPlacementTypes.includes(node.type) ? {points: structuredClone(node.parameters.points)} : {}),
            ...(scriptControls !== undefined ? {scriptControls} : {}) },
        });
      }
    }
    const resolveInput = (nodeId, port) => {
      const instance = instances.get(nodeId);
      if (!instance) {
        requireValid(ids.has(nodeId), `unknown target node ${nodeId}`);
        return { node: `${prefix}${nodeId}`, input: port };
      }
      const binding = instance.group.inputs.find((p) => p.id === port);
      requireValid(binding, `unknown group input ${nodeId}.${port}`);
      return instance.internal.resolveInput(binding.to.node, binding.to.input);
    };
    const resolveOutput = (nodeId, port) => {
      const instance = instances.get(nodeId);
      if (!instance) {
        requireValid(ids.has(nodeId), `unknown source node ${nodeId}`);
        return { node: `${prefix}${nodeId}`, output: port };
      }
      const binding = instance.group.outputs.find((p) => p.id === port);
      requireValid(binding, `unknown group output ${nodeId}.${port}`);
      return instance.internal.resolveOutput(binding.from.node, binding.from.output);
    };
    for (const connection of source.connections) {
      requireValid(connection?.from && connection?.to, "malformed connection");
      connections.push({
        from: resolveOutput(connection.from.node, connection.from.output),
        to: resolveInput(connection.to.node, connection.to.input),
      });
    }
    // External connections override an exposed input's internal default wire.
    // Unconnected exposed inputs retain their original internal wiring.
    for (const raw of source.connections) {
      const instance = instances.get(raw.to.node);
      if (!instance) continue;
      const binding = instance.group.inputs.find((p) => p.id === raw.to.input);
      if (!binding) continue;
      const target = instance.internal.resolveInput(binding.to.node, binding.to.input);
      const matches = connections.filter(
        (c) => c.to.node === target.node && c.to.input === target.input,
      );
      if (matches.length > 1) {
        const external = connections.find(
          (c) =>
            c.to.node === target.node &&
            c.to.input === target.input &&
            c.from.node === resolveOutput(raw.from.node, raw.from.output).node &&
            c.from.output === resolveOutput(raw.from.node, raw.from.output).output,
        );
        for (let i = connections.length - 1; i >= 0; i--) {
          if (
            connections[i] !== external &&
            connections[i].to.node === target.node &&
            connections[i].to.input === target.input
          )
            connections.splice(i, 1);
        }
      }
    }
    // Validate each template's boundary mappings even when no external wire uses them.
    for (const instance of instances.values()) {
      for (const input of instance.group.inputs)
        instance.internal.resolveInput(input.to.node, input.to.input);
      for (const output of instance.group.outputs)
        instance.internal.resolveOutput(output.from.node, output.from.output);
    }
    return { nodes, connections, resolveInput, resolveOutput };
  }
  const compiled = compile(graph, []);
  return { nodes: compiled.nodes, connections: compiled.connections, ...(requestedOutputs ? { resolvedOutputs: requestedOutputs.map(ref => compiled.resolveOutput(ref.node, ref.output)) } : {}) };
}
export function evaluateGroupedGraph(graph, groups = [], options = {}) {
  const expanded = expandGroups(graph, groups);
  return evaluateGraph(expanded, options);
}
