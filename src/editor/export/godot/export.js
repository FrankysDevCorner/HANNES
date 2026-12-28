import { getProjectSettings } from '../../project/project-actions.js';
import { TERRAIN_CHUNK_GRIDS, terrainGlb, terrainMeshLayout } from './glb.js';
import { dispatchEvaluation } from '../../evaluation/evaluate.js';
import { visibleGraph } from '../../groups/group-navigation.js';
import { setMessage } from '../../graph/model.js';
import { exportField } from '../dialogs/export-field.js';
import { downloadBytes } from '../shared/download.js';
import { pbrExportImage, resizePbrExportImage } from '../materials/pbr-export-maps.js';
import { materialExportData } from '../materials/material-export.js';
import { sampleExportTexture } from '../materials/material-texture-sampling.js';
import { godotChunkTextures } from './chunk-textures.js';
import { chunkTextureControl } from './chunk-texture-control.js';
import { rgbaPngBytes, decodeMaterialTexture } from '../materials/texture-encoding.js';

export async function godotImages(terrain) {
  const { width, height, metadata = {} } = terrain, stops = metadata.materialLayers;
  let bundle;
  if (stops?.length) {
    const keys = ['texture', 'roughnessMap', 'metallicMap', 'normalMap', 'aoMap'];
    const decoded = await Promise.all(stops.map(async stop => Object.fromEntries(await Promise.all(keys.map(async key => [key, await decodeMaterialTexture(stop, key)])))));
    const sample = (stop, u, v, key) => {
      const pixels = decoded[stops.indexOf(stop)]?.[key];
      return pixels ? sampleExportTexture(pixels, stop, u, v) : null;
    };
    bundle = materialExportData(terrain, (s, u, v) => sample(s, u, v, 'texture'), { sampleChannel: sample });
  }
  const images = {};
  for (const [key, fallback] of [['albedo', bundle?.colors], ['normal', bundle?.normal]]) {
    const map = pbrExportImage(terrain, key);
    if (map) images[key] = await rgbaPngBytes(map.width, map.height, map.rgba);
    else if (fallback) images[key] = await rgbaPngBytes(width, height, fallback);
  }
  const rough = pbrExportImage(terrain, 'roughness'), metal = pbrExportImage(terrain, 'metallic');
  const r = rough ? resizePbrExportImage(rough, width, height) : bundle?.roughness;
  const m = metal ? resizePbrExportImage(metal, width, height) : bundle?.metallic;
  if (r || m) {
    const packed = new Uint8Array(width * height * 4);
    for (let i = 0; i < packed.length; i += 4) {
      packed[i] = 255;
      packed[i + 1] = r?.[i] ?? 255;
      packed[i + 2] = m?.[i] ?? 0;
      packed[i + 3] = 255;
    }
    images.metallicRoughness = await rgbaPngBytes(width, height, packed);
  }
  return images;
}
export async function godotTextureOptions(terrain, options, onProgress=()=>{}) {
  if(!options.textureResolution)return {images:await godotImages(terrain)};
  const chunkTextures=await godotChunkTextures(terrain,options,{onProgress});
  // No authored maps is a legitimate untextured export.
  return chunkTextures?{chunkTextures}:{images:{}};
}
export function textureSummary(options,chunkTextures) {
  if(!options.textureResolution)return '';
  return chunkTextures ? `${chunkTextures.resolution} px per chunk.` : 'No surface maps. Texture resolution had no effect.';
}
export function renderGodotExport({ nodeId, content, submit, close }) {
  const graph = visibleGraph();
  const info = document.createElement('p');
  const settings = getProjectSettings();
  info.textContent = `Export a terrain mesh with embedded materials. Terrain height follows 3D View (${settings.terrainHeightPercent}%). Size scales both width and height for this GLB only.`;
  const name = document.createElement('input');
  name.value = 'Terrain';
  name.maxLength = 80;
  const size = document.createElement('input');
  size.type = 'number';
  size.min = '0.1';
  size.max = '100000';
  size.step = 'any';
  size.value = String(settings.gameWorld.size);
  const meshLayout = document.createElement('select');
  for (const grid of TERRAIN_CHUNK_GRIDS) {
    const option = document.createElement('option');
    option.value = String(grid);
    option.textContent = grid === 1 ? 'Single mesh' : `Chunked terrain — ${grid} × ${grid} (${grid * grid} meshes)`;
    meshLayout.append(option);
  }
  const layoutHint = document.createElement('p');
  layoutHint.hidden = true;
  layoutHint.textContent = 'Chunks can use Godot LOD and culling independently. More chunks can increase draw calls. Very small meshes use fewer chunks. Mesh geometry remains capped at 1024 × 1024 cells.';
  meshLayout.addEventListener('change', () => { layoutHint.hidden = meshLayout.value === '1'; });
  const texture=chunkTextureControl(meshLayout,nodeId);
  texture.select.value="0";texture.refresh();
  const collision = document.createElement('input');
  collision.type = 'checkbox';
  collision.checked = true;
  const row = document.createElement('label');
  row.className = 'hannes-export-check';
  row.append(collision, document.createTextNode(' Generate static collision'));
  content.append(info, exportField('File name', name), exportField('Terrain size (m)', size), exportField('Mesh layout', meshLayout), layoutHint, exportField('Texture resolution', texture.select), texture.hint, row);
  submit.onclick = () => {
    if (!size.reportValidity() || !Number(size.value)) return;
    if(!texture.refresh()){texture.select.focus();return;}
    const options = { size: Number(size.value), collision: collision.checked, chunkGrid: Number(meshLayout.value), textureResolution:texture.read(), amplitude: settings.terrainHeightPercent / 100 };
    const stem = name.value.trim().replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Terrain';
    close();
    setMessage('Preparing Godot export');
    dispatchEvaluation([{ key: 'godot-export', phase: 'Godot export', graph, outputNodeId: nodeId }], async results => {
      try {
        const result = results.find(r => r.key === 'godot-export');
        if (!result?.result) throw new Error(result?.error ?? 'No terrain produced');
        const terrain = result.result;
        const textures=await godotTextureOptions(terrain,options,step=>setMessage(step));
        const bytes = terrainGlb(terrain, { ...options, ...textures });
        downloadBytes(bytes, `${stem}.glb`, 'model/gltf-binary');
        const { columns, rows } = terrainMeshLayout(terrain, options.chunkGrid);
        const summary=options.chunkGrid === 1 ? 'Godot GLB exported.' :
          `Godot GLB exported (${columns} × ${rows}, ${columns * rows} terrain meshes).`;
        setMessage([summary,textureSummary(options,textures.chunkTextures)].filter(Boolean).join(" "));
      } catch (error) {
        setMessage(`Godot export failed: ${error.message}`, true);
      }
    });
  };
}
