/** Pure wizard recipe builder. Only existing public nodes, no new engine operations. */
import { getOperation } from '../../engine/nodes/registry.js';
import { evaluateGraph } from '../../engine/core/graph.js';
import { materialWeights } from '../../engine/nodes/shared/algorithms/materials/material-layers.js';
import { templateNodeParameters, TERRAIN_RESOLUTIONS, normalizeTerrainResolution } from './terrain-resolution.js';
import { makeLibraryEntry, validateLibraryEntry } from '../library/library.js';
import { templateTerminal } from '../library/template-terminal.js';
import { styles } from '../../engine/nodes/materials/stylized-material/presets.js';

export const WIZARD_PROFILES = Object.freeze([
  { id:'hills', name:'Rolling hills', description:'Soft, open landscapes', seed:123, surface:'Terrain only', palette:'Alpine', relief:.8 },
  { id:'mountains', name:'Mountain ridges', description:'Peaks and deep valleys', seed:422, surface:'Terrain only', palette:'Arctic', relief:1 },
  { id:'dunes', name:'Desert dunes', description:'Wind-shaped sand ridges', seed:88, surface:'Diorama', palette:'Desert', relief:.52 },
  { id:'islands', name:'Islands', description:'Coastlines and open water basins', seed:93, surface:'Terrain only', palette:'Alpine', relief:.95 },
  { id:'river', name:'River valley', description:'A channel with editable bends', seed:204, surface:'Terrain only', palette:'Alpine', relief:.8 },
  { id:'sites', name:'Building sites', description:'Level foundations on gentle ground', seed:83, surface:'Terrain only', palette:'Alpine', relief:.55 },
  { id:'plateaus', name:'Plateaus', description:'Flat-topped rock formations', seed:133, surface:'Diorama', palette:'Desert', relief:1 },
  { id:'blocks', name:'Block terrain', description:'Stepped, stylized terrain', seed:919, surface:'Toon', palette:'Fantasy', relief:.85 },
]);
export const WIZARD_SURFACES = Object.freeze(['Terrain only','Diorama','Toon','Low Poly','Clay','Painted']);
export const WIZARD_PREVIEW_RESOLUTION = 128;
export const FEATURE_SIZES = Object.freeze(['Very small','Small','Medium','Large','Very large']);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const finite=(v,label)=>{ if(!Number.isFinite(v)) throw Error('Invalid '+label); return v; };
const profileFor=id=>{
  const p=WIZARD_PROFILES.find(p=>p.id===id);
  if(!p) throw Error('Unknown landscape');
  return p;
};
export function wizardDefaults(id='hills',resolution=256) {
  const p=profileFor(id);
  return {profile:id,seed:p.seed,featureSize:3,relief:100,resolution:normalizeTerrainResolution(resolution),surface:p.surface};
}
export function normalizeWizardSettings(values) {
  const profile=profileFor(values.profile);
  const seed=finite(values.seed,'seed'), featureSize=finite(values.featureSize,'feature size'), relief=finite(values.relief,'relief');
  if(!Number.isInteger(seed)||seed<0||seed>2147483647||!Number.isInteger(featureSize)||featureSize<1||featureSize>5||
      relief<25||relief>150||!TERRAIN_RESOLUTIONS.includes(values.resolution)||!WIZARD_SURFACES.includes(values.surface))
    throw Error('Invalid terrain wizard settings');
  return {profile:profile.id,seed,featureSize,relief,resolution:values.resolution,surface:values.surface};
}
const point=(x,y)=>({x,y});
const wire=(from,output,to,input)=>({from:{node:from,output},to:{node:to,input}});

/** The same recipe drives preview, review and the final editable graph. */
export function wizardRecipe(values,preview=false) {
  const s=normalizeWizardSettings(values), p=profileFor(s.profile);
  const resolution=preview?Math.min(s.resolution,WIZARD_PREVIEW_RESOLUTION):s.resolution;
  const nodes=[], connections=[];
  const add=(type,params={},source=null)=>{
    const id='wizard-'+nodes.length;
    nodes.push({id,type,parameters:templateNodeParameters(type,params,resolution)});
    if(source) connections.push(wire(source,'heightmap',id,'heightmap'));
    return id;
  };
  const scale=[6,4.5,3.2,2.4,1.7][s.featureSize-1];
  let height;
  if(s.profile==='mountains') height=add('ridged-mountains',{resolutionMode:'Custom',seed:s.seed,scale:scale*1.35,octaves:5,roughness:.52});
  else if(s.profile==='dunes') height=add('dunes',{seed:s.seed,frequency:Math.round(scale*4),direction:35,asymmetry:.5,irregularity:.28});
  else if(s.profile==='islands') height=add('island-archipelago',{seed:s.seed,count:[9,6,4,2,1][s.featureSize-1],coverage:.62,coastRoughness:.35,relief:.7,seaLevel:.42});
  else if(s.profile==='plateaus') height=add('mesa',{seed:s.seed,count:[8,5,3,2,1][s.featureSize-1],radius:[.18,.24,.3,.38,.48][s.featureSize-1],height:.82,plateau:.55,steepness:.75,irregularity:.3});
  else height=add('noise',{seed:s.seed,scale,octaves:s.profile==='hills'||s.profile==='sites'?3:4,roughness:s.profile==='sites'?.35:s.profile==='hills'?.4:.52});
  const heightScale=p.relief*s.relief/100, pivot=s.profile==='islands'?.42:.5;
  height=add('transform',{scale:heightScale,offset:pivot*(1-heightScale)},height);
  if(s.profile==='river'){
    const bend=.1*Math.sin(s.seed*.013);
    height=add('river-path',{shape:'Smooth',width:5,shoulder:4,depth:.065,fall:.1,
      points:[point(.32,0),point(.44+bend,.24),point(.59,.5),point(.43-bend,.76),point(.56,1)]},height);
  }
  if(s.profile==='sites') height=add('settlement',{seed:s.seed,count:8,width:12,length:10,spacing:3,transition:2,maxSlope:30,heightSpan:40,
    points:[point(.12,.12),point(.88,.12),point(.88,.88),point(.12,.88)]},height);
  if(s.profile==='blocks') height=add('voxel-terrain',{blockSize:Math.max(1,Math.round(resolution*[.025,.035,.047,.065,.09][s.featureSize-1])),levels:10},height);
  if(s.surface!=='Terrain only'){
    height=add('stylized-material',{...styles[s.surface],style:s.surface,palette:p.palette},height);
  }
  const outputs=[{id:'heightmap',label:'Heightmap',from:{node:height,output:'heightmap'}}];
  const terminal={type:'terrain-output-simple',inputs:{heightmap:'heightmap'}};
  const group={id:'hannes-wizard-draft',name:p.name,nodes,connections,inputs:[],outputs};
  // Keep the wizard transient; no library entry is persisted.
  const entry=makeLibraryEntry(group.id,[group],{name:p.name,description:p.description});
  delete entry.libraryId; delete entry.revision; delete entry.createdAt; delete entry.updatedAt;
  entry.templateTerminal=terminal;
  validateLibraryEntry(entry);
  const root=entry.groups[0], end=templateTerminal(entry,root,'wizard-output',b=>b.from);
  return {entry,graph:{nodes:[...root.nodes,end.node],connections:[...root.connections,...end.connections]},outputNodeId:end.node.id,resolution,settings:s};
}
export function evaluateWizard(values) {
  const recipe=wizardRecipe(values,true);
  const {result}=evaluateGraph(recipe.graph,{outputNodeId:recipe.outputNodeId});
  if(!result||!result.data.every(Number.isFinite)) throw Error('No terrain preview could be calculated.');
  return {...recipe,result};
}
export function wizardNodeNames(recipe) {
  return recipe.graph.nodes.map(n=>getOperation(n.type).label);
}
// Actual calculated samples, with a top-down hillshade. Material colors use evaluated
// layer weights, not a second generator. This is a draft preview, not the live 3D View.
const terrainPalette=[[31,64,76],[63,103,73],[110,125,79],[148,135,110],[227,232,224]];
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
export function wizardPreviewPixels(result) {
  const {width:w,height:h,data,metadata={}}=result;
  const pixels=new Uint8ClampedArray(w*h*4);
  const stops=metadata.materialLayers, maps=metadata.materialWeightMaps;
  const colors=stops?.map(s=>rgb(s.color));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,v=clamp(data[i],0,1);
    let color;
    if(colors?.length){
      const weights=maps?colors.map((_,k)=>maps[k][i]/255):materialWeights(v,stops);
      color=[0,1,2].map(c=>colors.reduce((sum,col,k)=>sum+col[c]*weights[k],0));
    }else{
      const k=Math.min(3,Math.floor(v*4)),t=v*4-k;
      color=terrainPalette[k].map((c,j)=>c*(1-t)+terrainPalette[k+1][j]*t);
    }
    const dx=(data[y*w+Math.min(w-1,x+1)]-data[y*w+Math.max(0,x-1)])*w*.2;
    const dy=(data[Math.min(h-1,y+1)*w+x]-data[Math.max(0,y-1)*w+x])*h*.2;
    const lighting=clamp((.72+.48*dx+.62*dy)/Math.hypot(1,dx,dy)+.28,.35,1.35);
    pixels.set([...color.map(c=>c*lighting),255],i*4);
  }
  return pixels;
}
