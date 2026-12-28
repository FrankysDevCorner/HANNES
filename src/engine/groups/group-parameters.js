// @ts-check
import { parameterTargets, removeParameterTargets, numericParameter } from "./parameter-links.js";
import { normalizeScriptControls } from "../script/script-controls.js";
import { definitionForNode } from "./group-authoring.js";
export function exposeParameter(group, groups, nodeId, parameterId) {
  const node = group.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error("Unknown internal node.");
  const definition = definitionForNode(node, groups);
  const scriptId = node.type === "script-heightmap" && parameterId.startsWith("script-control:")
    ? parameterId.slice("script-control:".length) : null;
  const control = scriptId == null ? null : normalizeScriptControls(node.parameters?.scriptControls).find((c) => c.id === scriptId);
  const parameter = control ? { id: parameterId, label: control.id, type: control.type, default: control.value }
    : definition.parameters.find((p) => p.id === parameterId);
  if (!parameter || parameter.type === "points") throw new Error("Unknown internal parameter.");
  group.parameters ??= [];
  const old = group.parameters.find((p) => parameterTargets(p).some(t => t.node === nodeId && t.parameter === parameterId));
  if (old) return old;
  let i = 1;
  while (group.parameters.some((p) => p.id === `parameter-${i}`)) i++;
  const entry = {
    ...parameter,
    id: `parameter-${i}`,
    label: `${node.title?.trim() || definition.label}.${parameter.label}`,
    autoLabel: true,
    default: control ? control.value : (node.parameters?.[parameterId] ?? parameter.default),
    to: { node: nodeId, parameter: parameterId },
  };
  group.parameters.push(entry);
  return entry;
}
export function unexposeParameter(group, nodeId, parameterId) {
  const index = (group.parameters ?? []).findIndex(
    (p) => parameterTargets(p).some(t => t.node === nodeId && t.parameter === parameterId),
  );
  if (index < 0) throw new Error("Parameter not exposed.");
  removeParameterTargets(group, t => t.node === nodeId && t.parameter === parameterId);
}
export function renameExposedParameter(group, id, label) {
  const entry = (group.parameters ?? []).find((p) => p.id === id);
  if (!entry) throw new Error("Unknown exposed parameter.");
  const name = String(label).trim();
  if (!name || name.length > 60) throw new Error("Parameter name must be 1–60 characters.");
  entry.label = name;
  entry.autoLabel = false;
}

export function refreshExposedLabels(groups) {
  for (let pass = 0; pass < groups.length; pass++)
    for (const group of groups)
      for (const entry of group.parameters ?? []) {
        const node = group.nodes.find((n) => n.id === entry.to.node);
        if (!node) continue;
        if (
          !entry.autoLabel &&
          entry.label !==
            `${node.id} · ${definitionForNode(node, groups).parameters.find((p) => p.id === entry.to.parameter)?.label}`
        )
          continue;
        const def = definitionForNode(node, groups),
          scriptId = node.type === "script-heightmap" && entry.to.parameter.startsWith("script-control:")
            ? entry.to.parameter.slice("script-control:".length) : null,
          control = scriptId == null ? null : normalizeScriptControls(node.parameters?.scriptControls).find((c) => c.id === scriptId),
          param = control ? {label: control.id} : def.parameters.find((p) => p.id === entry.to.parameter);
        if (!param) continue;
        entry.label = `${node.title?.trim() || def.label}.${param.label}`;
        entry.autoLabel = true;
      }
}

export function linkGroupParameter(group, groups, id, nodeId, parameterId, factor = 1, offset = 0) {
  const source = group.parameters.find(p => p.id === id);
  const node = group.nodes.find(n => n.id === nodeId);
  const spec = node && definitionForNode(node, groups).parameters.find(p => p.id === parameterId);
  if (!source || !spec || !numericParameter(source) || !numericParameter(spec)) throw new Error('Select numeric parameters.');
  if (!Number.isFinite(factor) || !Number.isFinite(offset)) throw new Error('Factor and offset must be finite.');
  if (group.parameters.some(p => parameterTargets(p).some(t => t.node === nodeId && t.parameter === parameterId))) throw new Error('Parameter already exposed or linked.');
  (source.links ??= []).push({node:nodeId, parameter:parameterId, factor, offset, integer:spec.type === 'integer'});
  source.autoLabel = false;
}

/** Reorder the public interface without changing parameter identity or bindings. */
export function moveExposedParameter(group, id, direction) {
  const list = group.parameters ?? [];
  const index = list.findIndex(p => p.id === id);
  if (index < 0 || ![-1, 1].includes(direction)) throw new Error('Invalid parameter move.');
  const next = index + direction;
  if (next < 0 || next >= list.length) return false;
  [list[index], list[next]] = [list[next], list[index]];
  return true;
}

/** Presentation only: do not change the underlying numeric domain. */
export function configureExposedParameterControl(group, id, { slider, step }) {
  const p = (group.parameters ?? []).find(p => p.id === id);
  if (!p || !numericParameter(p)) throw new Error('Select a numeric parameter.');
  if (typeof slider !== 'boolean') throw new Error('Invalid slider setting.');
  if (step !== null && (!Number.isFinite(step) || step <= 0 || (p.type === 'integer' && !Number.isInteger(step)))) throw new Error('Invalid positive step.');
  p.slider = slider;
  if (step === null) { delete p.step; delete p.sliderStep; }
  else { p.step = step; p.sliderStep = step; }
}

/** Configure the public numeric control without changing its identity or bindings. */
export function configureExposedParameterRange(group, id, { min, max, defaultValue }) {
  const p = (group.parameters ?? []).find(p => p.id === id);
  if (!p || !numericParameter(p)) throw new Error('Select a numeric parameter.');
  const valid = v => Number.isFinite(v) && (p.type !== 'integer' || Number.isInteger(v));
  if (![min, max].every(v => v === null || valid(v)) || !valid(defaultValue)) throw new Error('Enter valid numeric bounds and default.');
  if (min !== null && max !== null && min >= max) throw new Error('Minimum must be below maximum.');
  if ((min !== null && defaultValue < min) || (max !== null && defaultValue > max)) throw new Error('Default must be within the range.');
  if (min === null) delete p.min; else p.min = min;
  if (max === null) delete p.max; else p.max = max;
  p.default = defaultValue;
}
