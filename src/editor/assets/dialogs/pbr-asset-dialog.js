import { protectNativeDraft } from '../../shared/dialogs/window-stack.js';
import { confirmAssetOverwrite } from './confirm-asset-overwrite.js';
import { addWindowClose } from '../../shared/dialogs/window-close.js';
import { pbrDisplayChannels, pbrChannelLabel } from '../pbr-channel-labels.js';
import { renderAssets } from '../asset-ui.js';
const el = (tag, text) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  return e;
};
export async function editPbr(db, previous = null, draft = null) {
  const launcher = document.activeElement;
  const images = (await db.list()).filter(a => a.kind === 'texture');
  const dialog = el('dialog');
  dialog.className = 'asset-detail pbr-editor';
  dialog.setAttribute('aria-label', 'PBR Asset Editor');
  const form = el('form'), layout = el('div'), fields = el('div'), browser = el('div');
  layout.className = 'pbr-layout';
  layout.append(fields, browser);
  const field = (label, value) => {
    const l = el('label', label), i = el('input');
    i.value = value || '';
    l.append(i);
    fields.append(l);
    return i;
  };
  const name = field('Material name', (previous || draft)?.name);
  name.required = true;
  const category = field('Category', previous?.category), tags = field('Tags (comma separated)', previous?.tags?.join(', '));
  const channels = { ...(previous || draft)?.channels };
  let active = 'albedo';
  const rows = new Map();
  const imageIds = new Set(images.map(image => image.id));
  const canSave = () => name.value.trim() && Object.values(channels).some(id => imageIds.has(id)) && Object.values(channels).every(id => imageIds.has(id));
  let busy = false;
  const refresh = () => {
    for (const [key, row] of rows) {
      row.select.classList.toggle('active', key === active);
      row.clear.disabled = busy || !channels[key];
      row.select.disabled = busy;
      row.select.setAttribute('aria-pressed', String(key === active));
      row.select.textContent = `${pbrChannelLabel(key)} — ${images.find(a => a.id === channels[key])?.name || (channels[key] ? 'Missing image' : 'Not assigned')}`;
    }
    save.disabled = busy || !canSave();
    for (const card of browser.querySelectorAll('[data-asset-id]')) card.classList.toggle('assigned', card.dataset.assetId === channels[active]);
  };
  for (const key of pbrDisplayChannels) {
    const row = el('div'), select = el('button'), clear = el('button', 'Clear');
    row.className = 'pbr-channel';
    select.type = clear.type = 'button';
    select.onclick = () => {
      active = key;
      refresh();
    };
    clear.onclick = () => {
      delete channels[key];
      refresh();
    };
    row.append(select, clear);
    fields.append(row);
    rows.set(key, { select, clear });
  }
  const convention = el('select');
  convention.add(new Option('OpenGL normal (+Y)', 'opengl'));
  convention.add(new Option('DirectX normal (-Y)', 'directx'));
  convention.value = (previous || draft)?.normalConvention || 'opengl';
  fields.append(convention);
  const studioNote = el('p', 'Material Studio can use Albedo, Normal, Roughness, Metallic, Height and Ambient Occlusion.');
  studioNote.className = 'hint';
  fields.append(studioNote);
  const status = el('p');
  status.setAttribute('role', 'status');
  status.textContent = draft?.warnings?.join(' · ') || '';
  const cancel = el('button', 'Cancel'), save = el('button', 'Save PBR Set');
  cancel.type = 'button';
  save.type = 'submit';
  const snapshot = () => JSON.stringify([name.value, category.value, tags.value, channels, convention.value]);
  const baseline = snapshot();
  cancel.onclick = protectNativeDraft(dialog, () => snapshot() !== baseline || (!previous && !!draft), {busy:()=>busy, launcher});
  const actions = el('footer');
  actions.className = 'hannes-dialog-actions';
  save.className = 'hannes-action-primary';
  actions.append(cancel, save);
  form.append(layout, status, actions);
  dialog.append(el('h2', 'PBR Asset Editor'), form);
  addWindowClose(dialog.querySelector('h2'), cancel);
  document.body.append(dialog);
  dialog.showModal();
  name.addEventListener('input', refresh);
  refresh();
  return new Promise(resolve => {
    let result = false;
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(result);
    }, { once: true });
    dialog.addEventListener('keydown', e => e.stopPropagation());
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy || !canSave()) return;
      busy = true;
      cancel.disabled = true;
      refresh();
      try {
        let target = previous;
        if (!target) {
          const decision = await confirmAssetOverwrite(db, 'pbr', name.value);
          if (decision.cancelled) { status.textContent = 'Overwrite cancelled.'; return; }
          target = decision.previous;
        }
        const r = await db.savePbr({ name: name.value, category: category.value, tags: tags.value, channels, normalConvention: convention.value }, target, {uniqueName:true});
        if (r.error) throw Error(r.error);
        result = r.asset;
        dialog.close();
      } catch (err) {
        status.textContent = err.message;
      } finally {
        busy = false;
        cancel.disabled = false;
        refresh();
      }
    };
    void renderAssets(browser, '', {      
compact: true, selectionOnly: true, selectedId: () => channels[active], captureSelection: () => {
        const key = active;
        return record => {
          if (busy) return;
          channels[key] = record.id;
          refresh();
        };
      }    
}).catch(e => {
      status.textContent = e.message;
    });
  });
}
