import { registerWindow } from '../../shared/dialogs/window-stack.js';
import { addWindowClose } from '../../shared/dialogs/window-close.js';
import { nodeDefinition } from '../../graph/node-metadata.js';
import { visibleGraph } from '../../groups/group-navigation.js';
import { setMessage } from '../../app/status-message.js';
import { exportField } from './export-field.js';
import { EXPORT_MODES, nodeExportModes } from './export-modes.js';
import { renderProjectExport } from './project-export.js';
import { renderSimpleTextureExport } from './simple-texture-export.js';
import { renderWorldExport } from '../world/export.js';
import { renderGodotExport } from '../godot/export.js';
import { exportSingleNode, exportNodeMaterialPreset } from '../packages/single-node.js';

function renderPackage({ nodeId, content, submit, close }, mode) {
  const info = document.createElement('p');
  info.textContent = mode === 'preset'
    ? 'Save the material layer setup and referenced textures as a Library-compatible preset.'
    : 'Export all available evaluated outputs, maps and original numeric data in a ZIP with a manifest. Terrain tiles are included when available.';
  content.append(info);
  submit.onclick = () => {
    close();
    if (mode === 'preset') void exportNodeMaterialPreset(nodeId);
    else void exportSingleNode(nodeId);
  };
}

const renderers = {
  maps: renderProjectExport,
  simple: renderSimpleTextureExport,
  godot: renderGodotExport,
  world: renderWorldExport,
  outputs: context => renderPackage(context, 'outputs'),
  preset: context => renderPackage(context, 'preset'),
};

export function openNodeExportDialog(nodeId, initialMode) {
  const node = visibleGraph().nodes.find(n => n.id === nodeId);
  const modes = nodeExportModes(node, node && nodeDefinition(node));
  if (!modes.length) return setMessage('This node has no exportable outputs.', true);
  // Only one export modal at a time (including programmatic entry points).
  const existing = document.querySelector('.hannes-export-overlay');
  if (existing) return;
  const previous = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'hannes-export-overlay';
  const panel = document.createElement('section');
  panel.className = 'hannes-export-dialog';
  if (modes.length > 1) panel.classList.add('hannes-export-multimode');
  if (modes.includes('maps')) panel.classList.add('hannes-export-with-maps');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Export');
  const title = document.createElement('h2');
  title.textContent = 'Export';
  const select = document.createElement('select');
  for (const mode of modes) {
    const option = document.createElement('option');
    option.value = mode;
    option.textContent = EXPORT_MODES[mode];
    select.append(option);
  }
  select.value = modes.includes(initialMode) ? initialMode : modes[0];
  const modeBar = document.createElement('div');
  modeBar.className = 'hannes-export-mode';
  modeBar.append(exportField('Export type', select));
  const buttons = document.createElement('footer');
  buttons.className = 'hannes-export-buttons';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  const submit = document.createElement('button');
  submit.type = 'button';
  submit.className = 'hannes-action-primary';
  buttons.append(cancel, submit);
  let content = document.createElement('div');
  content.className = 'hannes-export-body';
  const close = () => {
    releaseWindow();
    overlay.remove();
    if (previous?.isConnected) previous.focus();
  };
  let releaseWindow;
  cancel.onclick = close;
  addWindowClose(title, cancel);
  // Export settings remain open on backdrop interaction.
  panel.append(title, modeBar, content, buttons);
  overlay.append(panel);
  document.body.append(overlay);
  releaseWindow = registerWindow(overlay, close, {launcher:previous});

  const render = () => {
    // Replace the body, not the dialog. Async previews from old modes can
    // detect that their body is detached and must not change the new mode.
    const next = document.createElement('div');
    next.className = 'hannes-export-body';
    content.replaceWith(next);
    content = next;
    panel.classList.toggle('hannes-simple-export-dialog', select.value === 'simple');
    submit.disabled = false;
    submit.textContent = 'Export';
    submit.onclick = null;
    try {
      renderers[select.value]({ nodeId, content: next, submit, close });
    } catch (error) {
      next.replaceChildren();
      const status = document.createElement('p');
      status.setAttribute('role', 'alert');
      status.textContent = error.message;
      next.append(status);
      submit.disabled = true;
    }
  };
  select.addEventListener('change', render);
  render();
  select.focus();
}
