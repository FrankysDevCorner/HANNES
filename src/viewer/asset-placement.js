import { validAssetPoints } from "../engine/nodes/game-design/asset-placement/catalog.js";
import { spawnDirection, spawnYawToward } from "../engine/nodes/game-design/player-spawn/implementation.js";
import { sampleHeight } from "../engine/nodes/shared/terrain-sampling.js";

export function assetDraft(g, point) {
  if(!point)return null;
  const points=g.initial.points.slice(),index=g.grip?.index??points.length;
  if(g.kind==="asset-direction"){
    const yaw=spawnYawToward(points[index],point);
    if(yaw===null)return null;
    points[index]={...points[index],yaw};
  }else if(g.kind==="point")points[index]={...points[index],...point};
  else points.splice(index,0,{...point,yaw:0,scale:1});
  return validAssetPoints(points)?{...g.initial,points}:null;
}
export function drawAssetMarkers(p,selectedIndex,field,project,shape,handles) {
  p.points.forEach((asset,i)=>{
    const centre=project(asset.x,asset.y);
    if(!centre.inside)return;
    const active=i===selectedIndex;
    handles.push({...centre,name:"point",index:i});
    shape("circle",{"data-grip":"point","data-index":i,cx:centre.x,cy:centre.y,r:active?10:8,fill:active?"#34795d":"#15242c",stroke:"#e5fff1","stroke-width":active?2.5:1.5});
    shape("text",{x:centre.x,y:centre.y+3.5,fill:"#e5fff1","font-size":10,"text-anchor":"middle",textContent:String(i+1)});
    if(!active)return;
    const level=sampleHeight(field,asset.x,asset.y),direction=spawnDirection(asset.yaw);
    const end=project(asset.x+direction.x*.04,asset.y+direction.y*.04,level);
    const dx=end.x-centre.x,dy=end.y-centre.y,len=Math.hypot(dx,dy);
    if(len>.1){
      const ax=dx/len,ay=dy/len,tip={x:centre.x+ax*38,y:centre.y+ay*38};
      shape("line",{x1:centre.x,y1:centre.y,x2:tip.x,y2:tip.y,stroke:"#e5fff1","stroke-width":2});
      shape("path",{d:`M${tip.x} ${tip.y}L${tip.x-ax*11-ay*6} ${tip.y-ay*11+ax*6}L${tip.x-ax*11+ay*6} ${tip.y-ay*11-ax*6}Z`,fill:"#b6efcd"});
      handles.push({...tip,name:"asset-direction",index:i});
      shape("circle",{"data-grip":"asset-direction","data-index":i,cx:tip.x,cy:tip.y,r:8,fill:"transparent",stroke:"#e5fff1","stroke-width":1.5});
    }
    shape("text",{x:centre.x,y:centre.y-15,fill:"#e5fff1",stroke:"#163b32","stroke-width":3,"paint-order":"stroke","font-size":12,"text-anchor":"middle",textContent:"Anchor "+(i+1)});
  });
}
