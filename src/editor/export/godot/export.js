import { addWindowClose } from '../../shared/dialogs/window-close.js';
import { TERRAIN_CHUNK_GRIDS, terrainGlb, terrainMeshLayout } from './glb.js';
import { dispatchEvaluation } from '../../evaluation/evaluate.js';
import { visibleGraph } from '../../groups/group-navigation.js';
import { setMessage } from '../../graph/model.js';
import { exportField } from '../dialogs/export-field.js';
import { downloadBytes } from '../shared/download.js';
import { pbrExportImage, resizePbrExportImage } from '../materials/pbr-export-maps.js';
import { materialExportData } from '../materials/material-export.js';
import { sampleExportTexture } from '../materials/material-texture-sampling.js';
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
export function openGodotExportDialog(nodeId) {
  const graph = visibleGraph();
  const overlay = document.createElement('div');
  overlay.className = 'hannes-export-overlay';
  const panel = document.createElement('section');
  panel.className = 'hannes-export-dialog';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Export for Godot');
  const title = document.createElement('h2');
  title.textContent = 'Export for Godot';
  const info = document.createElement('p');
  info.textContent = 'Export a static terrain mesh with embedded materials as GLB. Copy the file into your Godot project and instantiate the imported scene. No plugin required.';
  const name = document.createElement('input');
  name.value = 'Terrain';
  name.maxLength = 80;
  const size = document.createElement('input');
  size.type = 'number';
  size.min = '0.1';
  size.max = '100000';
  size.step = 'any';
  size.value = '100';
  const meshLayout = document.createElement('select');
  for (const grid of TERRAIN_CHUNK_GRIDS) {
    const option = document.createElement('option');
    option.value = String(grid);
    option.textContent = grid === 1 ? 'Single mesh' : `Chunked terrain — ${grid} × ${grid} (${grid * grid} meshes)`;
    meshLayout.append(option);
  }
  const layoutHint = document.createElement('p');
  layoutHint.hidden = true;
  layoutHint.textContent = 'Chunks can use Godot LOD and culling independently. Very small meshes use fewer chunks.';
  meshLayout.addEventListener('change', () => { layoutHint.hidden = meshLayout.value === '1'; });
  const collision = document.createElement('input');
  collision.type = 'checkbox';
  collision.checked = true;
  const row = document.createElement('label');
  row.className = 'hannes-export-check';
  row.append(collision, document.createTextNode(' Generate static collision'));
  const buttons = document.createElement('div');
  buttons.className = 'hannes-export-buttons';
  const cancel = document.createElement('button');
  cancel.textContent = 'Cancel';
  const submit = document.createElement('button');
  submit.textContent = 'Export GLB';
  submit.className = 'hannes-action-primary';
  buttons.append(cancel, submit);
  const content = document.createElement("div");
  content.className = "hannes-export-body";
  content.append(info, exportField('File name', name), exportField('Terrain size (meters)', size), exportField('Mesh layout', meshLayout), layoutHint, row);
  panel.append(title, content, buttons);
  overlay.append(panel);
  document.body.append(overlay);
  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  };
  const onKey = e => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  cancel.onclick = close;
  addWindowClose(title, cancel);
  overlay.onclick = e => {
    if (e.target === overlay) close();
  };
  submit.onclick = () => {
    if (!size.reportValidity() || !Number(size.value)) return;
    const options = { size: Number(size.value), collision: collision.checked, chunkGrid: Number(meshLayout.value), amplitude: Number(document.getElementById('amplitude')?.value ?? 1) };
    const stem = name.value.trim().replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Terrain';
    close();
    setMessage('Preparing Godot export');
    dispatchEvaluation([{ key: 'godot-export', phase: 'Godot export', graph, outputNodeId: nodeId }], async results => {
      try {
        const result = results.find(r => r.key === 'godot-export');
        if (!result?.result) throw new Error(result?.error ?? 'No terrain produced');
        const terrain = result.result;
        const bytes = terrainGlb(terrain, { ...options, images: await godotImages(terrain) });
        downloadBytes(bytes, `${stem}.glb`, 'model/gltf-binary');
        const { columns, rows } = terrainMeshLayout(terrain, options.chunkGrid);
        setMessage(options.chunkGrid === 1 ? 'Godot GLB exported.' :
          `Godot GLB exported (${columns} × ${rows}, ${columns * rows} terrain meshes).`);
      } catch (error) {
        setMessage(`Godot export failed: ${error.message}`, true);
      }
    });
  };
  name.focus();
}
