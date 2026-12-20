import { dockPanel, layoutDockRects, visibleDockTree, resizeAdjacentDockPanels } from './dock-layout.js';
import { clampFloatingRect, initialFloatingRect, moveFloatingRect } from './floating-layout.js';
import { clientToLayout } from '../../../shared/ui-scale.js';
const DOCK_TYPE = 'application/x-hannes-dock';
const splitAt = (tree, path) => path.reduce((node, key) => node[key], tree);
const keyOf = path => path.join('/') || 'root';
export function createDockUI(main, panels, { getTree, setTree, getFloating, setFloating, dockAt }) {
    const elements = Object.fromEntries(Object.entries(panels).map(([id, panel]) => [id, panel.element]));
    const handles = new Map(), overlays = [];
    let source = null, activeDrag = null, currentSplits = new Map(), visible = new Set();
    let bounds, floating = {}, expandedPanel = null, compact = false, windowDrag = null;
    const controls = new Map();
    const setRect = (el, box) => {
        for (const [prop, value] of Object.entries({ left: box.x, top: box.y, width: box.width, height: box.height }))
            el.style.setProperty(`--dock-${prop}`, `${value}px`);
    };
    function raise(id) {
        const saved = getFloating();
        if (!floating[id] || Object.keys(saved).at(-1) === id)
            return;
        const next = { ...saved };
        delete next[id];
        next[id] = saved[id];
        setFloating(next);
    }
    function toggleFloat(id) {
        if (expandedPanel)
            return;
        const next = { ...getFloating() };
        if (next[id])
            delete next[id];
        else if (!compact) {
            const el = elements[id], rect = el.getBoundingClientRect(), parent = main.getBoundingClientRect();
            next[id] = initialFloatingRect({ x: clientToLayout(rect.left - parent.left), y: clientToLayout(rect.top - parent.top), width: clientToLayout(rect.width), height: clientToLayout(rect.height) }, bounds);
        }
        else
            return;
        setFloating(next);
    }
    function attachWindowDrag(handle, id, edges = '') {
        handle.addEventListener('pointerdown', event => {
            if (!floating[id] || event.button !== 0 || windowDrag)
                return;
            event.preventDefault();
            raise(id);
            windowDrag = { id, pointer: event.pointerId, rect: { ...floating[id] }, x: event.clientX, y: event.clientY };
            handle.setPointerCapture(event.pointerId);
            document.body.classList.add('hannes-dock-resizing');
        });
        handle.addEventListener('pointermove', event => {
            if (windowDrag?.id !== id || windowDrag.pointer !== event.pointerId || !floating[id])
                return;
            const { rect, x, y } = windowDrag;
            const next = moveFloatingRect(rect, clientToLayout(event.clientX - x), clientToLayout(event.clientY - y), bounds, edges);
            setFloating({ ...getFloating(), [id]: next }, true);
        });
        const finish = event => {
            if (windowDrag?.id !== id || windowDrag.pointer !== event.pointerId)
                return;
            windowDrag = null;
            document.body.classList.remove('hannes-dock-resizing');
            setFloating(getFloating());
        };
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
            handle.addEventListener(type, finish);
    }
    const clear = () => { overlays.forEach(o => { o.parentElement?.classList.remove('hannes-dock-target'); o.remove(); }); overlays.length = 0; document.body.classList.remove('hannes-docking'); source = null; };
    function resize(split, ratio, duringDrag = false) {
        const tree = getTree();
        // The full tree retains hidden panels. Preserve adjacent-leaf behavior only
        // when both branches of the affected split are completely visible.
        const branch = splitAt(tree, split.path);
        const allVisible = n => n.panel ? visible.has(n.panel) : allVisible(n.first) && allVisible(n.second);
        let next;
        if (allVisible(branch))
            next = resizeAdjacentDockPanels(tree, split.path, ratio, split.available, split.gap);
        else {
            next = structuredClone(tree);
            const min = Math.max(0.15, Math.min(0.5, split.ratio, 1 - split.ratio, 160 / Math.max(1, split.available)));
            splitAt(next, split.path).ratio = Math.max(min, Math.min(1 - min, ratio));
        }
        setTree(next, duringDrag);
    }
    function makeHandle(key, horizontal) {
        const handle = document.createElement('div');
        handle.className = `hannes-dock-resizer hannes-dock-resizer-${horizontal ? 'horizontal' : 'vertical'}`;
        handle.setAttribute('role', 'separator');
        handle.setAttribute('aria-label', `Resize ${horizontal ? 'columns' : 'rows'}`);
        handle.setAttribute('aria-orientation', horizontal ? 'vertical' : 'horizontal');
        handle.setAttribute('aria-valuemin', '15');
        handle.setAttribute('aria-valuemax', '85');
        handle.tabIndex = 0;
        handle.title = 'Drag to resize · Double-click to reset';
        handle.addEventListener('pointerdown', event => {
            const split = currentSplits.get(key);
            if (event.button !== 0 || activeDrag || !split?.available)
                return;
            event.preventDefault();
            handle.setPointerCapture(event.pointerId);
            activeDrag = { key, pointer: event.pointerId, split, start: horizontal ? event.clientX : event.clientY };
            handle.classList.add('hannes-dock-resizer-dragging');
            document.body.classList.add('hannes-dock-resizing');
        });
        handle.addEventListener('pointermove', event => {
            if (activeDrag?.key !== key || activeDrag.pointer !== event.pointerId)
                return;
            const { split, start } = activeDrag;
            const delta = clientToLayout((horizontal ? event.clientX : event.clientY) - start);
            resize(split, split.ratio + delta / split.available, true);
        });
        const finish = event => {
            if (activeDrag?.key !== key || activeDrag.pointer !== event.pointerId)
                return;
            activeDrag = null;
            handle.classList.remove('hannes-dock-resizer-dragging');
            document.body.classList.remove('hannes-dock-resizing');
            setTree(getTree());
        };
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
            handle.addEventListener(type, finish);
        handle.addEventListener('dblclick', () => { const split = currentSplits.get(key); if (split)
            resize(split, .5); });
        handle.addEventListener('keydown', event => {
            const delta = event.key === (horizontal ? 'ArrowRight' : 'ArrowDown') ? .025 : event.key === (horizontal ? 'ArrowLeft' : 'ArrowUp') ? -.025 : 0;
            if (!delta)
                return;
            event.preventDefault();
            const split = currentSplits.get(key);
            if (split)
                resize(split, split.ratio + delta);
        });
        main.append(handle);
        return handle;
    }
    function render(tree, shown, expanded = null) {
        expandedPanel = expanded;
        const style = getComputedStyle(main);
        const left = parseFloat(style.paddingLeft), top = parseFloat(style.paddingTop);
        const width = Math.max(0, main.clientWidth - left - parseFloat(style.paddingRight));
        const height = Math.max(0, main.clientHeight - top - parseFloat(style.paddingBottom));
        bounds = { x: left, y: top, width, height };
        compact = width < 1000 || window.innerWidth < 900;
        const stacked = compact && shown.size > 1;
        const saved = getFloating();
        floating = expanded || compact ? {} : Object.fromEntries(Object.entries(saved).filter(([id]) => shown.has(id)).map(([id, rect]) => [id, clampFloatingRect(rect, bounds)]));
        visible = new Set([...shown].filter(id => !floating[id]));
        const projected = visibleDockTree(tree, visible);
        main.classList.toggle('hannes-dock-stacked', stacked);
        const geometry = layoutDockRects(projected, bounds);
        for (const [id, el] of Object.entries(elements)) {
            const isFloating = Boolean(floating[id]);
            const box = floating[id] || geometry.panels[id];
            el.hidden = !box;
            el.classList.toggle('hannes-floating-panel', isFloating);
            el.style.setProperty('--hannes-float-z', String(300 + Object.keys(floating).indexOf(id)));
            const { button, handle, grips } = controls.get(id);
            handle.draggable = !isFloating;
            handle.title = isFloating ? 'Drag to move floating panel' : 'Drag to a highlighted docking edge';
            button.title = expanded ? 'Restore the workspace first' : saved[id] ? 'Dock: Return to the previous dock · Drag to a docking edge' : compact ? 'Floating panels require a wider workspace' : 'Float this panel';
            button.setAttribute('aria-label', `${saved[id] ? 'Dock' : 'Float'} ${panels[id].title}`);
            button.setAttribute('aria-pressed', String(Boolean(saved[id])));
            button.disabled = Boolean(expanded || compact && !saved[id]);
            button.draggable = false;
            for (const grip of grips)
                grip.hidden = !isFloating;
            if (!box)
                continue;
            el.style.order = String(Object.keys(geometry.panels).indexOf(id));
            setRect(el, box);
        }
        currentSplits = new Map((stacked ? [] : geometry.splits).map(split => [keyOf(split.path), split]));
        for (const [key, handle] of handles)
            if (!currentSplits.has(key)) {
                handle.remove();
                handles.delete(key);
            }
        for (const [key, split] of currentSplits) {
            const horizontal = split.axis === 'horizontal';
            let handle = handles.get(key);
            if (handle && !handle.classList.contains(`hannes-dock-resizer-${horizontal ? 'horizontal' : 'vertical'}`)) {
                handle.remove();
                handle = null;
            }
            if (!handle) {
                handle = makeHandle(key, horizontal);
                handles.set(key, handle);
            }
            handle.setAttribute('aria-valuenow', String(Math.round(split.ratio * 100)));
            Object.assign(handle.style, horizontal ? { left: `${split.position}px`, top: `${split.box.y}px`, height: `${split.box.height}px`, width: '' } : { left: `${split.box.x}px`, top: `${split.position}px`, width: `${split.box.width}px`, height: '' });
        }
    }
    function begin(name) {
        clear();
        source = name;
        document.body.classList.add('hannes-docking');
        for (const [target, el] of Object.entries(elements)) {
            if (target === name || !visible.has(target))
                continue;
            const overlay = document.createElement('div');
            overlay.className = 'hannes-dock-overlay';
            overlay.setAttribute('aria-hidden', 'true');
            for (const side of ['left', 'right', 'top', 'bottom']) {
                const zone = document.createElement('div');
                zone.className = `hannes-dock-zone hannes-dock-${side}`;
                zone.textContent = side[0].toUpperCase() + side.slice(1);
                zone.dataset.dockSide = side;
                zone.dataset.dockTarget = target;
                zone.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; overlays.forEach(o => o.querySelectorAll('.hannes-dock-hover').forEach(z => z.classList.remove('hannes-dock-hover'))); zone.classList.add('hannes-dock-hover'); });
                zone.addEventListener('dragleave', () => zone.classList.remove('hannes-dock-hover'));
                zone.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer.getData(DOCK_TYPE) === source) {
                    const id = source;
                    clear();
                    dockAt(dockPanel(getTree(), id, target, side), id);
                }
                else
                    clear(); });
                overlay.append(zone);
            }
            el.classList.add('hannes-dock-target');
            el.append(overlay);
            overlays.push(overlay);
        }
    }
    for (const [name, el] of Object.entries(elements)) {
        const handle = el.querySelector('.dock-handle');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'hannes-float-toggle';
        // The graph status occupies the space between the title and window actions.
        const status = handle.parentElement.querySelector(':scope > #graph-status');
        (status ?? handle).after(button);
        let dockGesture = null, suppressClick = false;
        button.addEventListener('click', event => {
            if (suppressClick && event.detail !== 0) {
                suppressClick = false;
                return;
            }
            suppressClick = false;
            toggleFloat(name);
        });
        // Floating windows use pointer capture rather than native HTML drag on a
        // button, which is inconsistent across browsers. A normal click redocks
        // to the stored slot; a deliberate drag offers new docking targets.
        button.addEventListener('pointerdown', event => {
            suppressClick = false;
            if (event.button !== 0 || !floating[name] || !visible.size)
                return;
            dockGesture = { pointer: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
            button.setPointerCapture(event.pointerId);
        });
        const zoneAt = event => document.elementFromPoint(event.clientX, event.clientY)?.closest('.hannes-dock-zone');
        button.addEventListener('pointermove', event => {
            if (dockGesture?.pointer !== event.pointerId)
                return;
            if (!dockGesture.dragging && Math.hypot(event.clientX - dockGesture.x, event.clientY - dockGesture.y) >= 6) {
                dockGesture.dragging = true;
                begin(name);
            }
            if (!dockGesture.dragging)
                return;
            const target = zoneAt(event);
            for (const overlay of overlays)
                for (const zone of overlay.querySelectorAll('.hannes-dock-zone'))
                    zone.classList.toggle('hannes-dock-hover', zone === target);
        });
        const finishDockGesture = event => {
            if (dockGesture?.pointer !== event.pointerId)
                return;
            const { dragging } = dockGesture;
            dockGesture = null;
            if (!dragging)
                return;
            suppressClick = true;
            const zone = event.type === 'pointerup' && source === name ? zoneAt(event) : null;
            const target = zone?.dataset.dockTarget, side = zone?.dataset.dockSide;
            clear();
            if (target && side)
                dockAt(dockPanel(getTree(), name, target, side), name);
        };
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
            button.addEventListener(type, finishDockGesture);
        const grips = [];
        for (const edge of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
            const grip = document.createElement('div');
            grip.className = `hannes-float-resize hannes-float-${edge}`;
            grip.hidden = true;
            grip.setAttribute('aria-hidden', 'true');
            el.append(grip);
            grips.push(grip);
            attachWindowDrag(grip, name, edge);
        }
        controls.set(name, { button, handle, grips });
        el.addEventListener('pointerdown', () => raise(name), true);
        el.addEventListener('focusin', () => raise(name));
        attachWindowDrag(handle, name);
        const start = e => {
            if (expandedPanel || ![...visible].some(id => id !== name) || e.currentTarget === handle && floating[name]) {
                e.preventDefault();
                return;
            }
            e.dataTransfer.setData(DOCK_TYPE, name);
            e.dataTransfer.setData('text/plain', `hannes-dock:${name}`);
            e.dataTransfer.effectAllowed = 'move';
            begin(name);
        };
        handle.addEventListener('dragstart', start);
        handle.addEventListener('dragend', clear);
    }
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && source)
        clear(); });
    return { render };
}
