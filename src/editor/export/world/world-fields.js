import { exportField } from '../dialogs/export-field.js';
import { TERRAIN_CHUNK_GRIDS } from '../../../shared/terrain-chunk-grids.js';
import { chunkTextureControl } from '../godot/chunk-texture-control.js';
import { normalizeWorldOptions } from './world-options.js';

// One field contract for the main Settings tab and one-off World ZIP export.
export function renderWorldFields(content, initial={}, {settings=false,heightInput=null,nodeId}={}) {
  const name=document.createElement('input');
  name.type='text';name.maxLength=80;
  const size=document.createElement('input');
  Object.assign(size,{type:'number',min:'2',max:'1000',step:'any',required:true});
  size.title='Side length of the square terrain. Larger sides also increase the relief at the same height percentage.';
  const layout=document.createElement('select');
  for(const grid of TERRAIN_CHUNK_GRIDS) {
    const option=document.createElement('option');
    option.value=String(grid);
    option.textContent=grid===1?'Single mesh':`Chunked terrain — ${grid} × ${grid}`;
    layout.append(option);
  }
  const texture=chunkTextureControl(layout,nodeId);
  const water=document.createElement('input');water.type='checkbox';
  const level=document.createElement('input');
  Object.assign(level,{type:'number',min:'0',max:'1',step:'any',required:true});
  water.addEventListener('change',()=>{level.disabled=!water.checked;});
  const trees=document.createElement('input');trees.type='checkbox';
  trees.title='Used only without a connected Vegetation node. Authored water bodies are included automatically.';
  const field=(caption,control)=>{
    const label=exportField(caption,control);
    if(settings)label.className='game-world-field';
    return label;
  };
  const check=(caption,control)=>{
    if(settings)return field(caption,control);
    const row=document.createElement('label');row.className='hannes-export-check';
    row.append(control,document.createTextNode(' '+caption));return row;
  };
  content.append(field('World name',name),field('Terrain size (m)',size));
  if(heightInput)content.append(field('Terrain height (%)',heightInput));
  content.append(field('Mesh layout',layout),field('Texture resolution',texture.select),texture.hint,
    check('Include horizontal water level',water),field('Water level (0–1)',level),check('Generate trees',trees));
  const reset=(options)=>{
    const v=normalizeWorldOptions(options);
    name.value=v.name;size.value=String(v.size);layout.value=String(v.chunkGrid);texture.select.value=String(v.textureResolution);texture.refresh();
    water.checked=v.waterLevel!==null;level.disabled=!water.checked;level.value=String(v.waterLevel??.3);
    trees.checked=v.trees;
  };
  const read=({report=true}={})=>{
    const valid=control=>report?control.reportValidity():control.checkValidity();
    if(!valid(size)||(water.checked&&!valid(level)))return null;
    if(!settings && !texture.refresh()){texture.select.focus();return null;}
    try{return normalizeWorldOptions({name:name.value.trim()||'World',size:Number(size.value),chunkGrid:Number(layout.value),textureResolution:texture.read(),
      waterLevel:water.checked?Number(level.value):null,trees:trees.checked});}catch{return null;}
  };
  reset(initial);
  return {read,reset};
}
