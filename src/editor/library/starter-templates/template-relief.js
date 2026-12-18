// Authoring policy for the supplied templates only. Existing projects,
// operation definitions, secondary outputs and user-authored graphs are untouched.
import { DEFAULT_MATERIAL_LAYERS } from '../../../engine/materials/layer-parameters.js';

const alreadyLow = new Set([
  'hex-highlands','hex-kingdoms','forgotten-paradise','river-mouth',
  'weathered-bronze','mineral-bloom','village-layout-basics','protected-village-layout'
]);
const previousLowRelief = new Set([
  'silk-sea','golden-labyrinth','fractal-nightmare','chaos-theory',
  'copper-veins','seamless-sands','obsidian-rose','salt-and-ochre',
  'painted-oasis','copper-garden','obsidian-forge','silver-tides',
  'endless-dunes','continental-crossroads'
]);
// These authored algorithms have signed/extended heights. Reserve enough
// input headroom, instead of clipping the tops or filling negative valleys.
const extended = new Set(['ancient-earth','organic-relic','wild-waters','cartographers-isle']);
const placement = new Set(['mountain-road','hillside-settlement','village-with-road-network',
  'river-bend','river-crossing','meadow-settlement','game-world-river-hamlet']);
const mapValue = (x,p) => p.outputStart+(x-p.inputStart)*(p.outputEnd-p.outputStart)/(p.inputEnd-p.inputStart);
const clamp01 = x=>Math.max(0,Math.min(1,x));

function moveLayout(spec,index, before) {
  if(!spec.positions) return;
  if(before!==undefined){
    const [x,y]=spec.positions[before];
    spec.positions=spec.positions.map(([px,py])=>[px>=x?px+320:px,py]);
    spec.positions[index]=[x,y];
    if(spec.terminalPosition && spec.terminalPosition[0]>=x)
      spec.terminalPosition=[spec.terminalPosition[0]+320,spec.terminalPosition[1]];
  }else{
    if(spec.terminalPosition){
      // Reuse the output's authored location rather than adding an entire
      // global graph column beyond even unrelated branches.
      const [x,y]=spec.terminalPosition;
      spec.positions[index]=[x,y];
      spec.terminalPosition=[x+300,y];
    }else{
      const x=Math.max(...spec.positions.map(p=>p[0]))+320;
      spec.positions[index]=[x,spec.positions[spec.last][1]];
    }
  }
}

function addRemap(spec, p, before) {
  const index=spec.nodes.length;
  moveLayout(spec,index,before);
  spec.nodes.push(['remap',p,'Template Height']);
  if(before!==undefined){
    const link=spec.links.find(l=>l[2]===before&&l[3]==='heightmap');
    if(!link) throw Error('Missing template height connection: '+spec.id);
    spec.links=spec.links.filter(l=>l!==link);
    spec.links.push([link[0],link[1],index,'heightmap'],[index,'heightmap',before,'heightmap']);
  }else{
    spec.links.push([spec.last,spec.output??'heightmap',index,'heightmap']);
    spec.last=index;spec.output='heightmap';
  }
}
function remapStops(node, map) {
  const p=node[1];
  if(Array.isArray(p.layers)){
    p.layers=p.layers.map(l=>({...l,height:clamp01(map(l.height))}));
  }else{
    DEFAULT_MATERIAL_LAYERS.forEach((l,i)=>{
      const key='height'+(i+1);
      p[key]=clamp01(map(p[key]??l.height));
    });
  }
}
function remapPlacement(spec,p) {
  const factor=(p.outputEnd-p.outputStart)/(p.inputEnd-p.inputStart);
  const first=spec.nodes.findIndex(([type])=>['road-path','river-path','building-pad','bridge-anchors','settlement'].includes(type));
  addRemap(spec,p,first);
  for(const [type,params] of spec.nodes){
    if(type==='road-path') params.offset=(params.offset??0)*factor;
    if(type==='river-path'){
      params.depth=(params.depth??.03)*factor;params.fall=(params.fall??.1)*factor;
    }
    if(type==='building-pad'&&params.target==='Manual') params.height=mapValue(params.height??.5,p);
    if(type==='settlement') params.heightSpan=(params.heightSpan??40)/factor;
    // The connected masks are unchanged; slope-based surface classification
    // tracks the new physical relief rather than clipping the mask values.
    if(type==='biome-designer'&&Array.isArray(params.biomes)){
      const slope=x=>Math.atan(Math.tan(Math.PI/2*clamp01(x))*factor)*2/Math.PI;
      for(const b of params.biomes){
        const d=b.distribution;
        if(d?.mode==='slope'){
          const lo=d.min??0,hi=d.max??1,t=d.transition??.1;
          d.min=slope(lo);d.max=slope(hi);d.transition=d.min-slope(Math.max(0,lo-t));
        }else if(d?.mode==='height'){
          d.min=clamp01(mapValue(d.min??0,p));d.max=clamp01(mapValue(d.max??1,p));
          d.transition=(d.transition??.1)*factor;
        }
      }
    }
  }
}

export function prepareTemplateRelief(recipe) {
  if(alreadyLow.has(recipe.id)) return recipe;
  const spec=structuredClone(recipe);
  const shallow=previousLowRelief.has(spec.id);
  const wide=extended.has(spec.id);
  const p={mode:'manual',inputStart:wide?-.25:0,inputEnd:wide?1.25:1,
    outputStart:shallow ? .3 : 0,outputEnd:.5,clamp:false};
  if(spec.terminal?.seamlessModifier){
    // Seam blending is relief-sensitive. Keep the existing wrapping operation
    // on its original range, then scale the already blended terrain.
    spec.terminal.heightRemap=p;
    const material=spec.nodes[spec.last];
    if(material[0]==='height-material-layers') remapStops(material,v=>mapValue(v,p));
    return spec;
  }
  if(placement.has(spec.id)){
    remapPlacement(spec,p);
    return spec;
  }
  // An elevation-material node derives its weights directly from the height
  // field. Place the Remap before it and move its stops by the same affine
  // transform. Explicit weight maps and mask/albedo/PBR channels are never remapped.
  let heightMaterial=spec.nodes[spec.last][0]==='height-material-layers'?spec.last:-1;
  if(spec.id==='watershed-atlas') heightMaterial=spec.links.find(l=>l[2]===spec.last&&l[3]==='terrain')[0];
  if(heightMaterial>=0){
    addRemap(spec,p,heightMaterial);
    // Previous low-relief recipes already classified materials at .4.. .6.
    // Moving that map before the material and translating by -.1 retains the
    // same visible elevation blend in the final output.
    remapStops(spec.nodes[heightMaterial],shallow?(v=>v-.1):(v=>mapValue(v,p)));
  }else addRemap(spec,p);
  return spec;
}
