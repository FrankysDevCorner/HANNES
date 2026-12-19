import { protectNativeDraft } from '../../shared/dialogs/window-stack.js';
import { addWindowClose } from '../../shared/dialogs/window-close.js';
import { NODE_COLORS, NODE_ICONS, normalizeAppearance, setNodeAppearance, applyNodeAppearance } from '../node-appearance.js';
import { nodesLayer } from '../../app/state.js';
import { nodeAt } from '../model.js';
import { captureHistory, commitHistory } from '../../project/history-controller.js';
import { drawWires } from '../wires.js';
export function openNodeAppearance(node) {
    const launcher = document.activeElement;
    const initial = normalizeAppearance(node.appearance);
    const dialog = document.createElement('dialog');
    dialog.className = 'node-appearance-dialog';
    dialog.innerHTML = `<form method="dialog"><h3>Node Appearance</h3><label><input type="checkbox" name="custom"> Custom header color</label><label>Color <input type="color" name="color"></label><div class="appearance-swatches"></div><label>Icon <select name="icon"><option value="">Default (none)</option></select></label><div class="appearance-actions"><button type="button" class="appearance-reset hannes-dialog-auxiliary">Reset</button><button type="button" class="appearance-cancel">Cancel</button><button class="hannes-action-primary" value="apply">Apply</button></div></form>`;
    const form = dialog.querySelector('form');
    const { custom, color, icon } = form.elements;
    custom.checked = !!initial.color;
    color.value = initial.color || NODE_COLORS[0];
    for (const [key, glyph] of Object.entries(NODE_ICONS)) {
        const option = document.createElement('option');
        option.value = key;
        option.textContent = `${glyph} ${key}`;
        icon.append(option);
    }
    icon.value = initial.icon || '';
    for (const hex of NODE_COLORS) {
        const button = document.createElement('button');
        button.type = 'button';
        button.style.background = hex;
        button.title = hex;
        button.setAttribute('aria-label', `Color ${hex}`);
        button.onclick = () => { color.value = hex; custom.checked = true; };
        dialog.querySelector('.appearance-swatches').append(button);
    }
    color.oninput = () => { custom.checked = true; };
    dialog.querySelector('.appearance-reset').onclick = () => { custom.checked = false; icon.value = ''; };
    dialog.setAttribute('aria-label', 'Node Appearance');
    const currentAppearance = () => normalizeAppearance({color:custom.checked ? color.value : undefined, icon:icon.value});
    dialog.querySelector('.appearance-cancel').onclick = protectNativeDraft(dialog, () => JSON.stringify(initial) !== JSON.stringify(currentAppearance()), {launcher});
    addWindowClose(dialog.querySelector('h3'), dialog.querySelector('.appearance-cancel'));
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('close', () => {
        if (dialog.returnValue === 'apply' && nodeAt(node.id) === node) {
            const next = normalizeAppearance({ color: custom.checked ? color.value : undefined, icon: icon.value });
            if (JSON.stringify(initial) !== JSON.stringify(next)) {
                const before = captureHistory();
                setNodeAppearance(node, next);
                const element = [...nodesLayer.querySelectorAll('.graph-node[data-id]')].find(el => el.dataset.id === node.id);
                const head = element?.querySelector('.node-head');
                if (head)
                    applyNodeAppearance(element, head, next);
                commitHistory(before);
                drawWires();
            }
        }
        dialog.remove();
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
}
