import { protectNativeDraft } from '../shared/dialogs/window-stack.js';
import { confirmAssetOverwrite } from './dialogs/confirm-asset-overwrite.js';
import { texturePresets, textureResolutions, generatedChannels, normalizeTextureSettings } from '../../engine/textures/texture-generator.js';
import { openAssetStore, prepareTexture } from './asset-store.js';
import { makeThumbnail } from './asset-visual.js';
import { pbrDisplayChannels, pbrChannelLabel } from './pbr-channel-labels.js';
import { addWindowClose } from '../shared/dialogs/window-close.js';

const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const button = (text, action) => {
  const b = el('button', text);
  b.type = 'button'; b.onclick = action; return b;
};
const select = entries => {
  const node = el('select');
  for (const [value, label] of entries) {
    const option = el('option', label); option.value = value; node.append(option);
  }
  return node;
};
const encode = async (result, key, name, category, tags) => {
  const canvas = el('canvas');
  canvas.width = canvas.height = result.size;
  canvas.getContext('2d').putImageData(new ImageData(result.maps[key], result.size), 0, 0);
  const blob = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(Error('PNG encoding failed.')), 'image/png'));
  canvas.width = canvas.height = 1;
  const asset = await prepareTexture(new File([blob], name + '.png', { type: 'image/png' }));
  asset.category = category; asset.tags = tags;
  try { asset.thumbnail = await makeThumbnail(asset.blob); } catch { /* Optional thumbnail. */ }
  return asset;
};
export function showTextureGenerator() {
  const launcher = document.activeElement;
  const dialog = el('dialog', '', 'asset-detail texture-generator');
  dialog.setAttribute('aria-label', 'Texture Generator');
  const title = el('h2', 'Texture Generator');
  const layout = el('div', '', 'texture-generator-layout');
  const preview = el('section', '', 'texture-generator-preview');
  const controls = el('section', '', 'texture-generator-controls');
  const toolbar = el('div', '', 'texture-generator-toolbar');
  const channel = select(pbrDisplayChannels.map(key => [key, pbrChannelLabel(key)]));
  channel.setAttribute('aria-label', 'Preview channel');
  const tiling = select([['1', 'Single tile'], ['3', '3 × 3 tiles']]);
  tiling.value = '3';
  tiling.setAttribute('aria-label', 'Preview tiling');
  toolbar.append(channel, tiling);
  const canvas = el('canvas');
  canvas.setAttribute('aria-label', 'Generated texture preview');
  const caption = el('p', '', 'texture-generator-caption');
  preview.append(toolbar, canvas, caption);

  function field(text, input, reset) {
    const row = el('div', '', 'texture-generator-field');
    const label = el('span', text, 'texture-generator-label');
    if (input.matches('input,select')) input.setAttribute('aria-label', text);
    const resetButton = button('↺', reset);
    resetButton.className = 'property-reset';
    resetButton.setAttribute('aria-label', 'Reset ' + text);
    resetButton.title = 'Reset ' + text + ' to default';
    row.append(label, input, resetButton);
    controls.append(row);
    return { label, resetButton };
  }
  const type = select(Object.entries(texturePresets).map(([key, p]) => [key, p.label]));
  field('Material', type, () => { type.value = 'sand'; applyMaterialPreset(); });
  const name = el('input');
  name.type = 'text';
  name.value = 'Sand 42';
  name.maxLength = 100;
  field('Name', name, () => { customName = false; updateName(); commit(); refreshReady(); });
  const resolution = select(textureResolutions.map(n => [String(n), n + ' × ' + n]));
  resolution.value = '1024';
  field('Resolution', resolution, () => { resolution.value = '1024'; outputChanged(); });
  const seed = el('input');
  seed.type = 'number';
  seed.min = '0'; seed.max = '4294967295'; seed.step = '1'; seed.value = '42';
  const seedRow = el('div', '', 'texture-generator-seed');
  const randomize = button('Randomize', () => {
    seed.value = String(crypto.getRandomValues(new Uint32Array(1))[0]);
    updateName(); commit(); schedule();
  });
  seedRow.append(seed, randomize);
  field('Seed', seedRow, () => { seed.value = '42'; updateName(); commit(); schedule(); });
  seed.setAttribute('aria-label', 'Seed');
  const color = el('input');
  color.type = 'color'; color.value = texturePresets.sand.color;
  field('Base color', color, () => {
    color.value = texturePresets[type.value].color; commit(); schedule();
  });

  function slider(text, min, max, initial, defaultValue) {
    const input = el('input');
    input.type = 'range'; input.min = min; input.max = max;
    input.step = '0.05'; input.value = initial;
    input.setAttribute('aria-label', text);
    const number = el('input');
    number.type = 'number'; number.min = min; number.max = max;
    number.step = 'any'; number.value = String(initial);
    number.setAttribute('aria-label', text + ' value');
    const box = el('div', '', 'texture-generator-range');
    box.append(input, number);
    const setValue = value => { number.value = String(value); input.value = String(value); };
    const { label, resetButton } = field(text, box, () => {
      setValue(defaultValue()); commit(); schedule();
    });
    input.oninput = () => { number.value = input.value; schedule(); };
    input.onchange = () => { commit(); };
    number.oninput = () => {
      if (number.value !== '' && number.validity.valid) {
        input.value = number.value;
        schedule();
      } else {
        stop(); previewReady = false; ready();
        status.textContent = 'Enter a value between ' + min + ' and ' + max + '.';
      }
    };
    number.onchange = () => {
      if (number.value === '' || !number.validity.valid) number.value = input.value;
      commit(); schedule();
    };
    return {
      input, number, setValue,
      setLabel: text => {
        label.textContent = text;
        input.setAttribute('aria-label', text);
        number.setAttribute('aria-label', text + ' value');
        resetButton.setAttribute('aria-label', 'Reset ' + text);
        resetButton.title = 'Reset ' + text + ' to default';
      }
    };
  }
  const scale = slider('Detail scale', '0.5', '2', '1', () => 1);
  const variation = slider('Variation', '0', '1', '0.45', () => 0.45);
  const detail = slider(texturePresets.sand.detailLabel, '0', '1', texturePresets.sand.detail, () => texturePresets[type.value].detail);
  const metallic = slider('Metallic', '0', '1', '0', () => 0);
  const aoStrength = slider('AO strength', '0', '1', '0.65', () => 0.65);
  const status = el('p', 'Generating preview…', 'texture-generator-status');
  status.setAttribute('role', 'status');
  const footer = el('footer', '', 'hannes-dialog-actions texture-generator-actions');
  const undo = button('Undo', () => undoEdit());
  undo.className = 'texture-generator-undo';
  undo.title = 'Undo the last settings edit (saved Library assets are not removed)';
  const close = button('Close', () => dismiss());
  const saveTexture = button('Save Texture', () => void save(false));
  const savePbr = button('Save PBR Set', () => void save(true));
  savePbr.classList.add('hannes-action-primary');
  footer.append(undo, close, saveTexture, savePbr);
  layout.append(preview, controls);
  dialog.append(title, layout, status, footer);
  addWindowClose(title, close);

  let worker, timer, result, saving = false, disposed = false, customName = false, previewReady = false;
  const history = [], savedSignatures = new Set();
  const settings = () => normalizeTextureSettings({
    type:type.value, seed:seed.valueAsNumber, resolution:Number(resolution.value),
    color:color.value, scale:scale.number.valueAsNumber, variation:variation.number.valueAsNumber, detail:detail.number.valueAsNumber, metallic:metallic.number.valueAsNumber, aoStrength:aoStrength.number.valueAsNumber
  });
  const snapshot = () => ({
    type:type.value, name:name.value, customName, resolution:resolution.value, seed:seed.value,
    color:color.value, scale:scale.number.value, variation:variation.number.value, detail:detail.number.value, metallic:metallic.number.value, aoStrength:aoStrength.number.value
  });
  let committed = snapshot();
  let baseline = JSON.stringify(committed);
  const signature = (pbr, values = settings(), label = name.value.trim()) =>
    JSON.stringify([pbr, label, values]);
  function updateName() {
    if (!customName) name.value = texturePresets[type.value].label + ' ' + seed.value;
  }
  function commit() {
    const next = snapshot();
    if (JSON.stringify(next) !== JSON.stringify(committed)) {
      history.push(committed);
      if (history.length > 50) history.shift();
      committed = next;
    }
    ready();
  }
  function undoEdit() {
    if (saving || disposed) return;
    commit(); // Include an edit that has not yet lost focus.
    const previous = history.pop();
    if (!previous) return;
    type.value = previous.type; name.value = previous.name; customName = previous.customName;
    resolution.value = previous.resolution; seed.value = previous.seed; color.value = previous.color;
    scale.setValue(previous.scale); variation.setValue(previous.variation); detail.setValue(previous.detail); metallic.setValue(previous.metallic); aoStrength.setValue(previous.aoStrength);
    detail.setLabel(texturePresets[type.value].detailLabel);
    committed = snapshot();
    schedule();
  }
  function stop() {
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
  }
  function run(values, done, failed) {
    stop();
    worker = new Worker(new URL('./texture-generator-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { stop(); data.error ? failed(Error(data.error)) : done(data); };
    worker.onerror = event => { stop(); failed(Error(event.message || 'Texture worker failed.')); };
    worker.postMessage(values);
  }
  function draw() {
    if (!result) return;
    const tile = el('canvas'), n = result.size, count = Number(tiling.value);
    tile.width = tile.height = n;
    tile.getContext('2d').putImageData(new ImageData(result.maps[channel.value], n), 0, 0);
    canvas.width = canvas.height = n * count;
    const ctx = canvas.getContext('2d');
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) ctx.drawImage(tile, x * n, y * n);
    caption.textContent = 'Preview ' + n + ' px per tile · Output ' + resolution.value + ' px';
  }
  function ready() {
    undo.disabled = saving || (!history.length && JSON.stringify(snapshot()) === JSON.stringify(committed));
    let textureEnabled = false, pbrEnabled = false;
    if (previewReady && !saving && name.value.trim()) {
      try {
        textureEnabled = !savedSignatures.has(signature(false));
        pbrEnabled = !savedSignatures.has(signature(true));
      } catch { /* Invalid settings remain unsavable. */ }
    }
    saveTexture.disabled = !textureEnabled;
    savePbr.disabled = !pbrEnabled;
  }
  function refreshReady() {
    ready();
    if (previewReady && !saving) status.textContent = name.value.trim() ? 'Ready · Seamless in both directions' : 'Enter a texture name.';
  }
  function schedule() {
    if (disposed || saving) return;
    stop(); previewReady = false; ready();
    status.textContent = 'Generating preview…';
    timer = setTimeout(() => {
      try {
        run({ ...settings(), resolution:256 }, data => {
          result = data; draw(); previewReady = true; refreshReady();
        }, fail);
      } catch (error) { fail(error); }
    }, 140);
  }
  function fail(error) { status.textContent = error.message; }
  function busy(value) {
    saving = value;
    for (const n of [...controls.querySelectorAll('input,select,button'), channel, tiling, close]) n.disabled = value;
    ready();
  }
  async function save(pbr) {
    if (saving || disposed || !previewReady) return;
    let db;
    try {
      const values = settings(), label = name.value.trim(), key = signature(pbr, values, label);
      if (!label) throw Error('Enter a texture name.');
      if (savedSignatures.has(key)) return;
      commit();
      busy(true);
      db = await openAssetStore();
      let previous = null;
      if (pbr) {
        const decision = await confirmAssetOverwrite(db, 'pbr', label);
        if (decision.cancelled) { status.textContent = 'Overwrite cancelled.'; return; }
        previous = decision.previous;
      }
      status.textContent = 'Generating ' + values.resolution + ' × ' + values.resolution + ' maps…';
      const full = await new Promise((ok, reject) => run(values, ok, reject));
      const channels = pbr ? generatedChannels : ['albedo'], tags = ['generated', 'tileable', values.type], assets = [];
      for (const channel of channels) {
        status.textContent = 'Encoding ' + channel + '…';
        assets.push(await encode(full, channel, pbr ? label + ' - ' + channel : label, 'Generated', tags));
      }
      status.textContent = 'Saving to Library…';
      if (pbr) {
        const saved = await db.savePbrBundle({ name:label, category:'Generated', tags,
          channels:Object.fromEntries(channels.map((channel, i) => [channel, assets[i].id])), normalConvention:'opengl' }, assets, {uniqueName:true, previous});
        if (saved.error) throw Error(saved.error);
      } else if (!await db.add(assets[0])) {
        savedSignatures.add(key);
        baseline = JSON.stringify(snapshot());
        status.textContent = 'This texture is already in your Library.';
        return;
      }
      savedSignatures.add(key);
      baseline = JSON.stringify(snapshot());
      document.dispatchEvent(new CustomEvent('hannes-assets-changed', { detail:{ kind:pbr ? 'pbr' : 'texture', generated:true } }));
      status.textContent = (previous ? 'Overwritten “' : 'Saved “') + label + '” in Library. Change settings to generate another.';
    } catch (error) { fail(error); }
    finally { db?.close(); if (!disposed) busy(false); }
  }
  function applyMaterialPreset() {
    const preset = texturePresets[type.value];
    color.value = preset.color;
    detail.setValue(preset.detail);
    metallic.setValue(0); aoStrength.setValue(0.65);
    detail.setLabel(preset.detailLabel);
    updateName(); commit(); schedule();
  }
  function outputChanged() {
    commit();
    if (result) draw();
    refreshReady();
  }
  type.onchange = applyMaterialPreset;
  name.oninput = () => { customName = true; refreshReady(); };
  name.onchange = commit;
  seed.oninput = () => { updateName(); schedule(); };
  seed.onchange = commit;
  color.oninput = schedule;
  color.onchange = commit;
  resolution.onchange = outputChanged;
  channel.onchange = tiling.onchange = draw;
  dialog.addEventListener('keydown', e => e.stopPropagation());
  const dirty = () => {
    if (JSON.stringify(snapshot()) === baseline) return false;
    try { return !savedSignatures.has(signature(false)) && !savedSignatures.has(signature(true)); }
    catch { return true; }
  };
  const dismiss = protectNativeDraft(dialog, dirty, {busy:()=>saving, launcher});
  dialog.addEventListener('close', () => { disposed = true; stop(); dialog.remove(); }, { once:true });
  document.body.append(dialog);
  ready();
  dialog.showModal();
  schedule();
}
