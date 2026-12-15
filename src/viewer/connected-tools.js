import { instanceKey, terrainScope } from "../editor/app/terrain-scope.js";
import { enterGroup, navigateToDepth } from "../editor/groups/group-navigation.js";
import { navigationStack } from "../editor/app/state.js";
import { defs, editorState as state } from "../editor/app/state.js";
import { select } from "../editor/graph/selection.js";
import { get3DSculptAvailability } from "../editor/app/sculpt-3d.js";
import { $ } from "../shared/dom.js";
import { hasTerrainInput, terrainTools, toolKinds } from "./tool-context.js";
import { placementUnavailable } from "./terrain-placement.js";

const control = kind => kind === "brush" ? $("terrain-sculpt-enable") :
  kind === "crater" ? $("terrain-crater-enable") : $("pad-edit");

export function bindConnectedTools() {
  const bar = document.querySelector("#preview-panel .view-actions");
  const slots = new Map();
  let anchor, switching = false;
  function branch(scope) {
    const {graph,focus,exits} = scope;
    const toolsFor = key => terrainTools(graph,exits.get(key) ?? key,state.selectedMainOutputId);
    if (anchor && scope.source(anchor.key) === anchor.source) {
      const tools = toolsFor(anchor.key);
      if (tools.some(n=>n.id===focus)) return tools;
    }
    if (!switching) anchor = null;
    return toolsFor(focus);
  }
  function disabled(node,kind,scope) {
    if (scope.locked.has(node.id)) return true;
    if (kind === "brush") return !get3DSculptAvailability(node.id,scope).available;
    if (kind === "crater") return !hasTerrainInput(scope.graph,node);
    return !!placementUnavailable(node,scope,node.id);
  }
  function activate(key) {
    const scope = terrainScope();
    const node = branch(scope).find(n=>n.id===key);
    if (!node || disabled(node,toolKinds.get(node.type),scope)) return;
    const source = scope.source(key), path = scope.paths.get(key) ?? [];
    anchor ??= {key:scope.focus,source:scope.source(scope.focus)};
    switching = true;
    try {
      let depth = 0;
      while (depth<path.length && path[depth].id===navigationStack[depth]?.instanceId) depth++;
      if (depth<navigationStack.length) navigateToDepth(depth);
      for (const step of path.slice(depth)) enterGroup(step.groupId,step.id);
      if (instanceKey(source.id)!==key) return;
      select(source.id);
    } finally { switching = false; }
    const input = control(toolKinds.get(node.type));
    if (instanceKey(state.selected)===key && !input.disabled) {
      input.focus({preventScroll:true});
      input.click();
    }
  }
  function sync() {
    const scope = terrainScope();
    const tools = branch(scope);
    for (const id of ["pad-edit","terrain-crater-enable","terrain-sculpt-enable"]) {
      const button = $(id).closest(".view-tool");
      delete button.dataset.targetNode;
      delete button.dataset.ordinal;
      delete button.dataset.toolLabel;
    }
    const counts = new Map(), ordinal = new Map();
    for (const node of tools) {
      const kind = toolKinds.get(node.type);
      counts.set(kind,(counts.get(kind) ?? 0)+1);
    }
    for (const [id,slot] of slots) {
      if (!tools.some(n=>n.id===id && n.id!==scope.focus && n.type===slot.type)) {
        slot.el.remove();
        slots.delete(id);
      }
    }
    let previous = $("terrain-recover");
    for (const node of tools) {
      const kind = toolKinds.get(node.type);
      const input = control(kind);
      const number = (ordinal.get(kind) ?? 0)+1;
      ordinal.set(kind,number);
      const badge = counts.get(kind)>1 ? String(number) : "";
      const name = defs.get(node.type).label;
      const title = [name + (badge ? " "+badge : ""),node.title?.trim(),...(scope.paths.get(node.id) ?? []).map(n=>n.title || n.id)].filter(Boolean).join(" · ");
      let el, button;
      if (node.id === scope.focus) {
        button = input.closest(".view-tool");
        el = button.parentElement;
        if (input.tagName === "INPUT") {
          input.title = title;
          input.setAttribute("aria-label", title);
        }
        button.dataset.toolLabel = title;
        const action = button === input ? input.getAttribute("aria-label").split(" · ")[0] : "";
        button.title = action ? action+" · "+title : title;
        if (action) button.setAttribute("aria-label",button.title);
      } else {
        if (!slots.has(node.id)) {
          el = document.createElement("span");
          el.className = "connected-tool";
          button = document.createElement("button");
          button.type = "button";
          button.className = "view-tool";
          const source = input.closest(".view-tool");
          button.append(source.querySelector(kind==="pad" || kind==="route" ? "."+kind : "svg").cloneNode(true));
          button.onclick = ()=>activate(node.id);
          el.append(button);
          slots.set(node.id,{type:node.type,el});
        }
        el = slots.get(node.id).el;
        button = el.firstElementChild;
        button.title = title;
        button.setAttribute("aria-label",title);
        button.disabled = disabled(node,kind,scope);
      }
      button.dataset.targetNode = node.id;
      button.dataset.ordinal = badge;
      if (previous.nextElementSibling !== el) previous.after(el);
      previous = el;
    }
  }
  window.addEventListener("hannes:sculpt-availability",sync);
  document.addEventListener("hannes:node-selection-changed",()=>{
    if (!switching) { anchor = null; sync(); }
  });
  sync();
}
