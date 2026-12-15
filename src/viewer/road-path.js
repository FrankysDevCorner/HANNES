import { roadSpans } from "../engine/nodes/game-design/road-path/implementation.js";
import { validPoints, pointLimit } from "../engine/nodes/game-design/road-path/definition.js";
import { commitGroupEdit } from "../editor/groups/boundary.js";
import { showProperties } from "../editor/graph/selection.js";
import { evaluate } from "../editor/evaluation/evaluate.js";
import { setMessage } from "../editor/app/status-message.js";

const selections = new WeakMap();
const indexOf = node => Math.min(selections.get(node) ?? 0,node.parameters.points.length-1);
export function roadHint(node) {
  const count=node.parameters.points.length;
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
  if (!validPoints(points)) {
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
    note.textContent=node.type==="river-path" ? "Choose Edit river in 3D View. Place the source first." : "Choose Edit path in 3D View to place points.";
    pane.append(note);
    return;
  }
  const list=document.createElement("select");
  list.id="road-point";
  points.forEach((_,i)=>list.add(new Option(node.type==="river-path" && i===0 ? "Source" : node.type==="river-path" && i===points.length-1 ? "Mouth" : "Point "+(i+1),String(i))));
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
  return validPoints(points) ? {...g.initial,points} : null;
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
