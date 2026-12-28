/** Compact normalized water records from the actual evaluated terrain lineage.
 * This is display-only metadata, never a mesh or a change to the height raster. */
import { terrainLineage, placementLineage } from '../../export/world/terrain-lineage.js';
import { riverRecord, evaluatedWaterField } from '../../export/world/water.js';
import { getOperation } from '../../../engine/nodes/registry.js';
import { readWorldLayout } from '../../../engine/nodes/compositing/world/layout.js';
import { worldDimensions } from '../../../engine/nodes/compositing/world/definition.js';
import { MAX_WATER_BODIES, MAX_WATER_RECTS } from '../../../engine/nodes/game-design/water-body/implementation.js';

const TYPES=new Set(['river-path','water-body']);
const empty=()=>({bodies:[],rivers:[],omitted:0});
const MAX_RIVERS=16,MAX_STATIONS=4096;
function append(into,details,map=p=>p,scale=1) {
  let rects=into.bodies.reduce((n,b)=>n+b.rects.length,0);
  let stations=into.rivers.reduce((n,r)=>n+r.points.length,0);
  into.omitted+=details.omitted;
  for(const body of details.bodies) {
    if(into.bodies.length>=MAX_WATER_BODIES||rects+body.rects.length>MAX_WATER_RECTS){into.omitted++;continue;}
    into.bodies.push({level:body.level,rects:body.rects.map(([x,y,a,b])=>[...map([x,y]),...map([a,b])])});
    rects+=body.rects.length;
  }
  for(const river of details.rivers) {
    if(into.rivers.length>=MAX_RIVERS||stations+river.points.length>MAX_STATIONS){into.omitted++;continue;}
    into.rivers.push({...river,points:river.points.map(map),width:river.width*scale,shoulder:river.shoulder*scale});
    stations+=river.points.length;
  }
}
function containsWater(graph,groups=[],seen=new Set()) {
  if(!graph||seen.has(graph))return false;
  seen.add(graph);
  return graph.nodes?.some(n=>!n.bypassed&&(TYPES.has(n.type)||n.worldContext&&containsWater(n.worldContext.graph,n.worldContext.groups,seen)))||
    groups?.some(group=>containsWater(group,[],seen));
}
function paintedWorldUsesWater(node,fallbackGraph) {
  const {graph,groups=[]}=node.worldContext??{graph:fallbackGraph};
  const {grid}=worldDimensions(node.parameters?.worldResolution,node.parameters?.worldGrid);
  const stack=Object.entries(readWorldLayout(node.parameters?.worldLayout)).filter(([key])=>key.split(',').every(i=>Number(i)<grid)).map(([,s])=>s.node);
  const byId=new Map(graph.nodes.map(n=>[n.id,n]));
  const upstream=new Map();
  for(const edge of graph.connections) {
    if(!upstream.has(edge.to.node))upstream.set(edge.to.node,[]);
    upstream.get(edge.to.node).push(edge.from.node);
  }
  const seen=new Set();
  while(stack.length) {
    const id=stack.pop();if(seen.has(id))continue;seen.add(id);
    const source=byId.get(id);
    if(!source)continue;
    if(!source.bypassed&&(TYPES.has(source.type)||source.type==='group'&&containsWater(groups.find(g=>g.id===source.groupId),groups)))return true;
    stack.push(...(upstream.get(id)??[]));
  }
  return false;
}
function planar(result) {
  return !!result?.data&&!result.metadata?.spherical&&!(result.metadata?.seamlessTerrain?.gridSize>1)&&
    !['mask','material-weight'].includes(result.metadata?.fieldPainter?.mode);
}
// Keep the display bounded and non-fatal: excessive or unsupported water
// records must not prevent the original terrain preview from being shown.
export function collectWaterPreview(graph,{result,nodeOutputs},target) {
  const details=empty();
  if(!planar(result))return details;
  for(const node of placementLineage(graph,target).path) {
    if(node.bypassed||!TYPES.has(node.type))continue;
    const field=nodeOutputs.get(node.id)?.get('heightmap');
    if(!field)continue;
    const p={...Object.fromEntries(getOperation(node.type).parameters.map(s=>[s.id,s.default])),...node.parameters};
    try {
      if(node.type==='water-body') {
        const data=evaluatedWaterField(field,result,p).metadata;
        append(details,{bodies:data.waterBodies??[],rivers:[],omitted:data.waterOmitted??0});
      } else {
        // Use the exporter's station sampler at a high reference size.
        // Width and shoulder are normalized; depth stays in heightmap units.
        const r=riverRecord(field,p,1000,1);
        if(r)append(details,{bodies:[],rivers:[{points:r.points,width:r.width/1000,shoulder:r.shoulder/1000,depth:p.depth*.6}],omitted:0});
      }
    } catch { details.omitted++; }
  }
  return details;
}

export function prepareWaterPreview(graph,job) {
  const enabled=['main','pad','reference'].includes(job.key)&&containsWater(graph);
  const tiles=empty();
  const activeWorlds=enabled?new Set(terrainLineage(graph,job.outputNodeId).path.filter(n=>n.type==='world'&&!n.bypassed&&
    paintedWorldUsesWater(n,graph)).map(n=>n.id)):new Set();
  // Only painted worlds with water sources opt into tile capture. The regular
  // worker cache remains active for every other preview job.
  const worldTileCapture=activeWorlds.size?node=>{
    if(!activeWorlds.has(node.id))return undefined;
    const {size,tile}=worldDimensions(node.parameters?.worldResolution,node.parameters?.worldGrid);
    const scale=(tile-1)/(size-1);
    return {
      captureTile:(g,e,target)=>collectWaterPreview(g,e,target),
      onTile:(x,y,details)=>{
        if(details)append(tiles,details,([u,v])=>[(x*tile+u*(tile-1))/(size-1),(y*tile+v*(tile-1))/(size-1)],scale);
      }
    };
  }:undefined;
  return {worldTileCapture,finish(evaluation,result=evaluation.result) {
    if(!enabled||!planar(result))return result;
    append(tiles,collectWaterPreview(graph,evaluation,job.outputNodeId));
    // Never mutate cached evaluation values or the shared height data.
    return {...result,metadata:{...result.metadata,waterPreview:tiles}};
  }};
}
