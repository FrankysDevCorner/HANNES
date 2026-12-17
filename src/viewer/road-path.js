import { validPlacementPoints, maxPlacementPoints, regionTypes } from "../engine/nodes/game-design/placement.js";
import { roadSpans } from "../engine/nodes/game-design/road-path/implementation.js";
import { pointLimit } from "../engine/nodes/game-design/road-path/definition.js";
import { commitGroupEdit } from "../editor/groups/boundary.js";
import { showProperties } from "../editor/graph/selection.js";
import { evaluate } from "../editor/evaluation/evaluate.js";
import { setMessage } from "../editor/app/status-message.js";

const selections = new WeakMap();
const indexOf = node => Math.min(selections.get(node) ?? 0,node.parameters.points.length-1);
export function roadHint(node) {
  const count=node.parameters.points.length;
  if (node.type==="bridge-anchors") return count===0 ? "Place the first bridge anchor." : count===1 ? "Place the opposite anchor." : "Drag either anchor to adjust the bridge span.";
  if (regionTypes.includes(node.type)) return count<3 ? "Place at least three boundary points." : count===pointLimit ? "64 points. Remove a point before adding another." : "Region closed. Tap to extend, drag a point or use + to insert.";
  if (node.type==="river-path" && count<2) return count ? "Place the mouth downstream." : "Tap the terrain to place the source.";
  if (!count) return "Tap the terrain to start a path.";
  if (count===1) return "Place one more point.";
  if (count===pointLimit) return "64 points. Remove a point before adding another.";
  return "Tap to extend, drag a point or use + to insert.";
}
export function selectPoint(node,index) {
  selections.set(node,index);
  showProperties(node.id);
}
function change(node,points,index) {
  if (!validPlacementPoints(node.type,points)) {
    setMessage("Use distinct neighbouring points with coordinates from 0 to 1.",true);
  } else {
    commitGroupEdit(()=>{ node.parameters.points=points; });
    selections.set(node,Math.max(0,index));
    evaluate();
  }
  showProperties(node.id);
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
  if (!points.length) {
    const note=document.createElement("small");
    note.textContent=node.type==="bridge-anchors" ? "Place two anchors in 3D View." : regionTypes.includes(node.type) ? "Outline the region in 3D View." : node.type==="river-path" ? "Choose Edit river in 3D View. Place the source first." : "Choose Edit path in 3D View to place points.";
    pane.append(note);
    return;
  }
  const list=document.createElement("select");
  list.id="road-point";
  points.forEach((_,i)=>list.add(new Option(node.type==="bridge-anchors" ? "Anchor "+(i+1) : node.type==="river-path" && i===0 ? "Source" : node.type==="river-path" && i===points.length-1 ? "Mouth" : "Point "+(i+1),String(i))));
  list.selectedIndex=index;
  list.onchange=()=>selectPoint(node,list.selectedIndex);
  row("Control point",list);
  for(const key of ["x","y"]) {
    const input=document.createElement("input");
    Object.assign(input,{type:"number",min:"0",max:"1",step:"0.00001",id:"road-"+key,value:points[index][key]});
    input.onchange=()=>change(node,points.map((p,i)=>i===index?{...p,[key]:input.valueAsNumber}:p),index);
    row("Point "+key.toUpperCase(),input);
  }
  const remove=document.createElement("button");
  remove.type="button";
  remove.id="road-remove";
  remove.textContent="Remove point";
  remove.onclick=()=> {
    const next=points.filter((p,i)=>i!==index);

    change(node,next,Math.min(index,next.length-1));
  };
  pane.append(remove);
}

export function roadDraft(g,point) {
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
  const polygon=regionTypes.includes(node.type),points=p.points;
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
  if(points.length>=2) trace(points,polygon&&points.length>=3,!polygon);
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
  }
  points.forEach((point,i)=>grip("point",i,point));
  if(polygon&&points.length<maxPlacementPoints(node.type)) {
    for(let i=0;i<points.length-(points.length>=3?0:1);i++) {
      const a=points[i],b=points[(i+1)%points.length],point={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      const q=project(point.x,point.y);
      if(handles.every(g=>Math.hypot(g.x-q.x,g.y-q.y)>19)) grip("insert",i+1,point);
    }
  }
}
