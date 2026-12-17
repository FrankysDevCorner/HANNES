/** Compact diagnostics from the actual evaluated node, never inferred from its mask. */
import { editorState } from "../../app/state.js";
import { localTerrainNode, instanceKey, terrainScope } from "../../app/terrain-scope.js";
import { nodePreviewGraph } from "../../graph/node-preview-graph.js";

let current;
function present() {
  const panel=document.querySelector("#node-properties #settlement-status");
  if(!panel || !current || current.node!==localTerrainNode() ||
     current.id!==instanceKey(current.node.id)) return;
  if(panel.textContent!==current.text) panel.textContent=current.text;
  panel.dataset.state=current.kind??"idle";
}
function hasAncestor(graph,target,id) {
  const seen=new Set(target?[target]:[]);
  for(const node of seen) {
    if(node===id) return true;
    for(const edge of graph.connections) if(edge.to.node===node) seen.add(edge.from.node);
  }
  return false;
}
function rowFor(entry,id) {
  return (entry?.profile ?? entry?.resolutionProfile)?.timings?.findLast(r=>r.id===id && r.settlementStatus)?.settlementStatus;
}
export function renderSettlementStatus(node,pane) {
  const label=document.createElement("p");
  label.id="settlement-status";
  label.className="hint";
  label.setAttribute("role","status");
  label.textContent=current?.node===node && current.id===instanceKey(node.id)
    ? current.text : "Connect terrain and mark a region in 3D View.";
  label.dataset.state=current?.node===node && current.id===instanceKey(node.id) ? current.kind??"idle" : "idle";
  pane.append(label);
}

// Use existing local/main evaluation for connected branches. A detached,
// selected Settlement is evaluated as a diagnostic only; it never becomes the
// main preview or enters project state, and only its compact count is sent back.
export function planSettlementStatus(pad,retained) {
  const node=localTerrainNode();
  if(node?.type!=="settlement") { current=null; return null; }
  const scope=terrainScope(),id=instanceKey(node.id),actual=scope.byId.get(id);
  const p=actual?.parameters ?? node.parameters;
  let text="Calculating building sites…";
  if(node.bypassed || actual?.bypassed) text="Settlement is bypassed.";
  else if(!scope.graph.connections.some(c=>c.to.node===id && c.to.input==="heightmap"))
    text="Connect a heightmap to Settlement.";
  else if((p.points?.length ?? 0)<3) text="Edit region in 3D View and place at least three boundary points.";
  current={node,id,text,pending:text==="Calculating building sites…"};
  const request=current;
  present();
  if(!request.pending) return request;
  if(pad===node || (retained ? !!rowFor(retained,id)
      : hasAncestor(scope.graph,editorState.selectedMainOutputId,id))) return request;
  let syntheticId="__settlement_status__";
  const ids=new Set(scope.graph.nodes.map(n=>n.id));
  while(ids.has(syntheticId) || ids.has(syntheticId+"_magnitude")) syntheticId+="_";
  try {
    request.job={key:"settlement-status",phase:"Settlement status",expanded:true,outputNodeId:syntheticId,
      graph:nodePreviewGraph(scope.graph,id,{syntheticId,groups:editorState.groups})};
  } catch {
    request.pending=false;
    request.text="Building sites unavailable. Check the terrain input.";
    present();
  }
  return request;
}
export function finishSettlementStatus(request,entries) {
  if(!request || request!==current || !request.pending ||
    request.node!==localTerrainNode() || request.id!==instanceKey(request.node.id)) return;
  const measured=["pad","settlement-status","main"].map(key=>rowFor(entries.find(e=>e?.key===key),request.id)).find(Boolean);
  request.pending=false;
  if(!measured) request.text="Building sites unavailable. Check the terrain input.";
  else {
    const {placed,requested}=measured;
    request.kind=placed<requested?"warning":"ready";
    request.text=placed+" / "+requested+" sites placed.";
    if(placed<requested) request.text+=" Try a higher Max slope, smaller sites or spacing, or a larger region.";
  }
  present();
}
