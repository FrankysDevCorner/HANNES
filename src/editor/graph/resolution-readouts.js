/** Show measured port dimensions from existing evaluation jobs, never by
 * evaluating an extra branch or guessing from authoring parameters. */
import { indexResolutionProfiles, formatReadout, measuredPort, prefixOf } from "./resolution-readout-model.js";
import { editorState, navigationStack, nodesLayer } from "../app/state.js";
import { visibleGraph } from "../groups/group-navigation.js";

let currentReadouts = null;
const scopePath = () => navigationStack.map(step=>step.instanceId).join('/');
function applyReadout(element, size, context, side) {
  const formatted=formatReadout(size);
  const label=formatted ? `${context} ${side}: ${formatted.detail}` : '';
  element.textContent=formatted?.text ?? '';
  element.title=label;
  element.hidden=!formatted;
  if (formatted) element.setAttribute('aria-label',label);
  else element.removeAttribute('aria-label');
}
export function clearResolutionReadouts() {
  currentReadouts=null;
  for (const element of nodesLayer.querySelectorAll('.port-resolution,.terminal-resolution'))
    applyReadout(element,null,'','');
}
export function updateResolutionReadouts(scope, path, entries) {
  currentReadouts={scope,path,index:indexResolutionProfiles(entries)};
  renderResolutionReadouts();
}
export function renderResolutionReadouts() {
  if (!currentReadouts || currentReadouts.scope!==visibleGraph() || currentReadouts.path!==scopePath()) return;
  const {scope,path,index}=currentReadouts;
  const groups=editorState.groups;
  const nodes=new Map(scope.nodes.map(node=>[node.id,node]));
  for (const element of nodesLayer.querySelectorAll('.graph-node[data-id]')) {
    const node=nodes.get(element.dataset.id);
    if (!node) continue;
    for (const port of element.querySelectorAll('.port-resolution')) {
      const side=port.dataset.resolutionSide;
      const measured=measuredPort(index,node,port.dataset.resolutionPort,side,groups,path);
      applyReadout(port,measured?.size,measured?.context,side);
    }
    const terminal=element.querySelector('.terminal-resolution');
    if (terminal) {
      const row=index.root.get(prefixOf(path)+node.id) ?? index.local.get(node.id);
      applyReadout(terminal,row?.terminal,'Evaluated','output');
    }
  }
}
