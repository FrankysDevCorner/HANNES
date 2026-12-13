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
    document.removeEventListener('keydown', onKey, true);
    overlay.remove();
    launcher?.focus?.();
  }
  function onKey(event) {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]') && document.getElementById('hannes-library-modal')?.hidden) {
      event.stopPropagation();
      close();
    }
  }
  const save = button('Save to Library', () => { if (valid()) void saveScript(node, source.value); });
  save.className = 'material-studio-save-preset';
  const browse = button('Browse Scripts', () => { if (valid()) openScriptLibrary(node, source, () => { status.textContent = 'Source loaded. Apply to update terrain.'; }); });
  browse.className = 'material-studio-library-button';
  const dismiss = button('×', close);
  dismiss.className = 'material-studio-close';
  dismiss.setAttribute('aria-label', 'Close Script Editor');
  header.append(title, subtitle, save, browse, dismiss);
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
    controls.replaceChildren();
    if (!valid()) { controls.textContent = 'Script target changed.'; return; }
    renderScriptControls(controls, node, refresh);
    renderScriptInputs(controls, node, refresh);
    renderScriptOutputs(controls, node, refresh);
  }
  refresh();
  layout.append(code, controls);
  const footer = document.createElement('footer');
  footer.className = 'hannes-dialog-actions studio-dialog-actions';
  status.textContent = 'Source changes require Apply. Port and parameter edits apply immediately.';
  const apply = button('Apply', applySource);
  apply.className = 'hannes-action-primary';
  footer.append(status, button('Close', close), apply);
  dialog.append(header, layout, footer);
  overlay.append(dialog);
  document.body.append(overlay);
  document.addEventListener('keydown', onKey, true);
  source.focus();
}
