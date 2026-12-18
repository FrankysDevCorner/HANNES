import { setExpandControl } from './expand-control.js';
import { uiScale } from './ui-scale.js';
// Readers are freely positioned; modal studios retain their centered layout.
const readers = '#hannes-academy,#hannes-node-handbook';
const selector = `${readers},.material-studio-dialog,#hannes-library-modal > .hannes-library-dialog`;
const scaleTargets = '.academy-content,.hannes-handbook-content,.material-studio-layout,.world-studio-body,.terrain-layout-body,.hannes-library-results';
const edges = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const visible = el => el.getClientRects().length > 0;
function bounds(el) {
    const s = uiScale(), parent = el.parentElement;
    if (el.matches(readers))
        return { w: innerWidth / s, h: innerHeight / s };
    const css = getComputedStyle(parent);
    return { w: Math.min(innerWidth / s, parent.clientWidth) - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight), h: Math.min(innerHeight / s, parent.clientHeight) - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom) };
}
// Keep fixed controls and the multi-column studio layouts usable while resizing.
function minimum(el, b) {
    const reader = el.matches(readers);
    const base = reader ? 420 : el.matches('#hannes-library-modal > .hannes-library-dialog') ? 680 : el.matches('.biome-studio-dialog,.terrain-layout-dialog,.world-studio-dialog') ? 960 : 860;
    let fixedHeight = 0, fixedWidth = 0;
    for (const child of el.children) {
        if (!visible(child) || child.matches('.hannes-window-resize,.academy-resize,.hannes-handbook-resize'))
            continue;
        if (!child.matches('header,footer,.academy-header,.hannes-handbook-header,.academy-footer,.academy-tools,.hannes-handbook-tools,.studio-dialog-actions,.world-studio-footer,.terrain-layout-footer,.hannes-window-scale'))
            continue;
        fixedHeight += child.offsetHeight;
        // scrollWidth is at least clientWidth even without overflow.
        // Only actual overflow may contribute to the minimum.
        if (child.scrollWidth > child.clientWidth + 1) {
            fixedWidth = Math.max(fixedWidth, child.scrollWidth + Math.max(0, el.offsetWidth - child.clientWidth));
        }
    }
    return { w: Math.min(b.w, Math.max(base, fixedWidth)), h: Math.min(b.h, Math.max(reader ? 340 : 540, fixedHeight + 160)) };
}
export function fitWindow(el) {
    if (!visible(el))
        return;
    const { w, h } = bounds(el);
    if (!(w > 0 && h > 0))
        return;
    el.style.maxWidth = `${w}px`;
    el.style.maxHeight = `${h}px`;
    const academyExpanded = el.id === 'hannes-academy' &&
        el.querySelector('[data-expand]')?.getAttribute('aria-pressed') === 'true';
    const min = minimum(el, { w, h });
    el.style.minWidth = `${min.w}px`;
    el.style.minHeight = `${min.h}px`;
    if (academyExpanded || expanded.has(el)) {
        const reader = el.matches(readers);
        el.style.width = `${reader ? Math.max(min.w, w - 40) : w}px`;
        el.style.height = `${reader ? Math.max(min.h, h - 40) : h}px`;
        if (!reader) return;
    }
    if (el.matches(readers)) {
        const maximized = academyExpanded || expanded.has(el);
        if (maximized || !el.hasAttribute('data-manual-geometry')) {
            if (!maximized) {
                el.style.width = `${Math.max(min.w, Math.min(850, w - 40))}px`;
                el.style.height = `${Math.max(min.h, Math.min(700, h - 40))}px`;
            }
            el.style.left = `${(w - el.offsetWidth) / 2}px`;
            el.style.top = `${(h - el.offsetHeight) / 2}px`;
            el.style.right = 'auto';
            return;
        }
        const r = el.getBoundingClientRect(), s = uiScale();
        el.style.right = 'auto';
        el.style.left = `${Math.max(0, Math.min(w - el.offsetWidth, r.left / s))}px`;
        el.style.top = `${Math.max(0, Math.min(h - el.offsetHeight, r.top / s))}px`;
    }
}
function installScale(el) {
    if (el.querySelector('.hannes-window-scale'))
        return;
    const actions = el.querySelector(':scope > header > .hannes-window-header-actions, :scope > .academy-header > .academy-header-actions');
    if (!actions)
        return;
    const target = el.querySelector(`:scope > :is(${scaleTargets})`);
    if (!target)
        return;
    const bar = document.createElement('div');
    bar.className = 'hannes-window-scale';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Window content scaling');
    const button = (text, label) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.title = label;
        b.setAttribute('aria-label', label);
        return b;
    };
    const minus = button('−', 'Decrease window content scale');
    const reset = button('100%', 'Reset window content scale');
    const plus = button('+', 'Increase window content scale');
    let percent = 100;
    const apply = value => {
        percent = Math.max(70, Math.min(150, value));
        el.style.setProperty('--hannes-window-content-scale', String(percent / 100));
        reset.textContent = `${percent}%`;
        reset.setAttribute('aria-label', `Window content scale ${percent} percent. Reset to 100 percent`);
        minus.disabled = percent === 70;
        plus.disabled = percent === 150;
        fitWindow(el);
        el.dispatchEvent(new Event('hannes-window-resized'));
    };
    minus.addEventListener('click', () => apply(percent - 10));
    plus.addEventListener('click', () => apply(percent + 10));
    reset.addEventListener('click', () => apply(100));
    bar.append(minus, reset, plus);
    actions.prepend(bar);
}
// Apply a common initial layout once per window instance, not on every scan.
// Studios need more room for their multi-column editors than readers do.
const initialized = new WeakSet();
function initializeGeometry(el) {
    if (initialized.has(el) || !visible(el))
        return;
    const b = bounds(el);
    if (!(b.w > 0 && b.h > 0))
        return;
    if (el.matches(readers)) {
        initialized.add(el);
        return;
    }
    const studio = el.matches('.material-studio-dialog');
    const min = minimum(el, b);
    const library = el.matches('#hannes-library-modal > .hannes-library-dialog');
    const w = Math.min(b.w, Math.max(min.w, Math.min(studio ? 1120 : library ? 1180 : 850, b.w)));
    const h = Math.min(b.h, Math.max(min.h, Math.min(studio ? 760 : 700, b.h)));
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    initialized.add(el);
}
const expanded = new WeakMap();
function installExpand(el) {
    if (el.id === 'hannes-academy')
        return; // existing Academy control
    const header = el.querySelector(':scope > header');
    const close = header?.querySelector('.hannes-window-close,.material-studio-close,[data-close],#hannes-library-close');
    if (!close)
        return;
    let button = header.querySelector('.hannes-window-expand');
    if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'hannes-expand-control hannes-window-expand';
        const actions = document.createElement('div');
        actions.className = 'hannes-window-header-actions';
        header.append(actions);
        actions.append(button, close);
        button.addEventListener('click', () => {
            if (expanded.has(el)) {
                const saved = expanded.get(el);
                expanded.delete(el);
                for (const [key, value] of Object.entries(saved))
                    el.style[key] = value;
                el.classList.remove('hannes-window-expanded');
            }
            else {
                expanded.set(el, Object.fromEntries(['width', 'height', 'left', 'top', 'right'].map(key => [key, el.style[key]])));
                el.classList.add('hannes-window-expanded');
            }
            fitWindow(el);
            setExpandControl(button, expanded.has(el), 'window');
            el.dispatchEvent(new Event('hannes-window-resized'));
        });
    }
    setExpandControl(button, expanded.has(el), 'window');
}
function install(el) {
    installExpand(el);
    installScale(el);
    if (!el.querySelector(':scope > .hannes-window-resize')) {
        for (const edge of edges) {
            const grip = document.createElement('div');
            grip.className = `hannes-window-resize hannes-window-resize-${edge}`;
            grip.setAttribute('aria-hidden', 'true');
            let drag;
            grip.addEventListener('pointerdown', e => {
                if (e.button !== 0)
                    return;
                const r = el.getBoundingClientRect(), s = uiScale();
                drag = { id: e.pointerId, x: e.clientX, y: e.clientY, l: r.left / s, t: r.top / s, w: el.offsetWidth, h: el.offsetHeight };
                grip.setPointerCapture(e.pointerId);
                e.preventDefault();
                e.stopPropagation();
            });
            grip.addEventListener('pointermove', e => {
                if (drag?.id !== e.pointerId)
                    return;
                if (!(e.buttons & 1)) {
                    drag = null;
                    return;
                }
                if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3)
                    return;
                drag.moved = true;
                if (el.matches(readers)) el.setAttribute('data-manual-geometry', '');
                const s = uiScale(), dx = (e.clientX - drag.x) / s, dy = (e.clientY - drag.y) / s, b = bounds(el), reader = el.matches(readers), factor = reader ? 1 : 2;
                const min = minimum(el, b), minW = min.w, minH = min.h;
                const clamp = (v, min, max) => Math.max(Math.min(min, max), Math.min(max, v));
                let w = drag.w, h = drag.h;
                if (edge.includes('e'))
                    w = clamp(w + dx * factor, minW, reader ? b.w - drag.l : b.w);
                if (edge.includes('w'))
                    w = clamp(w - dx * factor, minW, reader ? drag.l + drag.w : b.w);
                if (edge.includes('s'))
                    h = clamp(h + dy * factor, minH, reader ? b.h - drag.t : b.h);
                if (edge.includes('n'))
                    h = clamp(h - dy * factor, minH, reader ? drag.t + drag.h : b.h);
                el.style.width = `${w}px`;
                el.style.height = `${h}px`;
                if (reader) {
                    el.style.left = `${edge.includes('w') ? drag.l + drag.w - w : drag.l}px`;
                    el.style.top = `${edge.includes('n') ? drag.t + drag.h - h : drag.t}px`;
                }
                fitWindow(el);
            });
            for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
                grip.addEventListener(type, () => { if (!drag)
                    return; const moved = drag.moved; drag = null; if (moved)
                    el.dispatchEvent(new Event('hannes-window-resized')); });
            el.append(grip);
        }
    }
    initializeGeometry(el);
    fitWindow(el);
}
export function initializeWindowResize() {
    const scan = () => document.querySelectorAll(selector).forEach(install);
    let pending = false;
    const schedule = () => { if (pending)
        return; pending = true; requestAnimationFrame(() => { pending = false; scan(); }); };
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    window.addEventListener('resize', schedule);
    document.addEventListener('hannes:ui-scale-changed', schedule);
    scan();
}
