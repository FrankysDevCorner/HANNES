// @ts-check
import { parameterTargets, applyParameterTarget } from "./parameter-links.js";
/** Replace one group instance with its editable internal nodes and wiring. */
export function dissolveGroupInstance(parent, groups, instanceId) {
  const instance = parent.nodes.find((n) => n.id === instanceId && n.type === "group");
  if (!instance) throw new Error("Select a group instance.");
  const group = groups.find((g) => g.id === instance.groupId);
  if (!group) throw new Error(`Unknown group ${instance.groupId}`);
  const occupied = new Set(parent.nodes.map((n) => n.id));
  const ids = new Map();
  for (const node of group.nodes) {
    let candidate = node.id,
      idx = 1;
    while (occupied.has(candidate)) candidate = `${instanceId}-${node.id}-${idx++}`;
    occupied.add(candidate);
    ids.set(node.id, candidate);
  }
  const nodes = group.nodes.map((n) => ({ ...structuredClone(n), id: ids.get(n.id) }));
  for (const param of group.parameters ?? []) {
    for (const binding of parameterTargets(param)) {
      const target = nodes.find(n => n.id === ids.get(binding.node));
      if (target) applyParameterTarget(target, binding, instance.parameters?.[param.id] ?? param.default);
    }
  }
  const remapFrom = (from) => ({ node: ids.get(from.node), output: from.output });
  const remapTo = (to) => ({ node: ids.get(to.node), input: to.input });
  const internal = group.connections.map((c) => ({ from: remapFrom(c.from), to: remapTo(c.to) }));
  const external = [];
  const overridden = new Set();
  for (const c of parent.connections) {
    if (c.to.node === instanceId) {
      const port = group.inputs.find((p) => p.id === c.to.input);
      if (!port) throw new Error(`Unknown group input ${c.to.input}`);
      const target = remapTo(port.to);
      overridden.add(`${target.node}:${target.input}`);
      external.push({ from: structuredClone(c.from), to: target });
    } else if (c.from.node === instanceId) {
      const port = group.outputs.find((p) => p.id === c.from.output);
      if (!port) throw new Error(`Unknown group output ${c.from.output}`);
      external.push({ from: remapFrom(port.from), to: structuredClone(c.to) });
    } else external.push(structuredClone(c));
  }
  const connections = [
    ...external,
    ...internal.filter((c) => !overridden.has(`${c.to.node}:${c.to.input}`)),
  ];
  const interfaceUpdates = {};
  if (parent.inputs) interfaceUpdates.inputs = parent.inputs.map(p => p.to.node === instanceId ? {...p, to: remapTo(group.inputs.find(q => q.id === p.to.input).to)} : p);
  if (parent.outputs) interfaceUpdates.outputs = parent.outputs.map(p => p.from.node === instanceId ? {...p, from: remapFrom(group.outputs.find(q => q.id === p.from.output).from)} : p);
  if (parent.parameters) interfaceUpdates.parameters = parent.parameters.map(p => {
    const targets = parameterTargets(p).flatMap(t => {
      if (t.node !== instanceId) return [t];
      const inner = group.parameters?.find(q => q.id === t.parameter);
      if (!inner) throw new Error(`Unknown group parameter ${t.parameter}`);
      return parameterTargets(inner).map(q => {
        // Intermediate integer rounding cannot be represented by one affine link.
        if (t.integer && (q.factor !== undefined || q.offset !== undefined)) throw new Error('Cannot flatten an intermediate rounded parameter mapping.');
        const result = {...q, node: ids.get(q.node)};
        if (t.factor !== undefined || t.offset !== undefined || q.factor !== undefined || q.offset !== undefined) {
          result.factor = (t.factor ?? 1) * (q.factor ?? 1);
          result.offset = (t.offset ?? 0) * (q.factor ?? 1) + (q.offset ?? 0);
          if (t.integer) result.integer = true;
        }
        return result;
      });
    });
    const result = {...p, to: targets[0]};
    if (targets.length > 1) result.links = targets.slice(1); else delete result.links;
    return result;
  });
  return {
    interfaceUpdates,
    graph: { nodes: [...parent.nodes.filter((n) => n.id !== instanceId), ...nodes], connections },
    ids,
  };
}
