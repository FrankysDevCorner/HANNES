import { expandGroups } from "../../engine/groups/groups.js";
import { parameterTargets } from "../../engine/groups/parameter-links.js";
import { editorState as state, navigationStack, GROUP_OUTPUT_ID } from "./state.js";

export function localTerrainNode(id = state.selected) {
  const local = state.activeGroupId ? state.groups.find(g=>g.id===state.activeGroupId) : state.graph;
  return local?.nodes.find(n=>n.id===id);
}

export function instanceKey(id) {
  return navigationStack.map(step=>step.instanceId+"/").join("") + (id ?? "");
}

// Engine IDs identify occurrences. Writes always target the authored node, never a compiled copy.
// One expansion per synchronous selection update, never retained across edits.
let notifying;
export function withTerrainScope(notify) {
  const prior = notifying;
  notifying = buildScope();
  try { notify(); } finally { notifying = prior; }
}
export function terrainScope() {
  return notifying ?? buildScope();
}

function buildScope() {
  const root = state.graph;
  const paths = new Map(), exits = new Map(), sources = new Map(), locked = new Set();
  const focus = state.activeGroupId && (!state.selected || state.selected===GROUP_OUTPUT_ID)
    ? instanceKey("").slice(0,-1) : state.selected && instanceKey(state.selected);
  let graph = root;
  if (root.nodes.some(n=>n.type==="group")) {
    try {
      graph = expandGroups(root,state.groups);
      const templates = new Map(state.groups.map(g=>[g.id,g]));
      function visit(local,path,prefix) {
        for (const n of local.nodes) {
          const key = prefix+n.id;
          if (sources.has(key)) throw new Error("Ambiguous instance path");
          sources.set(key,n);
          paths.set(key,path);
          if (n.type==="group") {
            const group = templates.get(n.groupId);
            visit(group,[...path,n],key+"/");
            // Resolve actual output bindings, including outputs routed through subgroups.
            exits.set(key,group.outputs.map(({from})=>resolve(key+"/",from)));
          } else if (path.length && ["building-pad","crater-stamp","player-spawn"].includes(n.type)) {
            const fields = n.type==="building-pad" ? ["x","y","width","length","rotation"] : n.type==="player-spawn" ? ["x","y","yaw","placed"] : ["x","y"];
            if (local.parameters?.some(p=>parameterTargets(p).some(t=>t.node===n.id && fields.includes(t.parameter))))
              locked.add(key);
          }
        }
      }
      function resolve(prefix,from) {
        const key = prefix+from.node, n = sources.get(key);
        if (n?.type!=="group") return key;
        const port = templates.get(n.groupId).outputs.find(o=>o.id===from.output);
        return resolve(key+"/",port.from);
      }
      visit(root,[],"");
    } catch {
      graph = {nodes:[],connections:[]};
      exits.clear();
    }
  }
  const byId = new Map(graph.nodes.map(n=>[n.id,n]));
  return {graph,focus,paths,exits,locked,byId,source:id=>sources.get(id) ?? byId.get(id)};
}
