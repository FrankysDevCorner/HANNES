import { definitionSignature } from "./definition-signature.js";
import { newLibraryIdentity, validLibraryIdentity } from "./identity.js";
import { normalizeAppearance, setNodeAppearance } from "../graph/node-appearance.js";
import { parameterTargets, applyParameterTarget } from "../../engine/groups/parameter-links.js";
import { validFrames } from "../graph/frames.js";
import { expandGroups } from "../../engine/groups/groups.js";
import { isHannesExportManifest } from "../export/shared/export-manifest.js";

export const LIBRARY_FORMAT = "hannes-node-library";
export const LIBRARY_VERSION = 1;
export const CUSTOM_NODE_CATEGORIES = Object.freeze([
  "Custom Nodes", "Generators", "Modifiers", "Game Design", "Scripting", "Math & Values",
  "Filters", "Masks", "Materials", "Biomes", "Compositing", "Output", "Other",
]);
export const customNodeCategory = (entry) => entry?.category ?? "Custom Nodes";
export const customNodeVisible = (entry) => entry?.visible !== false;
const clone = (value) => structuredClone(value);
function ensure(condition, message) {
  if (!condition) throw new Error(`Library: ${message}`);
}
function dependencies(groupId, groups, seen = new Set(), visiting = new Set(), ordered = []) {
  ensure(!visiting.has(groupId), "recursive group dependency");
  if (seen.has(groupId)) return ordered;
  const group = groups.find((g) => g.id === groupId);
  ensure(group, `missing group ${groupId}`);
  visiting.add(groupId);
  for (const node of group.nodes)
    if (node.type === "group") dependencies(node.groupId, groups, seen, visiting, ordered);
  visiting.delete(groupId);
  seen.add(groupId);
  ordered.push(clone(group));
  return ordered;
}
export function makeLibraryEntry(
  groupId,
  groups,
  { name, description = "", instanceParameters, layout, appearance } = {},
) {
  const defs = dependencies(groupId, groups);
  const root = defs.find((g) => g.id === groupId);
  if (layout && Object.keys(layout).length) root.editorLayout = clone(layout);
  for (const p of root.parameters ?? []) {
    if (!instanceParameters || !Object.hasOwn(instanceParameters, p.id)) continue;
    p.default = clone(instanceParameters[p.id]);
    for (const binding of parameterTargets(p)) {
      const target = root.nodes.find(n => n.id === binding.node);
      if (target) applyParameterTarget(target, binding, p.default);
    }
  }
  const label = String(name ?? groupId).trim();
  ensure(label.length > 0 && label.length <= 80, "name must contain 1–80 characters");
  ensure(typeof description === "string" && description.length <= 500, "description too long");
  return {
    format: LIBRARY_FORMAT,
    version: LIBRARY_VERSION,
    ...newLibraryIdentity(),
    name: label,
    description,
    category: "Custom Nodes",
    visible: true,
    rootGroupId: groupId,
    groups: defs,
    ...(Object.keys(normalizeAppearance(appearance)).length ? { appearance: normalizeAppearance(appearance) } : {}),
  };
}
export function validateLibraryEntry(entry) {
  ensure(
    entry &&
      typeof entry === "object" &&
      [LIBRARY_FORMAT, "terraforge-node-library"].includes(entry.format) &&
      entry.version === LIBRARY_VERSION,
    "unsupported entry format",
  );
  ensure(entry.libraryId === undefined || validLibraryIdentity(entry), "invalid internal identity");
  ensure(
    typeof entry.name === "string" && entry.name.trim().length > 0 && entry.name.length <= 80,
    "invalid name",
  );
  ensure(
    typeof entry.description === "string" && entry.description.length <= 500,
    "invalid description",
  );
  ensure(
    entry.category === undefined || (typeof entry.category === "string" && entry.category.length > 0 && entry.category.length <= 80),
    "invalid custom node category",
  );
  ensure(entry.visible === undefined || typeof entry.visible === "boolean", "invalid visibility");
  ensure(
    Array.isArray(entry.groups) && entry.groups.length > 0 && entry.groups.length <= 100,
    "invalid group definitions",
  );
  ensure(
    entry.groups.every((g) => g && typeof g.id === "string" && g.id.length > 0),
    "invalid group id",
  );
  ensure(
    new Set(entry.groups.map((g) => g.id)).size === entry.groups.length,
    "duplicate group ids",
  );
  ensure(
    entry.groups.every((g) => validFrames(g.frames)),
    "invalid annotations",
  );
  ensure(
    entry.groups.every(
      (g) =>
        g.editorLayout === undefined ||
        (g.editorLayout &&
          typeof g.editorLayout === "object" &&
          !Array.isArray(g.editorLayout) &&
          Object.values(g.editorLayout).every(
            (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y),
          )),
    ),
    "invalid editor layout",
  );
  const roots = entry.groups.filter((g) => g.id === entry.rootGroupId);
  ensure(roots.length === 1, "missing root group");
  const required = dependencies(entry.rootGroupId, entry.groups);
  ensure(required.length === entry.groups.length, "unreachable group definitions");
  const dummy = {
    nodes: [
      { id: "__library_instance__", type: "group", groupId: entry.rootGroupId, parameters: {} },
    ],
    connections: [],
  };
  expandGroups(dummy, entry.groups);
  return entry;
}
export function parseLibraryEntry(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("Library: invalid JSON");
  }
  if(value?.manifest){
    if(!isHannesExportManifest(value.manifest)||value.manifest.category!=="node-library"||value.manifest.assetType!=="node-group")
      throw new Error("Library: JSON manifest does not describe a node-library group.");
    value=value.payload;
  }
  return { ...clone(validateLibraryEntry(value)), format: LIBRARY_FORMAT };
}
export function installLibraryEntry(entry, existingGroups) {
  validateLibraryEntry(entry);
  const reserved = new Set(existingGroups.map((g) => g.id));
  const rename = new Map();
  for (const group of entry.groups) {
    const base = group.id;
    let candidate = base,
      number = 2;
    while (reserved.has(candidate)) candidate = `${base}-import-${number++}`;
    rename.set(base, candidate);
    reserved.add(candidate);
  }
  const installed = clone(entry.groups).map((group) => {
    group.id = rename.get(group.id);
    for (const node of group.nodes)
      if (node.type === "group") node.groupId = rename.get(node.groupId);
    return group;
  });
  return { groups: installed, rootGroupId: rename.get(entry.rootGroupId) };
}
export function addLibraryInstance(graph, groups, entry, id, position) {
  const installed = installLibraryEntry(entry, groups);
  const node = { id, type: "group", groupId: installed.rootGroupId, parameters: {} };
  installed.groups.find(g => g.id === installed.rootGroupId).name = entry.name;
  if (validLibraryIdentity(entry)) node.libraryOrigin = { libraryId: entry.libraryId, revision: entry.revision, definitionSignature: definitionSignature(installed.rootGroupId, installed.groups) };
  setNodeAppearance(node, entry.appearance);
  return {
    graph: { nodes: [...graph.nodes, node], connections: [...graph.connections] },
    groups: [...groups, ...installed.groups],
    node,
    position,
  };
}

/** Duplicate a saved snapshot without sharing identity or mutable definitions. */
export function duplicateLibraryEntry(entry, existingEntries = []) {
  validateLibraryEntry(entry);
  const copy = clone(entry);
  const names = new Set(existingEntries.map(e => e.name));
  let i = 1;
  do {
    const suffix = i === 1 ? " Copy" : ` Copy ${i}`;
    copy.name = entry.name.slice(0, 80 - suffix.length) + suffix;
    i++;
  } while (names.has(copy.name));
  Object.assign(copy, newLibraryIdentity());
  return validateLibraryEntry(copy);
}
