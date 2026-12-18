import { confirmAssetOverwrite } from './confirm-asset-overwrite.js';
import { addWindowClose } from '../../shared/dialogs/window-close.js';
import { pbrChannels } from '../pbr-asset.js';
import { renderAssets } from '../asset-ui.js';
const el = (tag, text) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  return e;
};
export async function editPbr(db, previous = null, draft = null) {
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
  const refresh = () => {
    for (const [key, row] of rows) {
      row.select.classList.toggle('active', key === active);
      row.select.textContent = `${key.toUpperCase()} — ${images.find(a => a.id === channels[key])?.name || (channels[key] ? 'Missing image' : 'Not assigned')}`;
    }
    for (const card of browser.querySelectorAll('[data-asset-id]')) card.classList.toggle('assigned', card.dataset.assetId === channels[active]);
  };
  for (const key of pbrChannels) {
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
    rows.set(key, { select });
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
  const cancel = el('button', 'Cancel'), save = el('button', 'Save PBR Asset');
  cancel.type = 'button';
  save.type = 'submit';
  cancel.onclick = () => dialog.close();
  const actions = el('footer');
  actions.className = 'hannes-dialog-actions';
  save.className = 'hannes-action-primary';
  actions.append(cancel, save);
  form.append(layout, status, actions);
  dialog.append(el('h2', 'PBR Asset Editor'), form);
  addWindowClose(dialog.querySelector('h2'), cancel);
  document.body.append(dialog);
  dialog.showModal();
  refresh();
  return new Promise(resolve => {
    let result = false, busy = false;
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(result);
    }, { once: true });
    dialog.addEventListener('cancel', e => {
      if (busy) e.preventDefault();
    });
    dialog.addEventListener('keydown', e => e.stopPropagation());
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      save.disabled = cancel.disabled = true;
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
        save.disabled = cancel.disabled = false;
      }
    };
    void renderAssets(browser, '', {      
compact: true, selectionOnly: true, selectedId: () => channels[active], captureSelection: () => {
        const key = active;
        return record => {
          channels[key] = record.id;
          refresh();
        };
      }    
}).catch(e => {
      status.textContent = e.message;
    });
  });
}
