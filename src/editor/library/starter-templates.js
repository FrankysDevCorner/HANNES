import { DEFAULT_TERRAIN_RESOLUTION, readTerrainResolution, templateNodeParameters } from "../project/terrain-resolution.js";
import { makeLibraryEntry, validateLibraryEntry } from "./library.js";
import { expandGroups } from "../../engine/groups/groups.js";
import mountains from "./starter-templates/mountains.json" with { type: "json" };
import desertBadlands from "./starter-templates/desert-badlands.json" with { type: "json" };
import islandsCoasts from "./starter-templates/islands-coasts.json" with { type: "json" };
import riversValleys from "./starter-templates/rivers-valleys.json" with { type: "json" };
import beyondReality from "./starter-templates/beyond-reality.json" with { type: "json" };

import showcases from "./starter-templates/showcases.json" with { type: "json" };

import gameDesign from "./starter-templates/game-design.json" with { type: "json" };
import stylizedTerrain from "./starter-templates/stylized-terrain.json" with { type: "json" };

export const TEMPLATE_LEVELS = Object.freeze(["Beginner", "Intermediate", "Advanced"]);
export const TEMPLATE_CATEGORIES = Object.freeze([
  "Stylized Terrain",
  "Mountains",
  "Desert & Badlands",
  "Islands & Coasts",
  "Rivers & Valleys",
  "Beyond Reality",
  "Cartography",
  "Fields & Masks",
  "Materials & Biomes",
  "Simulation & Analysis",
  "Production & Export",
  "Game Design",
]);

// Keep the original cross-category display order while storing recipe data by category.
const orderedRecipes = [
  ...mountains,
  ...desertBadlands,
  ...islandsCoasts,
  ...riversValleys,
  ...beyondReality,
  ...showcases,
  ...stylizedTerrain,
  ...gameDesign,
].sort((a, b) => a.order - b.order);
if (orderedRecipes.some((entry, index) => entry.order !== index)) {
  throw new Error("Starter template order must be unique and contiguous.");
}
// Feature stylized templates first, preserving the original order within both sets.
const recipes = orderedRecipes.map(({ recipe }) => recipe)
  .sort((a, b) => Number(b.category === "Stylized Terrain") - Number(a.category === "Stylized Terrain"));

const terrainOutputTypes = new Set([
  "output",
  "terrain-output-simple",
  "terrain-output-material",
  "seamless-terrain-output",
]);
const defaultTerrainOutput = {
  type: "terrain-output-simple",
  inputs: { heightmap: "heightmap" },
};

const reducedRelief = new Set([
  "silk-sea", "golden-labyrinth", "fractal-nightmare", "chaos-theory",
  "copper-veins", "seamless-sands", "obsidian-rose", "salt-and-ochre",
  "painted-oasis", "copper-garden", "obsidian-forge", "silver-tides",
  "endless-dunes", "continental-crossroads",
]);
function buildLandscape(spec) {
  if (reducedRelief.has(spec.id)) {
    const last = spec.nodes.length;
    spec = {      
...spec, nodes: [...spec.nodes, ["remap", {
        mode: "manual", inputStart: 0, inputEnd: 1,
        outputStart: 0.4, outputEnd: 0.6, clamp: false,
      }]], links: [...spec.links, [spec.last, spec.output ?? "heightmap", last, "heightmap"]],
      last, output: "heightmap"    
};
  }
  const nodes = spec.nodes.map(([type, parameters, title], i) => ({
    id: `step-${i + 1}`,
    type,
    parameters,
    ...(title ? {title} : {}),
  }));
  const dependencies = [];
  if (spec.nested) {
    const leaf = { id: "copper-garden-cell", name: "Mineral Cells", nodes: [{ id: "v", type: "voronoi", parameters: { seed: 87, cells: 19 } }, { id: "c", type: "contour-lines", parameters: { levels: 7, thickness: .2 } }], connections: [{ from: { node: "v", output: "heightmap" }, to: { node: "c", input: "heightmap" } }], inputs: [], outputs: [{ id: "heightmap", from: { node: "c", output: "heightmap" } }] };
    const outer = { id: "copper-garden-relief", name: "Mineral Relief", nodes: [{ id: "cells", type: "group", groupId: leaf.id, parameters: {} }, { id: "warp", type: "spatial-warp", parameters: { amount: .035, frequency: 4 } }, { id: "soft", type: "gaussian-blur", parameters: { radius: 1 } }], connections: [{ from: { node: "cells", output: "heightmap" }, to: { node: "warp", input: "heightmap" } }, { from: { node: "warp", output: "heightmap" }, to: { node: "soft", input: "heightmap" } }], inputs: [], outputs: [{ id: "heightmap", from: { node: "soft", output: "heightmap" } }] };
    nodes[0].groupId = outer.id;
    dependencies.push(leaf, outer);
  }
  const connections = spec.links.map(([a, output, b, input]) => ({
    from: { node: nodes[a].id, output },
    to: { node: nodes[b].id, input },
  }));
  const group = {
    id: `hannes-starter-${spec.id}`,
    name: spec.name,
    nodes,
    connections,
    inputs: [],
    outputs: [
      {
        id: "heightmap",
        label: "Heightmap",
        from: { node: nodes[spec.last].id, output: spec.output ?? "heightmap" },
      },
      ...(spec.extraOutputs ?? []).map(([i, output, id]) => ({ id, label: id, from: { node: nodes[i].id, output } })),
    ],
  };
  const entry = makeLibraryEntry(group.id, [...dependencies, group], {
    name: spec.name,
    description: spec.description,
  });
  entry.defaultInsertionMode = "nodes";
  delete entry.libraryId;
  delete entry.revision;
  delete entry.createdAt;
  delete entry.updatedAt;
  validateLibraryEntry(entry);
  expandGroups(
    {
      nodes: [{ id: "instance", type: "group", groupId: group.id, parameters: {} }],
      connections: [],
    },
    [...dependencies, group],
  );
  const hasEmbeddedTerrainOutput = nodes.some((node) => terrainOutputTypes.has(node.type));
  if (!hasEmbeddedTerrainOutput) {
    entry.templateTerminal = {...(spec.terminal ?? defaultTerrainOutput), ...(spec.terminalPosition ? {layout:{x:spec.terminalPosition[0],y:spec.terminalPosition[1]}} : {})};
  }
  entry.learningLevel = spec.level;
  entry.category = spec.category;
  entry.showcase = showcases.some(({ recipe }) => recipe.id === spec.id);
  if (spec.focusType) entry.focusType = spec.focusType;
  if (spec.positions) {
    entry.groups.find(g=>g.id===group.id).editorLayout = Object.fromEntries(nodes.map((n,i)=>[n.id,{x:spec.positions[i][0],y:spec.positions[i][1]}]));
  } else if (entry.showcase) {
    // Arrange the editable workflow left to right, with parallel branches in rows.
    const depths = new Map(), rows = new Map();
    const depth = id => {
      if (!depths.has(id)) depths.set(id, Math.max(0, ...connections.filter(c => c.to.node === id).map(c => depth(c.from.node) + 1)));
      return depths.get(id);
    };
    const layout = Object.fromEntries(nodes.map(n => {
      const col = depth(n.id), row = rows.get(col) ?? 0;
      rows.set(col, row + 1);
      return [n.id, { x: col * 320, y: row * 260 }];
    }));
    entry.groups.find(g => g.id === group.id).editorLayout = layout;
  }
  return materializeTemplateResolution(entry, DEFAULT_TERRAIN_RESOLUTION);
}

export function materializeTemplateResolution(entry, resolution = readTerrainResolution()) {
  const copy = structuredClone(entry);
  for (const group of copy.groups) for (const node of group.nodes) {
    node.parameters = templateNodeParameters(node.type, node.parameters, resolution);
  }
  return copy;
}
export const starterTemplates = Object.freeze(recipes.map(buildLandscape));

/** All operation types in a template, including nested groups and generated terminals. */
export function templateNodeTypes(entry) {
  const types = new Set((entry.groups ?? []).flatMap(group => group.nodes.map(node => node.type)));
  types.delete("group");
  if (entry.templateTerminal?.type) types.add(entry.templateTerminal.type);
  if (entry.templateTerminal?.seamlessModifier) types.add("seamless-terrain");
  return [...types];
}
export function templatesForNode(type) {
  return starterTemplates.filter(entry => templateNodeTypes(entry).includes(type))
    .sort((a, b) => Number(b.showcase) - Number(a.showcase));
}
