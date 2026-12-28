import { editorState } from "../../app/state.js";
import { runGraph } from "../../evaluation/evaluate.js";
import { nodeAt, nodeDefinition } from "../../graph/model.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { expandGroups } from "../../../engine/groups/groups.js";
import { changeProject } from "../../project/change-project.js";

// Inspect the actual upstream material port, independently of downstream masks/output.
export function renderMaterialChannels(pane, node, p) {
  const section = document.createElement("section");
  section.dataset.materialChannels = node.id;
  section.className = "property";
  pane.append(section);
  refreshMaterialChannels(section, node, p);
}
function refreshMaterialChannels(section, node, p) {
  section.replaceChildren();
  const heading = document.createElement("span"); heading.textContent = "Material channels"; section.append(heading);
  const note = document.createElement("small");
  const graph = visibleGraph();
  const source = graph.connections.find(c => c.to.node === node.id && c.to.input === "material");
  if (!source) { note.textContent = "Connect material data to select channels."; section.append(note); return; }
  let layers;
  try {
    // Expand first so connections originating at group outputs resolve to real ports.
    const expanded = expandGroups(graph, editorState.groups);
    const wire = expanded.connections.find(c => c.to.node === node.id && c.to.input === "material");
    if (!wire) throw new Error("Material connection unavailable");
    const material = runGraph(expanded, {outputNodeId: wire.from.node, outputPort: wire.from.output}).result;
    layers = material?.metadata?.materialLayers;
    if (material?.kind !== "material" || !layers?.length || !material.metadata.materialWeightMaps?.length) throw new Error("No distribution material layers");
  } catch (error) { note.textContent = `Channels unavailable: ${error.message}`; section.append(note); return; }
  const selected = new Set(String(node.parameters.channels ?? p.default).split(",").filter(v => v.trim()).map(Number));
  if ([...selected].some(i => i < 1 || i > layers.length)) { note.textContent = "Some saved channels no longer exist. Select the desired layers again."; section.append(note); }
  layers.forEach((layer, i) => {
    const row = document.createElement("label"); row.className = "material-channel-option";
    const check = document.createElement("input"); check.type = "checkbox"; check.checked = selected.has(i+1);
    const label = document.createElement("span"); label.textContent = `${i+1} – ${layer.name || `Layer ${i+1}`}`;
    check.addEventListener("change", () => {
      if (check.checked) selected.add(i+1); else selected.delete(i+1);
      const changed = changeProject(() => {
        node.parameters.channels = [...selected].filter(n => n >= 1 && n <= layers.length).sort((a,b)=>a-b).join(",");
      });
      if (!changed) refreshMaterialChannels(section, node, p);
    });
    row.append(check,label); section.append(row);
  });
}
let channelRefreshPending = false;
function scheduleMaterialChannels() {
  if (channelRefreshPending) return;
  channelRefreshPending = true;
  queueMicrotask(() => {
    channelRefreshPending = false;
    const section = document.querySelector("#node-properties [data-material-channels]");
    if (!section || section.dataset.materialChannels !== editorState.selected || editorState.activeGroupId) return;
    const node = nodeAt(editorState.selected);
    if (node?.type === "material-mask") refreshMaterialChannels(section,node,nodeDefinition(node).parameters.find(p=>p.id === "channels"));
  });
}
let eventsInitialized = false;
export function initializeMaterialChannelEvents() {
  if (eventsInitialized) return;
  document.addEventListener("hannes:graph-rendered", scheduleMaterialChannels);
  document.addEventListener("hannes:evaluation-started", scheduleMaterialChannels);
  eventsInitialized = true;
}

