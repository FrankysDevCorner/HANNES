// @ts-check
// Preserve the legacy primary target; additional targets are optional.
export const parameterTargets = p => [p.to, ...(p.links ?? [])];
export const numericParameter = p => ['number','integer'].includes(p.type);
export function mappedParameterValue(value, target) {
  if (target.factor === undefined && target.offset === undefined) return value;
  const result = value * (target.factor ?? 1) + (target.offset ?? 0);
  if (!Number.isFinite(result)) throw new Error('Non-finite linked parameter value.');
  return target.integer ? Math.round(result) : result;
}
export function removeParameterTargets(group, predicate) {
  group.parameters = (group.parameters ?? []).filter(p => {
    const targets = parameterTargets(p).filter(t => !predicate(t));
    if (!targets.length) return false;
    p.to = targets[0];
    if (targets.length > 1) p.links = targets.slice(1); else delete p.links;
    return true;
  });
}
export function applyParameterTarget(node, target, value) {
  const mapped = mappedParameterValue(value, target);
  node.parameters ??= {};
  if (target.parameter.startsWith('script-control:')) {
    const id = target.parameter.slice(15);
    node.parameters.scriptControls = (node.parameters.scriptControls ?? []).map(c => c.id === id ? {...c, value:mapped} : c);
  } else node.parameters[target.parameter] = structuredClone(mapped);
}
