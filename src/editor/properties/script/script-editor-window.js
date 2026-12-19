import { registerWindow, draftDismiss } from '../../shared/dialogs/window-stack.js';
import { createNamedSaveForm } from "../../shared/dialogs/named-save-form.js";
import { editorState } from '../../app/state.js';
import { nodeAt } from '../../graph/model.js';
import { commitGroupEdit } from '../../groups/boundary.js';
import { evaluate } from '../../evaluation/evaluate.js';
import { openScriptLibrary, saveScript } from '../../library/dialogs/library-dialog.js';
import { renderScriptControls } from './control-editor.js';
import { renderScriptInputs } from './input-editor.js';
import { renderScriptOutputs } from './output-editor.js';
import { scriptApi } from './script-examples.js';

export function openScriptEditor(node) {
  if (document.querySelector('.script-editor-overlay')) return;
  const groupId = editorState.activeGroupId;
  const launcher = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'material-studio-overlay script-editor-overlay';
  const dialog = document.createElement('section');
  dialog.className = 'material-studio-dialog script-editor-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Script Editor');
  const button = (label, action) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.onclick = action;
    return element;
  };
  const valid = () => editorState.activeGroupId === groupId && nodeAt(node.id) === node;
  const header = document.createElement('header');
  header.className = 'material-studio-header';
  const title = document.createElement('strong');
  title.textContent = 'Script Editor';
  const subtitle = document.createElement('span');
  subtitle.textContent = node.title || 'Script Node';
  const source = document.createElement('textarea');
  source.value = node.parameters.source ?? 'return height;';
  source.maxLength = 65536;
  source.spellcheck = false;
  source.setAttribute('aria-label', 'JavaScript source');
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  function applySource() {
    if (!valid()) { status.textContent = 'Script target changed. Reopen the editor.'; return false; }
    if (source.value !== node.parameters.source) {
      if (commitGroupEdit(() => { node.parameters.source = source.value; }) === false) {
        status.textContent = 'Script change rejected.';
        return false;
      }
      evaluate();
    }
    status.textContent = 'Source applied.';
    return true;
  }
  function close() {
    releaseWindow();
    overlay.remove();
    launcher?.focus?.();
  }
  const dirty = () => source.value !== (node.parameters.source ?? 'return height;');
  const dismissWindow = draftDismiss(dirty, close);
  let releaseWindow;
  const saveForm = createNamedSaveForm({name:node.title || 'My Script', accessibleLabel:'Script name', maxLength:80, description:'',
    onSave:values=>{ if (!valid()) throw Error('Script target changed. Reopen the editor.'); return saveScript(node, source.value, values); },
    onLoad:()=>{ if (valid()) openScriptLibrary(node, source, () => { status.textContent = 'Source loaded. Update Source to update terrain.'; },
      entry=>{saveForm.setValues({name:entry.title,description:entry.description});saveForm.setStatus(`Loaded “${entry.title}”.`);}); }
  });
  const dismiss = button('×', dismissWindow);
  dismiss.className = 'material-studio-close';
  dismiss.setAttribute('aria-label', 'Close Script Editor');
  header.append(title, subtitle, dismiss);
  const layout = document.createElement('div');
  layout.className = 'material-studio-layout script-editor-layout';
  const code = document.createElement('div');
  code.className = 'script-editor-code';
  const caption = document.createElement('strong');
  caption.textContent = 'JavaScript';
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Script API Reference';
  const api = document.createElement('p');
  api.style.whiteSpace = 'pre-line';
  api.textContent = scriptApi;
  details.append(summary, api);
  code.append(caption, source, details);
  const controls = document.createElement('div');
  controls.className = 'script-editor-settings';
  function refresh() {
    const scrollTop = controls.scrollTop;
    controls.replaceChildren();
    if (!valid()) { controls.textContent = 'Script target changed.'; return; }
    controls.append(saveForm.form);
    renderScriptControls(controls, node, refresh);
    renderScriptInputs(controls, node, refresh);
    renderScriptOutputs(controls, node, refresh);
    controls.scrollTop = scrollTop;
  }
  refresh();
  layout.append(code, controls);
  const footer = document.createElement('footer');
  footer.className = 'hannes-dialog-actions studio-dialog-actions';
  status.textContent = 'Use Update Source to apply code changes. Port and parameter edits apply immediately.';
  const apply = button('Update Source', applySource);
  apply.className = 'hannes-action-primary';
  footer.append(status, button('Close', dismissWindow), apply);
  dialog.append(header, layout, footer);
  overlay.append(dialog);
  document.body.append(overlay);
  releaseWindow = registerWindow(overlay, dismissWindow, {launcher, dirty});
  source.focus();
}
