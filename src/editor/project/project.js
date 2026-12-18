import { validPlacementPoints, pointPlacementTypes } from "../../engine/nodes/game-design/placement.js";
import { biomeImageKeys, biomeBackgroundKey, readBackgroundSurface, biomeSurfaceMaps } from "../../engine/materials/biome-surface.js";
import { biomeConfig } from "../../engine/nodes/masks/biome-designer/implementation.js";
import { normalizeSettings } from "./project-settings.js";
import { seamlessSettings } from "../../engine/nodes/shared/algorithms/seamless/seamless-terrain.js";
import { validFrames } from "../graph/frames.js";
import { definitionForNode } from "../../engine/groups/group-authoring.js";
import { expandGroups } from "../../engine/groups/groups.js";
import { packProjectAssets, validateProjectAssets, unpackProjectAssets } from "./project-assets.js";

export const PROJECT_FORMAT = "hannes-project";
export const PROJECT_VERSION = 3;

function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function check(condition, message) {
  if (!condition) throw new Error(`Invalid project: ${message}`);
}
export function serializeProject(
  graph,
  positions,
  previews = new Set(),
  viewport = { x: 0, y: 0, zoom: 1 },
  groups = [],
  groupLayouts = {},
  seamless,
  settings,
) {
  const layout = Object.fromEntries(
    [...positions].map(([id, pos]) => [id, { x: pos.x, y: pos.y, ...(Number.isSafeInteger(pos.z) && pos.z >= 0 ? { z: pos.z } : {}) }]),
  );
  const document = packProjectAssets(
    structuredClone({
      format: PROJECT_FORMAT,
      version: PROJECT_VERSION,
      graph,
      layout,
      previews: [...previews],
      viewport,
      groups,
      groupLayouts,
      ...(settings === undefined ? {} : { settings: normalizeSettings(settings) }),
      ...(seamless === undefined ? {} : { seamless: seamlessSettings(seamless) }),
    }),
  );
  validateProject(document);
  return JSON.stringify(document);
}
export function validateProject(document) {
  check(object(document), "expected an object");
  const guidance = "For older projects, use the version that saved the file. Earlier releases: https://github.com/FrankysDevCorner/HANNES/releases";
  check(document.format === PROJECT_FORMAT, `expected a HANNES project in format ${PROJECT_VERSION}. ${guidance}`);
  check(document.version === PROJECT_VERSION, `unsupported project version. This build opens only format ${PROJECT_VERSION}. ${guidance}`);
  validateProjectAssets(document);
  if (document.settings !== undefined) normalizeSettings(document.settings);
  if (document.seamless !== undefined) seamlessSettings(document.seamless);
  check(object(document.graph), "missing graph");
  const { nodes, connections } = document.graph;
  check(Array.isArray(nodes) && nodes.length <= 1000, "invalid nodes");
  check(Array.isArray(connections) && connections.length <= 10000, "invalid connections");
  check(object(document.layout), "missing node layout");
  const groups = document.groups ?? [];
  check(Array.isArray(groups) && groups.length <= 200, "invalid group definitions");
  check(
    [document.graph, ...groups].every((g) => validFrames(g.frames)),
    "invalid frames",
  );
  try {
    expandGroups(document.graph, groups);
  } catch (error) {
    if (/unknown operation type/.test(error.message))
      throw new Error(`Invalid project: unknown node type`);
    throw new Error(`Invalid project: ${error.message}`);
  }
  if (document.groupLayouts !== undefined) {
    check(object(document.groupLayouts), "invalid group layouts");
    for (const [id, layout] of Object.entries(document.groupLayouts)) {
      const group = groups.find((g) => g.id === id);
      check(group && object(layout), "unknown group layout");
      for (const [nodeId, pos] of Object.entries(layout)) {
        check(
          (group.nodes.some((n) => n.id === nodeId) ||
            nodeId === "__group_input__" ||
            nodeId === "__group_output__") &&
            object(pos) &&
            Number.isFinite(pos.x) &&
            Number.isFinite(pos.y) &&
            pos.x >= -100000 &&
            pos.y >= -100000 &&
            pos.x <= 100000 &&
            pos.y <= 100000,
          `invalid internal node position (group ${id}, node ${nodeId}, x=${pos?.x}, y=${pos?.y})`,
        );
      }
    }
  }
  const definitions = new Map(),
    ids = new Set();
  for (const node of nodes) {
    check(object(node) && typeof node.id === "string" && node.id.length > 0, "invalid node id");
    check(!ids.has(node.id), `duplicate node id ${node.id}`);
    ids.add(node.id);
    let def;
    try {
      def = definitionForNode(node, groups);
    } catch {
      throw new Error(`Invalid project: unknown node type ${String(node.type)}`);
    }
    definitions.set(node.id, def);
    check(object(node.parameters), `invalid parameters for ${node.id}`);
    for (const p of def.parameters) {
      const value = node.parameters[p.id];
      if (
        value === undefined &&
        (node.type === "group" ||
          (["resolutionMode","maskResolution","outputResolution"].includes(p.id) && p.default === "Input") ||
          (node.type === "slope-mask" && ["units","minAngle","maxAngle","softnessDeg","sizeX","sizeY","heightSpan"].includes(p.id)) ||
          (node.type === "seamless-terrain-output" && p.id === "interpolation") ||
          (node.type.startsWith("reroute-") && p.id === "enabled"))
      )
        continue; // older group instances inherit exposed defaults
      check(value !== undefined, `missing parameter ${node.id}.${p.id}`);
      if (pointPlacementTypes.includes(node.type) && p.id === "points") check(validPlacementPoints(node.type,value), node.type === "river-path" ? "invalid river points" : node.type === "road-path" ? "invalid road points" : "invalid "+node.type+" points");
      else if (node.type === "biome-designer" && p.id === "biomes") {
        check(value === "" || Array.isArray(value), `invalid ${node.id}.${p.id}`);
        try {
          const resolveMaps = (surface, keys) => {
            const result = { ...surface };
            for (const key of keys) if (surface?.[key]?.assetRef) result[key] = document.assets[surface[key].assetRef];
            return result;
          };
          const parameters = resolveMaps(node.parameters, biomeImageKeys.map(biomeBackgroundKey));
          parameters.biomes = Array.isArray(value) ? value.map(b => resolveMaps(b, biomeImageKeys)) : value;
          biomeConfig(parameters);
          biomeSurfaceMaps(readBackgroundSurface(parameters), 'base surface');
        }
        catch (error) { throw new Error(`Invalid project: invalid ${node.id}.${p.id}: ${error.message}`); }
      } else if (p.type === "color") check(typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value), `invalid ${node.id}.${p.id}`);
      else if (p.type === "image") check(typeof value === "string" && value.length <= 6000000 && (value === "" || /^\d+:\d+:[A-Za-z0-9+/=]+$/.test(value)), `invalid ${node.id}.${p.id}`);
      else if (p.type === "text") check(typeof value === "string", `invalid ${node.id}.${p.id}`);
      else if (p.type === "boolean") check(typeof value === "boolean", `invalid ${node.id}.${p.id}`);
      else if (p.type === "enum") check(p.options.includes(value), `invalid ${node.id}.${p.id}`);
      else {
        check(typeof value === "number" && Number.isFinite(value), `invalid ${node.id}.${p.id}`);
        if (p.type === "integer")
          check(Number.isInteger(value), `invalid integer ${node.id}.${p.id}`);
        if (p.min !== undefined) check(value >= p.min, `below minimum ${node.id}.${p.id}`);
        if (p.max !== undefined) check(value <= p.max, `above maximum ${node.id}.${p.id}`);
      }
    }
    const pos = document.layout[node.id];
    check(
      object(pos) &&
        Number.isFinite(pos.x) &&
        Number.isFinite(pos.y) &&
        pos.x >= -100000 &&
        pos.y >= -100000 &&
        pos.x <= 100000 &&
        pos.y <= 100000,
      `invalid position for ${node.id}`,
    );
  }
  if (document.previews !== undefined) {
    check(Array.isArray(document.previews), "invalid preview preferences");
    check(
      new Set(document.previews).size === document.previews.length,
      "duplicate preview preferences",
    );
    for (const id of document.previews) check(ids.has(id), "preview references unknown node");
  }
  if (document.viewport !== undefined) {
    check(
      object(document.viewport) &&
        Number.isFinite(document.viewport.x) &&
        Number.isFinite(document.viewport.y) &&
        Number.isFinite(document.viewport.zoom) &&
        document.viewport.zoom >= 0.3 &&
        document.viewport.zoom <= 2.5 &&
        Math.abs(document.viewport.x) <= 1000000 &&
        Math.abs(document.viewport.y) <= 1000000,
      "invalid viewport",
    );
  }
  const connected = new Set();
  const adjacency = new Map([...ids].map((id) => [id, []]));
  for (const c of connections) {
    check(object(c) && object(c.from) && object(c.to), "invalid connection");
    check(ids.has(c.from.node) && ids.has(c.to.node), "connection references missing node");
    const from = definitions.get(c.from.node).outputs.find((p) => p.id === c.from.output);
    const to = definitions.get(c.to.node).inputs.find((p) => p.id === c.to.input);
    check(from && to && from.type === to.type, "invalid or incompatible connection ports");
    const key = JSON.stringify([c.to.node, c.to.input]);
    check(!connected.has(key), "multiple connections to an input");
    connected.add(key);
    adjacency.get(c.from.node).push(c.to.node);
  }
  const visiting = new Set(),
    visited = new Set();
  function visit(id) {
    check(!visiting.has(id), "cyclic connections");
    if (visited.has(id)) return;
    visiting.add(id);
    for (const next of adjacency.get(id)) visit(next);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of ids) visit(id);
  return document;
}
export function parseProject(text) {
  let document;
  try {
    document = JSON.parse(text);
  } catch {
    throw new Error("Invalid project: malformed JSON");
  }
  return loadProjectDocument(document);
}

// Takes ownership of a parsed standalone project and resolves its local assets.
export function loadProjectDocument(document) {
  validateProject(document);
  unpackProjectAssets(document);
  // Experimental global setting migrates to one independent terminal per connected Preview.
  if (document.seamless?.enabled) {
    const { gridSize, blendWidth, wrapOuterEdges } = seamlessSettings(document.seamless);
    for (const node of [...document.graph.nodes].filter((n) => n.type === "output")) {
      const input = document.graph.connections.find(
        (c) => c.to.node === node.id && c.to.input === "heightmap",
      );
      if (!input) continue;
      let id = `${node.id}-seamless`;
      while (document.graph.nodes.some((n) => n.id === id)) id += "-1";
      document.graph.nodes.push({
        id,
        type: "seamless-terrain-output",
        parameters: { gridSize, blendWidth: Math.min(25, blendWidth), wrapOuterEdges },
      });
      document.graph.connections.push({
        from: { ...input.from },
        to: { node: id, input: "heightmap" },
      });
      const pos = document.layout[node.id];
      document.layout[id] = { x: pos.x, y: Math.min(100000, pos.y + 220) };
    }
  }
  return {
    settings: document.settings === undefined ? null : normalizeSettings(document.settings),
    graph: structuredClone(document.graph),
    seamless: seamlessSettings(document.seamless),
    positions: new Map(
      document.graph.nodes.map((node) => [node.id, { ...document.layout[node.id] }]),
    ),
    previews: new Set(document.previews ?? []),
    viewport: document.viewport ? { ...document.viewport } : { x: 0, y: 0, zoom: 1 },
    groups: structuredClone(document.groups ?? []),
    groupLayouts: structuredClone(document.groupLayouts ?? {}),
  };
}

// Promote legacy visible Preview terminals in the root workspace without changing IDs or wiring.
// The old operation stays available for internal evaluation and old group definitions.
export function migrateTerrainOutputs(graph, positions) {
  const nodes = [],
    connections = structuredClone(graph.connections),
    used = new Set(graph.nodes.map((n) => n.id));
  for (const node of graph.nodes) {
    if (node.type !== "seamless-terrain-output") {
      nodes.push(node);
      continue;
    }
    nodes.push({ ...node, type: "output", parameters: {} });
    if ((node.parameters?.gridSize ?? 1) === 1 && !node.parameters?.wrapOuterEdges) continue;
    const input = connections.find((c) => c.to.node === node.id && c.to.input === "heightmap");
    if (!input) continue;
    let id = node.id + "-terrain";
    while (used.has(id)) id += "-1";
    used.add(id);
    nodes.push({
      id,
      type: "seamless-terrain",
      parameters: {
        gridSize: 1,
        blendWidth: 10,
        wrapOuterEdges: false,
        interpolation: "Adaptive (legacy)",
        ...node.parameters,
      },
    });
    input.to.node = id;
    connections.push({
      from: { node: id, output: "heightmap" },
      to: { node: node.id, input: "heightmap" },
    });
    const pos = positions?.get(node.id);
    if (pos) positions.set(id, { x: pos.x - 260, y: pos.y });
  }
  return { ...graph, nodes, connections };
}
