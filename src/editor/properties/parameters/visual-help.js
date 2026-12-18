// Small, read-only illustrations; no graph evaluation or parameter mutation.
import { authoringParameterDefault } from '../../project/terrain-resolution.js';
import { engineHelp, engineIllustration } from './engine-help.js';
import { DETAILS } from '../../../mascot/handbook/node-handbook-content.js';
import { relatedLessons } from '../../../academy/academy-content.js';
import { clientToLayout } from '../../../shared/ui-scale.js';
const shared = {
    seed: 'Changes the deterministic random pattern. The same seed and settings reproduce the same result.',
    octaves: 'Controls how many layers of noise are combined. Additional octaves can introduce finer detail.',
};
const squareGenerators = new Set(['mesa', 'alluvial-fan', 'river-delta', 'fjord', 'atoll-archipelago', 'alien-terrain', 'crystal-landscape']);
let active;
export function parameterHelpText(type, p) {
    return engineHelp(type, p.id)?.text || DETAILS[type]?.parameterNotes?.[p.id] || p.description || (p.id === 'resolution' && squareGenerators.has(type) ? 'Number of height samples along each axis of the generated square heightmap. Higher values increase detail and computation cost.' : null) || (Object.hasOwn(shared, p.id) ? shared[p.id] : null);
}
export function renderVisualHelp(node, p, wrap) {
    const item = engineHelp(node.type, p.id);
    const description = parameterHelpText(node.type, p);
    if (!description)
        return;
    const caption = wrap.querySelector(':scope > span');
    if (!caption)
        return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'compact-help';
    button.textContent = '?';
    button.title = description;
    button.setAttribute('aria-label', `Help: ${p.label}`);
    button.setAttribute('aria-expanded', 'false');
    caption.classList.add('property-help-caption');
    caption.prepend(button);
    // Keep the focused parameter from committing and rebuilding the inspector before click.
    button.addEventListener('pointerdown', e => e.preventDefault());
    button.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        if (active?.button === button) {
            active.close();
            return;
        }
        active?.close();
        const panel = document.createElement('div');
        panel.className = 'parameter-help-popover';
        panel.setAttribute('role', 'region');
        panel.setAttribute('aria-label', p.label);
        const text = document.createElement('div');
        text.textContent = description;
        panel.append(text);
        if (["number", "integer"].includes(p.type)) {
            const info = document.createElement("small");
            const parts = ["Current " + (node.parameters[p.id] ?? p.default), "Default " + authoringParameterDefault(node.type, p, node.parameters)];
            if (Number.isFinite(p.min) && Number.isFinite(p.max)) parts.push("Range " + p.min + "–" + p.max);
            info.textContent = parts.join(" · ");
            panel.append(info);
        }
        if (item) {
            const grid = document.createElement('div');
            grid.className = 'parameter-help-grid';
            item.values.forEach((value, i) => { const cell = document.createElement('div'); try {
                cell.append(engineIllustration(node.type, p.id, value));
            }
            catch (error) {
                console.warn('Parameter example unavailable', error);
                cell.textContent = 'Preview unavailable';
            } const caption = document.createElement('small'); caption.textContent = item.labels[i]; cell.append(caption); grid.append(cell); });
            panel.append(grid);
            const note = document.createElement('small');
            note.textContent = 'Engine-generated examples using fixed settings, not the current node output.';
            panel.append(note);
        }
        const lesson = relatedLessons(node.type)[0];
        if (lesson) {
            const link = document.createElement('button');
            link.type = 'button';
            link.className = 'hannes-read-more';
            link.textContent = `Academy: ${lesson.title}`;
            link.onclick = () => { close(); document.dispatchEvent(new CustomEvent('hannes:open-academy', { detail: { lesson: lesson.id } })); };
            panel.append(link);
        }
        const mascot = document.querySelector('#hannes-mascot .hannes-character');
        let useMascot = Boolean(mascot && !mascot.hidden && mascot.getClientRects().length);
        if (useMascot) {
            panel.classList.add('parameter-help-mascot');
            const title = document.createElement('strong');
            title.textContent = `HANNES · ${p.label}`;
            panel.prepend(title);
            document.dispatchEvent(new Event('hannes:parameter-help-opened'));
        }
        document.body.append(panel);
        button.setAttribute('aria-expanded', 'true');
        let frame = 0;
        const position = () => {
            if (!button.isConnected || !button.getClientRects().length) {
                close();
                return;
            }
            if (useMascot && (mascot.hidden || !mascot.getClientRects().length)) {
                useMascot = false;
                panel.classList.remove('parameter-help-mascot');
            }
            const r = (useMascot ? mascot : button).getBoundingClientRect(), b = panel.getBoundingClientRect();
            const x = useMascot ? Math.max(4, Math.min(r.right - b.width, innerWidth - b.width - 4)) : (r.right + b.width + 8 <= innerWidth ? r.right + 6 : Math.max(4, r.left - b.width - 6));
            const y = useMascot ? (r.top >= b.height + 8 ? r.top - b.height - 8 : r.bottom + b.height + 8 <= innerHeight ? r.bottom + 8 : r.top) : r.top;
            panel.style.left = `${clientToLayout(x)}px`;
            panel.style.top = `${clientToLayout(Math.max(4, Math.min(y, innerHeight - b.height - 4)))}px`;
        };
        const follow = () => { position(); if (active?.button === button)
            frame = requestAnimationFrame(follow); };
        const outside = e => { if (!panel.contains(e.target) && !button.contains(e.target))
            close(); };
        const key = e => { if (e.key === 'Escape') {
            e.stopPropagation();
            close();
            button.focus();
        } };
        const scroll = e => {
            if (panel.contains(e.target))
                return;
            if (e.target instanceof Element && e.target.closest('#props-panel')) {
                close();
                return;
            }
            position();
        };
        const observer = new MutationObserver(() => { if (!button.isConnected)
            close(); });
        function close() { cancelAnimationFrame(frame); panel.remove(); button.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key, true); window.removeEventListener('resize', position); document.removeEventListener('scroll', scroll, true); observer.disconnect(); active = null; }
        active = { button, close };
        follow();
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('keydown', key, true);
        window.addEventListener('resize', position);
        document.addEventListener('scroll', scroll, true);
        observer.observe(document.getElementById('node-properties') || document.body, { childList: true, subtree: true });
    });
}
