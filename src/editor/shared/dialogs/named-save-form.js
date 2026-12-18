// Named Library saves use a visible form, never a second name prompt.
// This object is retained across studio redraws, including its draft name.
export function createNamedSaveForm({ name, label = 'Name', accessibleLabel = label,
  maxLength = 64, allowOverwrite = false, description = undefined, saveLabel = 'Save', loadLabel = 'Load', onSave, onLoad }) {
  const form = document.createElement('form');
  form.className = 'named-save-form';
  const field = (caption, control) => {
    const row = document.createElement('label');
    row.className = 'named-save-field';
    if (control.matches('textarea')) row.classList.add('named-save-multiline');
    const text = document.createElement('span'); text.textContent = caption;
    row.append(text, control); form.append(row);
  };
  const input = document.createElement('input');
  input.type = 'text'; input.required = true; input.maxLength = maxLength;
  input.value = name ?? ''; input.setAttribute('aria-label', accessibleLabel);
  field(label, input);
  let desc;
  if (description !== undefined) {
    desc = document.createElement('textarea'); desc.rows = 2; desc.maxLength = 500;
    desc.value = description; desc.setAttribute('aria-label', 'Script description');
    field('Description', desc);
  }
  const load = document.createElement('button'); load.type = 'button'; load.textContent = loadLabel; load.title = 'Load a named entry from the Library.';
  const save = document.createElement('button'); save.type = 'submit'; save.textContent = saveLabel;
  save.title = allowOverwrite ? 'Save a named Library entry. Confirm before overwriting an existing entry.' : 'Save a new named Library entry. Existing entries are not overwritten.';
  const controls = document.createElement('div'); controls.className = 'named-save-actions';
  if (onLoad) controls.append(load);
  controls.append(save);
  const status = document.createElement('output'); status.className = 'named-save-status';
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  form.append(controls, status);
  let busy = false, available = true;
  const setStatus = (message = '', error = false) => {
    status.textContent = message; status.classList.toggle('is-error', error);
  };
  const sync = () => {
    input.disabled = busy; if (desc) desc.disabled = busy;
    load.disabled = busy; save.disabled = busy || !available || !input.value.trim() || input.value.trim().length > maxLength;
  };
  input.addEventListener('input', () => { setStatus(); sync(); });
  if (desc) desc.addEventListener('input', () => setStatus());
  load.onclick = () => { if (!busy) onLoad?.(); };
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy || save.disabled) return;
    const values = { name: input.value.trim(), description: desc?.value.trim() ?? '' };
    busy = true; sync(); setStatus('Saving…');
    try { setStatus(await onSave(values) || 'Saved to Library.'); }
    catch (error) { setStatus(error.message || 'Save failed.', true); }
    finally { busy = false; sync(); }
  };
  sync();
  return { form, input, setAvailable(value) { available = value; sync(); },
    setValues(values) { input.value = values.name ?? ''; if (desc) desc.value = values.description ?? ''; setStatus(); sync(); }, setStatus };
}
