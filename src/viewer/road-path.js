import { validPlacementPoints, maxPlacementPoints, regionTypes } from "../engine/nodes/game-design/placement.js";
import { roadSpans } from "../engine/nodes/game-design/road-path/implementation.js";
import { pointLimit } from "../engine/nodes/game-design/road-path/definition.js";
import { commitGroupEdit } from "../editor/groups/boundary.js";
import { showProperties } from "../editor/graph/selection.js";
import { evaluate } from "../editor/evaluation/evaluate.js";
import { setMessage } from "../editor/app/status-message.js";
import { editorState } from "../editor/app/state.js";
import { toggleWaterBody } from "../engine/nodes/game-design/water-body/selection.js";
import { isManualRegion } from "./manual-region-surface.js";
import { waterStatus } from "../engine/nodes/game-design/water-body/status.js";

const selections = new WeakMap();
export const indexOf = node => Math.min(selections.get(node) ?? 0,node.parameters.points.length-1);
export function roadHint(node) {
  const count=node.parameters.points.length;
  if (node.type==="asset-placement") return count+" / 64 anchors · Click to add, drag a marker to move, drag its arrow to rotate, right-click to remove.";
  if (node.type==="water-body") {
    const mode=node.parameters.mode;
    if(mode==="Automatic (all)")return "All detected basins are selected. Choose Automatic (selected) to pick individual basins.";
    if(mode==="Automatic (selected)")return "Click a numbered basin or use the basin list to select or deselect it.";
    return count<3 ? "Click terrain to add points ("+count+"/3). Drag a point to move it." : "Click to extend the region. Drag a point to move it; right-click to remove it.";
  }
  if (node.type==="bridge-anchors") return count===0 ? "Place the first bridge anchor." : count===1 ? "Place the opposite anchor." : "Drag either anchor to adjust the bridge span.";
  if (regionTypes.includes(node.type)) return count<3 ? "Place at least three boundary points." : count===pointLimit ? "64 points. Remove a point before adding another." : "Region closed. Tap to extend, drag a point or use + to insert.";
  if (node.type==="river-path" && count<2) return count ? "Place the mouth downstream. Click outside to snap to the terrain edge." : "Tap the terrain to place the source, or outside to snap to its edge.";
  if (!count) return "Tap the terrain to start a path, or outside to snap to its edge.";
  if (count===1) return "Place one more point. Click outside to snap to the terrain edge.";
  if (count===pointLimit) return "64 points. Remove a point before adding another.";
  return "Tap to extend, drag a point or use + to insert. Click outside to snap to the terrain edge.";
}
export function selectPoint(node,index) {
  selections.set(node,index);
  showProperties(node.id);
}
function change(node,points,index) {
  if (!validPlacementPoints(node.type,points)) {
    setMessage(node.type==="asset-placement"?"Invalid asset position, rotation or scale.":"Use distinct neighbouring points with coordinates from 0 to 1.",true);
  } else {
    if(commitGroupEdit(()=>{ node.parameters.points=points; })===false)return;
    selections.set(node,Math.max(0,index));
    evaluate();
  }
  showProperties(node.id);
}
export function removePlacementPoint(node,index) {
  let points=node.parameters.points.filter((_,i)=>i!==index);
  if(node.type==="water-body")points=points.filter((p,i)=>i===0||p.x!==points[i-1].x||p.y!==points[i-1].y);
  change(node,points,index);
}
// A persistent authoring panel supplements the 3D markers. A user can select
// a detected basin even when its marker is hard to reach in an oblique view.
export function refreshWaterControls(node) {
  const panel=document.getElementById("water-authoring");
  if(!panel||panel.dataset.nodeId!==node.id)return;
  const mode=node.parameters.mode;
  const meta=editorState.padSample?.node===node?editorState.padSample.water:null;
  const current=meta?.waterDiagnostics?.mode===mode?meta:null;
  const label=panel.querySelector("#water-status");
  const status=waterStatus(current);
  label.textContent=!current&&editorState.padEdit===node?"Detecting natural basins…":status.text;
  label.dataset.state=status.warning?"warning":current?"ready":"idle";
  const list=panel.querySelector("#water-candidates");
  list.replaceChildren();
  if(mode!=="Automatic (selected)"||!current)return;
  const bodies=current.waterCandidates??[];
  for(const body of [...bodies].sort((a,b)=>a.number-b.number)) {
    const row=document.createElement("label");
    row.className="water-candidate-row";
    const pick=document.createElement("input");
    pick.type="checkbox";
    pick.checked=body.selected;
    pick.setAttribute("aria-label","Select basin "+body.number);
    pick.addEventListener("change",()=>change(node,toggleWaterBody(node.parameters.points,body),0));
    const text=document.createElement("span");
    text.textContent="Basin "+body.number+" · "+body.area.toFixed(2)+"% area";
    row.append(pick,text);
    list.append(row);
  }
  if(bodies.length) {
    const all=document.createElement("button");
    all.id="water-select-all";
    all.textContent="Select all listed basins";
    all.disabled=bodies.every(b=>b.selected);
    all.onclick=()=>{
      change(node,bodies.map(body=>({x:body.center[0],y:body.center[1]})),0);
    };
    list.append(all);
  }
}
// Keep Manual region guidance in sync with the existing 3D View tool.
export function refreshManualRegionControls(node,reason="",ready=false) {
  if(!isManualRegion(node))return;
  const panel=document.getElementById("water-authoring");
  if(!panel||panel.dataset.nodeId!==node.id)return;
  const guide=panel.querySelector("#water-region-guide");
  if(!guide)return;
  const active=editorState.padEdit===node;
  const count=node.parameters.points.length;
  const message=reason || (!active ? "Use Edit water in 3D View, then click at least three points across a basin."
    : !ready ? "Preparing the local terrain preview…"
    : count<3 ? "Click to place point "+(count+1)+" of 3. Drag existing points to move them."
    : count+" points · Click to add, drag to move, right-click to remove. The entire intersected basin fills.");
  if(guide.textContent!==message)guide.textContent=message;
}
function renderWaterControls(node,pane) {
  const panel=document.createElement("div");
  panel.id="water-authoring";
  panel.dataset.nodeId=node.id;
  const status=document.createElement("p");
  status.id="water-status";
  status.setAttribute("role","status");
  const list=document.createElement("div");
  list.id="water-candidates";
  if(isManualRegion(node)) {
    const guide=document.createElement("small");
    guide.id="water-region-guide";
    panel.append(guide);
  }
  panel.append(status,list);
  pane.append(panel);
  refreshWaterControls(node);
  refreshManualRegionControls(node,"",editorState.padSample?.node===node);
}
export function renderRoadPoints(node,pane) {
  const points=node.parameters.points, index=indexOf(node);
  function row(title,control) {
    const wrap=document.createElement("div"), label=document.createElement("label");
    wrap.className="property";
    label.textContent=title;
    label.htmlFor=control.id;
    const titleRow=document.createElement("span"), fieldRow=document.createElement("div");
    titleRow.append(label);
    fieldRow.className="property-field-row";
    fieldRow.append(control);
    wrap.append(titleRow,fieldRow);
    pane.append(wrap);
  }
  if (node.type==="water-body") {
    renderWaterControls(node,pane);
    if(node.parameters.mode==="Automatic (all)")return;
  }
  if (!points.length) {
    const note=document.createElement("small");
    note.textContent=node.type==="asset-placement" ? "Choose Edit anchors in 3D View, then click terrain to place a neutral anchor." : node.type==="water-body" ? roadHint(node) : node.type==="bridge-anchors" ? "Place two anchors in 3D View." : regionTypes.includes(node.type) ? "Outline the region in 3D View." : node.type==="river-path" ? "Choose Edit river in 3D View. Place the source first." : "Choose Edit path in 3D View to place points.";
    if(!isManualRegion(node))pane.append(note);
    return;
  }
  const list=document.createElement("select");
  list.id="road-point";
  points.forEach((p,i)=>list.add(new Option(node.type==="asset-placement" ? "Anchor "+(i+1) : node.type==="bridge-anchors" ? "Anchor "+(i+1) : node.type==="river-path" && i===0 ? "Source" : node.type==="river-path" && i===points.length-1 ? "Mouth" : node.type==="water-body"&&node.parameters.mode==="Automatic (selected)"?"Basin "+(i+1):"Point "+(i+1),String(i))));
  list.selectedIndex=index;
  list.onchange=()=>selectPoint(node,list.selectedIndex);
  row(node.type==="asset-placement"?"Selected anchor":node.type==="water-body" && node.parameters.mode==="Automatic (selected)"?"Selected basin":"Control point",list);
  if(node.type==="asset-placement"){
    for(const [key,label,min,max,step] of [["yaw","Rotation (°)",-180,180,1],["scale","Scale",.25,4,.05]]){
      const input=document.createElement("input"); Object.assign(input,{type:"number",min:String(min),max:String(max),step:String(step),id:"asset-"+key,value:points[index][key]});
      input.onchange=()=>change(node,points.map((p,i)=>i===index?{...p,[key]:input.valueAsNumber}:p),index);row(label,input);
    }
  }
  const basinSelection=node.type==="water-body"&&node.parameters.mode==="Automatic (selected)";
  for(const key of basinSelection?[]:["x","y"]) {
    const input=document.createElement("input");
    Object.assign(input,{type:"number",min:"0",max:"1",step:"0.00001",id:"road-"+key,value:points[index][key]});
    input.onchange=()=>change(node,points.map((p,i)=>i===index?{...p,[key]:input.valueAsNumber}:p),index);
    row((node.type==="asset-placement"?"Position ":"Point ")+key.toUpperCase(),input);
  }
  const remove=document.createElement("button");
  remove.type="button";
  remove.id="road-remove";
  remove.textContent=node.type==="asset-placement"?"Remove anchor":basinSelection?"Remove basin":"Remove point";
  remove.onclick=()=>removePlacementPoint(node,index);
  pane.append(remove);
  if(node.type==="water-body") {
    const clear=document.createElement("button");
    clear.type="button"; clear.id="water-clear";
    clear.textContent=basinSelection?"Clear selection":"Clear region";
    clear.onclick=()=>change(node,[],0);
    pane.append(clear);
  }
}

export function roadDraft(g,point) {
  if(g.node.type==="water-body"&&g.initial.mode==="Automatic (all)")return null;
  const points=g.initial.points.slice(), index=g.grip?.index ?? points.length;
  if (!point) return null;
  if (g.kind==="point") points[index]=point;
  else points.splice(index,0,point);
  return validPlacementPoints(g.node.type,points) ? {...g.initial,points} : null;
}

export function drawRoad(node,p,field,project,shape,handles) {
  const w=field.width-1, h=field.height-1;
  const spans=roadSpans(p.points,p.shape,w,h);
  const midpoints=[];
  for(const [i,line] of spans.entries()) {
    let d="",pen=false;
    const half=line.at(-1).s/2;
    for(let j=1;j<line.length;j++) {
      const a=line[j-1],b=line[j], steps=Math.max(1,Math.ceil((b.s-a.s)*80/Math.max(w,h)));
      const at=t=>({x:(a.x+t*(b.x-a.x))/w,y:(a.y+t*(b.y-a.y))/h});
      if (a.s<=half && half<b.s) midpoints.push({index:i+1,point:at((half-a.s)/(b.s-a.s))});
      for(let k=j===1?0:1;k<=steps;k++) {
        const pos=at(k/steps), q=project(pos.x,pos.y);
        if(q.inside) d+=(pen?"L":"M")+q.x+" "+q.y;
        pen=q.inside;
      }
    }
    shape("path",{d,fill:"none",stroke:"#b6efcd","stroke-width":2});
  }
  function grip(name,index,point) {
    const q=project(point.x,point.y);
    if(!q.inside) return;
    const plus=name==="insert", active=!plus && index===indexOf(node);
    handles.push({...q,name,index,point});
    shape("circle",{"data-grip":name,"data-index":index,cx:q.x,cy:q.y,r:plus?8:active?8:6,
      stroke:"#e5fff1","stroke-width":active?3:1.5,fill:plus?"#15242c":"#34795d"});
    if(plus) shape("path",{d:"M"+(q.x-4)+" "+q.y+"h8m-4 -4v8",stroke:"#e5fff1","stroke-width":1.5});
  }
  p.points.forEach((point,i)=>grip("point",i,point));
  if(p.points.length<pointLimit) for(const {point,index} of midpoints) {
    const q=project(point.x,point.y);
    if (handles.every(g=>Math.hypot(g.x-q.x,g.y-q.y)>19)) grip("insert",index,point);
  }
}

// Polygon and paired-anchor overlays reuse the path point inspector and gestures.
export function drawPlacementPoints(node,p,field,project,shape,handles) {
  const water=node.type==="water-body",polygon=regionTypes.includes(node.type)||water&&p.mode==="Manual region",points=water&&p.mode!=="Manual region"?[]:p.points;
  const color=node.type==="exclusion-zone"?"#f0a08a":"#b6efcd";
  function trace(list,closed=false,dashed=false) {
    let d="",pen=false;
    const count=list.length-(closed?0:1);
    for(let i=0;i<count;i++) {
      const a=list[i],b=list[(i+1)%list.length];
      const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)*80));
      for(let j=0;j<=steps;j++) {
        const q=project(a.x+(b.x-a.x)*j/steps,a.y+(b.y-a.y)*j/steps);
        if(q.inside) d+=(pen?"L":"M")+q.x+" "+q.y;
        pen=q.inside;
      }
    }
    shape("path",{d,fill:"none",stroke:color,"stroke-width":2,"stroke-dasharray":dashed?"5 4":"none"});
  }
  if(points.length>=2&&(!water||polygon)) trace(points,polygon&&points.length>=3,!polygon);
  const pads=node.type==="bridge-anchors"?field.metadata?.bridgePads:node.type==="settlement"?field.metadata?.settlementPads:null;
  for(const pad of pads??[]) {
    const angle=pad.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const scale=Math.min(field.width-1,field.height-1)/100;
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
      const a=u*pad.width*scale/2,b=v*pad.length*scale/2;
      return {x:pad.x+(a*c-b*s)/(field.width-1),y:pad.y+(a*s+b*c)/(field.height-1)};
    });
    trace(corners,true);
  }
  function grip(name,index,point) {
    const q=project(point.x,point.y);
    if(!q.inside) return;
    const plus=name==="insert",active=!plus&&index===indexOf(node);
    handles.push({...q,name,index,point});
    shape("circle",{"data-grip":name,"data-index":index,cx:q.x,cy:q.y,r:plus?8:active?8:6,
      stroke:"#e5fff1","stroke-width":active?3:1.5,fill:plus?"#15242c":"#34795d"});
    if(plus) shape("path",{d:"M"+(q.x-4)+" "+q.y+"h8m-4 -4v8",stroke:"#e5fff1","stroke-width":1.5});
    else if(isManualRegion(node)) shape("text",{x:q.x,y:q.y+3.5,"text-anchor":"middle",
      "font-size":9,"font-weight":"bold",fill:"#fff",textContent:String(index+1)});
  }
  points.forEach((point,i)=>grip("point",i,point));
  if(polygon&&(!isManualRegion(node)||points.length>=3)&&points.length<maxPlacementPoints(node.type)) {
    for(let i=0;i<points.length-(points.length>=3?0:1);i++) {
      const a=points[i],b=points[(i+1)%points.length],point={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      const q=project(point.x,point.y);
      if(handles.every(g=>Math.hypot(g.x-q.x,g.y-q.y)>19)) grip("insert",i+1,point);
    }
  }
}
