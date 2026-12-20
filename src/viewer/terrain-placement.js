import { pointPlacementTypes, terrainPlacementTypes } from "../engine/nodes/game-design/placement.js";
import { segments } from "../engine/nodes/masks/spline/implementation.js";
import { splineSelection } from "../editor/properties/terrain/spline-editor.js";
import { drawRoad, drawPlacementPoints, roadDraft, roadHint, selectPoint } from "./road-path.js";
import { Vector3 } from "../../vendor/three-0.160.0/three.module.js";
import { padFrame } from "../engine/nodes/game-design/building-pad/implementation.js";
import { sampleHeight } from "../engine/nodes/shared/terrain-sampling.js";
import { editorState as state } from "../editor/app/state.js";
import { evaluate, refreshGraphView, restoreMainPreview } from "../editor/evaluation/evaluate.js";
import { commitGroupEdit } from "../editor/groups/boundary.js";
import { localTerrainNode, instanceKey, terrainScope } from "../editor/app/terrain-scope.js";
import { showProperties } from "../editor/graph/selection.js";
import { cancelCraterPlacement } from "../editor/app/crater-placement.js";
import { $ } from "../shared/dom.js";
import { terrainPoint, updateBrushCursor } from "./sculpt-brush.js";
import { view, pointerState } from "./state.js";
import { canEditWithoutOutput } from "./tool-context.js";
import { previewElevation } from "./field-preview.js";

let overlay, gesture, handles = [], lastFrame, bound = false;
export const editingTerrainPlacement = () => state.padEdit;
const selected = () => {
  const n = localTerrainNode();
  return [...terrainPlacementTypes,"spline"].includes(n?.type) ? n : null;
};
const round = (n, scale) => Math.round(n * scale) / scale;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

export function placementUnavailable(node,scope=terrainScope(),key=instanceKey(node.id)) {
  if (scope.locked.has(key)) return "Placement is controlled by group parameters.";
  if (node.bypassed) return "Enable this node to edit it.";
  const output = state.graph.nodes.find(n => n.id === state.selectedMainOutputId);
  if (!scope.byId.has(key) || !canEditWithoutOutput(scope.graph, scope.byId.get(key)))
    return "Connect a heightmap to this node.";
  const path = new Set(output ? [output.id] : []);
  for (const id of path) {
    for (const edge of scope.graph.connections)
      if (edge.to.node === id && (node.type === "spline" || edge.from.node !== key || edge.from.output === "heightmap"))
        path.add(edge.from.node);
  }
  if (path.has(key) && (output.parameters?.gridSize > 1 || output.parameters?.wrapOuterEdges ||
      (state.snapshotPreview && view.heightmap === state.snapshotPreview && view.heightmap?.metadata?.spherical)))
    return "Use a single planar terrain for placement.";
  return "";
}

function resetGesture() {
  gesture = null;
  lastFrame = null;
}
function finish(restore = true) {
  const editing = !!state.padEdit;
  resetGesture();
  if (state.padEdit?.type === "spline") state.fieldSample = null;
  state.padEdit = null;
  handles = [];
  overlay?.remove();
  overlay = null;
  if (restore && editing && view.heightmap !== state.snapshotPreview)
    restoreMainPreview();
  if (view.renderer) view.renderer.domElement.style.cursor = "grab";
}
function sync() {
  const node = selected();
  const reason = node ? placementUnavailable(node) : "";
  if (state.padEdit && (state.padEdit !== node || reason)) finish();
  $("pad-controls").hidden = !node;
  if (!node) { $("pad-hint").textContent = ""; return; }
  const button = $("pad-edit");
  button.disabled = !!reason;
  const action = state.padEdit ? "Done" : node.type === "spline" ? "Edit spline" : node.type === "river-path" ? "Edit river" : node.type === "road-path" ? "Edit path" : node.type === "bridge-anchors" ? "Edit anchors" : ["settlement","exclusion-zone"].includes(node.type) ? "Edit region" : node.parameters.placed ? "Edit pad" : "Place pad";
  button.title = button.dataset.toolLabel && button.dataset.targetNode === instanceKey(node.id)
    ? action+" · "+button.dataset.toolLabel : action;
  button.setAttribute("aria-label",button.title);
  button.dataset.tool = node.type !== "building-pad" ? "route" : "pad";
  button.setAttribute("aria-pressed", String(!!state.padEdit));
  $("pad-hint").textContent = reason || (!state.padEdit ? "" : node.type === "spline" ? "Tap to add, drag a point. Choose the curve in Properties." : pointPlacementTypes.includes(node.type) ? roadHint(node) : node.parameters.placed
    ? "Drag the centre, square edges or rotation ring." : "Tap the terrain to place the centre.");
}
function toggle() {
  const node = selected();
  if (state.padEdit) {
    const pending = !state.snapshotPreview;
    finish();
    sync();
    if (pending) refreshGraphView("local");
    return;
  }
  if (!node || placementUnavailable(node)) return;
  cancelCraterPlacement();
  $("terrain-sculpt-enable").checked = false;
  updateBrushCursor(null);
  state.padEdit = node;
  overlay = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  overlay.id = "pad-overlay";
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden";
  $("three").append(overlay);
  sync();
  if (state.activeGroupId || state.padSample?.node !== node || !state.snapshotPreview || view.heightmap !== state.snapshotPreview ||
      !state.graph.connections.some(c => c.from.node === node.id && c.from.output === "heightmap" &&
        c.to.node === state.selectedMainOutputId && c.to.input === "heightmap")) refreshGraphView("local");
}

// Project the normalized footprint onto the displayed surface. No helper is added to the mesh.
export function drawTerrainPlacement() {
  const node = state.padEdit;
  const field = view.heightmap;
  if (!overlay || !node) return;
  if (view.mesh?.userData.planetMaterial || field?.metadata?.spherical) { sync(); return; }
  if (!view.mesh || !field || state.padSample?.node !== node || (node.type === "building-pad" && !node.parameters.placed)) {
    if (handles.length) overlay.replaceChildren();
    handles = [];
    lastFrame = null;
    return;
  }
  const p = gesture?.draft ?? node.parameters;
  const canvas = view.renderer.domElement;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const amplitude = Number($("amplitude").value);
  const road = node.type !== "building-pad";
  const spline = node.type === "spline";
  const selection = splineSelection.get(node) ?? {active:0, selected:-1};
  const key = [w,h,amplitude,spline ? JSON.stringify([p.curves,p.interpolation,selection]) : road ? JSON.stringify([p.points,p.shape,$("road-point")?.value]) : "",p.x,p.y,p.width,p.length,p.rotation,p.transition,
    ...view.mesh.matrixWorld.elements,...view.camera.matrixWorld.elements,...view.camera.projectionMatrix.elements].join(",");
  if (key === lastFrame && overlay.surface === field) return;
  overlay.surface = field;
  lastFrame = key;
  const { c,s,cx,cy,a,b,fade,scale } = road ? {} : padFrame(field,p);
  const project = (u,v,flat = false) => {
    const x = road ? u : (cx + u*c - v*s)/(field.width-1), y = road ? v : (cy + u*s + v*c)/(field.height-1);
    const z = previewElevation(flat ? field.metadata.padHeight : sampleHeight(field,clamp(x,0,1),clamp(y,0,1)),amplitude,field);
    const pos = new Vector3(x*2-1,z,y*2-1).applyMatrix4(view.mesh.matrixWorld).project(view.camera);
    return { x:(pos.x+1)*w/2, y:(1-pos.y)*h/2, inside:x>=0 && y>=0 && x<=1 && y<=1 && Math.abs(pos.z)<=1 };
  };
  overlay.setAttribute("viewBox", "0 0 "+w+" "+h);
  const children = [];
  function shape(tag,attrs) {
    const el = document.createElementNS(overlay.namespaceURI,tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    children.push(el);
  }
  if (road) {
    handles=[];
    if (spline) drawSpline(p,selection,project,shape);
    else if (["road-path","river-path"].includes(node.type)) drawRoad(node,p,field,project,shape,handles);
    else {
      drawPlacementPoints(node,p,field,project,shape,handles);
      const n=node.parameters.points.length;
      const status=node.type==="settlement" && n>=3 ? " · "+(field.metadata?.settlementPads?.length??0)+" / "+node.parameters.count+" sites placed"
        : node.type==="bridge-anchors" && n===2 && !field.metadata?.bridgePads?.length ? " · Move anchors farther apart." : "";
      $("pad-hint").textContent=roadHint(node)+status;
    }
    overlay.replaceChildren(...children);
    return;
  }
  function outline(distance) {
    let d = "", pen = false;
    function point(u,v) {
      const q = project(u,v);
      if (q.inside) d += (pen ? "L" : "M")+q.x+" "+q.y;
      pen = q.inside;
    }
    for (let side=0;side<4;side++) {
      const u = side===0 || side===3 ? a : -a, v = side<2 ? b : -b;
      for (let j=0;j<=8;j++) {
        const angle=(side+j/8)*Math.PI/2;
        point(u+distance*Math.cos(angle),v+distance*Math.sin(angle));
      }
      for (let j=1;j<=24;j++) {
        const k=1-2*j/24;
        if (side%2) point(u+Math.sign(u)*distance,v*k);
        else point(u*k,v+Math.sign(v)*distance);
      }
    }
    shape("path",{d,fill:"none",stroke:"#b6efcd","stroke-width":distance?1.5:2,
      "stroke-dasharray":distance?"5 4":"none"});
  }
  if (fade) outline(fade);
  outline(0);
  handles = [];
  // Keep the grips separate even when the footprint spans only a few pixels.
  const centre = project(0,0,true);
  function grip(name,u,v) {
    const q=project(u,v,true);
    const dx=q.x-centre.x, dy=q.y-centre.y;
    const length=Math.hypot(dx,dy);
    const axis={x:dx/length,y:dy/length};
    if (name!=="move") {
      if (length<0.001) return;
      let radius=Math.max(length,32);
      while (radius<length+90 && handles.some(g=>
        Math.hypot(centre.x+axis.x*radius-g.x,centre.y+axis.y*radius-g.y)<26)) radius+=6;
      const end={x:centre.x+axis.x*radius,y:centre.y+axis.y*radius};
      const edge=project(u,v);
      shape("line",{x1:edge.x,y1:edge.y,x2:end.x,y2:end.y,stroke:"#e5fff1","stroke-width":1.5});
      Object.assign(q,end);
    }
    handles.push({...q,name,axis,length});
    const attrs={"data-grip":name,stroke:"#e5fff1","stroke-width":2,fill:name==="move"?"#34795d":"#15242c"};
    if (name==="move" || name==="rotate") shape("circle",{...attrs,cx:q.x,cy:q.y,r:6});
    else shape("rect",{...attrs,x:q.x-5,y:q.y-5,width:10,height:10});
  }
  grip("move",0,0);
  grip("width",project(a,0).inside?a:-a,0);
  const sign=project(0,b).inside?1:-1;
  grip("length",0,sign*b);
  grip("rotate",0,-sign*(b+Math.max(7*scale,fade+3*scale)));
  overlay.replaceChildren(...children);
}

function hit(event) {
  const canvas=view.renderer.domElement, rect=canvas.getBoundingClientRect();
  const x=(event.clientX-rect.left)*canvas.clientWidth/rect.width;
  const y=(event.clientY-rect.top)*canvas.clientHeight/rect.height;
  let best, distance=event.pointerType==="touch"?22:13;
  for (const grip of handles) {
    const d=Math.hypot(grip.x-x,grip.y-y);
    if (d<distance) { best=grip; distance=d; }
  }
  return best;
}
function drawSpline(p,selection,project,shape) {
  for (const [i,curve] of (p.curves ?? []).entries()) {
    const active = i === selection.active;
    let d = "";
    for (const [a,b] of segments([curve],p.interpolation)) {
      const steps = Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)*48));
      for (let j=0;j<=steps;j++) {
        const q=project(a.x+(b.x-a.x)*j/steps,a.y+(b.y-a.y)*j/steps);
        d += (d ? "L":"M")+q.x+" "+q.y;
      }
    }
    if (d) shape("path",{d,fill:"none",stroke:active?"#baffd7":"#849fac","stroke-width":2});
    if (!active) continue;
    curve.points.forEach((point,index)=>{
      const q=project(point.x,point.y);
      handles.push({...q,name:"point",index});
      shape("circle",{"data-grip":"point",cx:q.x,cy:q.y,r:selection.selected===index?8:6,
        stroke:"#e5fff1","stroke-width":2,fill:"#34795d"});
    });
  }
}
function draft(g, event) {
  if (g.node.type==="spline") {
    const point=terrainPoint(event);
    if (!point) return;
    const curves=structuredClone(g.initial.curves ?? []);
    if (!curves.length) curves.push({points:[],closed:false});
    const points=curves[g.curve]?.points;
    if (!points) return;
    const index=g.grip?.index ?? points.length;
    if (index>=64) return;
    points[index]={...points[index],x:round(point.x,100000),y:round(point.y,100000)};
    return {...g.initial,curves};
  }
  if (pointPlacementTypes.includes(g.node.type)) {
    const point=g.kind==="insert" && !g.moved ? g.grip.point : terrainPoint(event);
    return roadDraft(g,point && {x:round(point.x,100000),y:round(point.y,100000)});
  }
  const p={...g.initial};
  if (g.kind==="move" || g.kind==="place") {
    const point=terrainPoint(event);
    if (!point) return null;
    p.x=round(point.x,1000); p.y=round(point.y,1000); p.placed=true;
  } else {
    const dx=(event.clientX-g.x)*g.scale, dy=(event.clientY-g.y)*g.scale;
    if (g.kind==="rotate") {
      const centre=handles[0];
      const x=g.grip.x-centre.x, y=g.grip.y-centre.y;
      const delta=Math.atan2(y+dy,x+dx)-Math.atan2(y,x);
      p.rotation=Math.round(((p.rotation+delta*180/Math.PI+540)%360)-180);
    } else {
      const {axis,length}=g.grip;
      const change=(dx*axis.x+dy*axis.y)/length;
      p[g.kind]=clamp(round(p[g.kind]*(1+change),10),0.1,100);
    }
  }
  return p;
}
function down(e) {
  const node=state.padEdit;
  if (!node) return;
  if (!e.isPrimary) { resetGesture(); e.stopImmediatePropagation(); return; }
  if (e.button!==0 || gesture) return;
  const grip=hit(e);
  const kind=grip?.name || (!node.parameters.placed && !(node.type==="bridge-anchors" && node.parameters.points.length>=2) ? "place" : null);
  if (!kind) return;
  if (state.padSample?.node!==node || !view.mesh) return;
  if (!grip && !terrainPoint(e)) return;
  gesture={id:e.pointerId,node,curve:splineSelection.get(node)?.active ?? 0,kind,grip,initial:{...node.parameters},x:e.clientX,y:e.clientY,
    scale:e.currentTarget.clientWidth/e.currentTarget.getBoundingClientRect().width};
  e.currentTarget.setPointerCapture(e.pointerId);
  e.preventDefault();
  e.stopImmediatePropagation();
}
function move(e) {
  if (!state.padEdit || pointerState.active) return;
  const g=gesture;
  if (!g) {
    e.currentTarget.style.cursor=hit(e)?"grab":state.padEdit.parameters.placed?"grab":"crosshair";
    return;
  }
  if (g.id!==e.pointerId) return;
  if (Math.hypot(e.clientX-g.x,e.clientY-g.y)<4 && !g.moved) return;
  g.moved=true;
  if (g.kind==="place") {
    // Hand a drag on empty ground back to the existing orbit handler.
    Object.assign(pointerState,{active:true,sculpt:false,button:0,x:g.x,y:g.y});
    resetGesture();
    return;
  }
  e.stopImmediatePropagation();
  g.draft=draft(g,e) ?? g.draft;
}
function up(e) {
  const g=gesture;
  if (!g || g.id!==e.pointerId) return;
  resetGesture();
  if (state.padEdit!==g.node || selected()!==g.node || state.padSample?.node!==g.node) return;
  if (g.node.type==="spline" && !g.moved && g.kind==="point") {
    splineSelection.set(g.node,{active:g.curve,selected:g.grip.index});
    return showProperties(g.node.id);
  }
  if (!g.moved && g.kind==="point") return selectPoint(g.node,g.grip.index);
  if (!g.moved && g.kind!=="place" && g.kind!=="insert") return;
  const next=draft(g,e);
  if (!next) return;
  if (pointPlacementTypes.includes(g.node.type) && JSON.stringify(next.points)===JSON.stringify(g.initial.points)) return;
  if (Object.keys(next).every(k=>next[k]===g.initial[k])) return;
  if (commitGroupEdit(()=>{ g.node.parameters=next; })===false) return;
  if (g.node.type==="spline") splineSelection.set(g.node,{active:g.curve,
    selected:g.grip?.index ?? next.curves[g.curve].points.length-1});
  if (pointPlacementTypes.includes(g.node.type)) selectPoint(g.node,g.grip?.index ?? next.points.length-1);
  else showProperties(g.node.id);
  sync();
  evaluate();
}
export function bindTerrainPlacementControls(canvas) {
  canvas.addEventListener("pointerdown",down);
  canvas.addEventListener("pointermove",move);
  canvas.addEventListener("pointerup",up);
  for (const event of ["pointercancel","lostpointercapture"]) canvas.addEventListener(event,resetGesture);
  if (bound) { finish(); sync(); return; }
  bound=true;
  $("pad-edit").addEventListener("click",toggle);
  window.addEventListener("hannes:sculpt-availability",sync);
  window.addEventListener("blur",resetGesture);
  document.addEventListener("hannes:evaluation-started",resetGesture);
  $("terrain-sculpt-enable").addEventListener("change",()=>{ if (state.padEdit) toggle(); });
  window.addEventListener("keydown",e=>{
    if (e.key!=="Escape" || !state.padEdit) return;
    if (gesture) resetGesture(); else toggle();
    e.stopImmediatePropagation();
  },true);
}
