import {editorState} from "../../app/state.js";
import {get3DSculptAvailability} from "../../app/sculpt-3d.js";
import {commitGroupEdit} from "../../groups/boundary.js";
import {evaluate} from "../../evaluation/evaluate.js";

export function refreshVegetationControls(node,available) {
  const panel=document.getElementById("vegetation-controls");
  if(!panel||panel.dataset.nodeId!==node?.id)return;
  const active=editorState.brushEdit===node;
  const ready=active&&editorState.fieldSample?.node===node;
  const mode=document.getElementById("terrain-sculpt-mode")?.value;
  panel.querySelector("#vegetation-reset").disabled=!(node.parameters.strokes?.length);
  panel.querySelector("#vegetation-guide").textContent=!available?"Connect a planar heightmap to edit vegetation."
    : !active?"Use the brush tool in 3D View to paint or erase coverage. A connected mask sets the starting area."
    : !ready?"Preparing terrain and coverage…"
    : "Drag on the terrain to "+(mode==="erase"?"remove vegetation.":"add vegetation.")+" Green shows the planting weight.";
}

export function renderVegetationControls(node,pane) {
  const panel=document.createElement("div");
  panel.id="vegetation-controls";
  panel.dataset.nodeId=node.id;
  panel.className="property-editor-actions";
  function button(id,text,action){
    const b=document.createElement("button");b.type="button";b.id="vegetation-"+id;b.textContent=text;b.onclick=action;panel.append(b);
  }
  button("reset","Reset brush edits",()=>{
    if(commitGroupEdit(()=>{node.parameters.strokes=[];})===false)return;
    refreshVegetationControls(node,get3DSculptAvailability().available);
    evaluate();
  });
  const guide=document.createElement("small");
  guide.id="vegetation-guide";
  panel.append(guide);
  pane.append(panel);
  refreshVegetationControls(node,get3DSculptAvailability().available);
}
