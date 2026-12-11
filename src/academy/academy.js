/** Non-modal learning companion. Does not edit, reset or evaluate the graph. */
import { lessons, lessonTemplate, lessonNumber, renderLesson } from './academy-content.js';
import { renderHome } from './academy-home.js';
import { mountExperiment } from './experiments.js';
import { clientToLayout } from '../shared/ui-scale.js';
import { setExpandControl } from '../shared/expand-control.js';
const KEY = 'terraforge-academy-progress-v1';
export function initializeAcademy() {
    if (document.getElementById('tf-academy'))
        return;
    const launcher = document.getElementById('academy-open');
    if (!launcher)
        return;
    let current = 0, completed = new Set(), storageAvailable = true;
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        const index = lessons.findIndex(l => l.id === saved?.lesson);
        if (index >= 0)
            current = index;
        completed = new Set((Array.isArray(saved?.completed) ? saved.completed : []).filter(id => lessons.some(l => l.id === id)));
    }
    catch {
        storageAvailable = false;
    }
    const root = document.createElement('aside');
    root.id = 'tf-academy';
    root.hidden = true;
    root.setAttribute('aria-label', 'HANNES Academy');
    root.innerHTML = `<div class="academy-header"><strong>HANNES Academy</strong><div class="academy-header-actions"><button type="button" data-expand class="tf-expand-control" aria-label="Expand Academy" title="Expand Academy" aria-pressed="false"></button><button type="button" data-close aria-label="Close Academy" title="Close Academy">×</button></div></div><div class="academy-tools"><div class="academy-navigation"><button type="button" data-home>⌂ Academy home</button><label>Lesson <select data-lesson aria-label="Select lesson"></select></label></div><div class="academy-progress"><progress max="${lessons.length}" value="0" aria-label="Completed lessons"></progress><span data-progress aria-live="polite"></span></div><a href="./docs/ACADEMY.html" target="_blank" rel="noopener">Open complete offline guide ↗</a></div><article class="academy-content" tabindex="0"></article><div class="academy-footer"><button type="button" data-prev>← Previous</button><button type="button" data-complete aria-pressed="false">Mark complete</button><button type="button" data-next>Next →</button></div><div class="academy-resize" aria-hidden="true" title="Resize Academy"></div>`;
    document.body.append(root);
    const picker = root.querySelector('[data-lesson]'), article = root.querySelector('article'), progress = root.querySelector('progress'), status = root.querySelector('[data-progress]'), done = root.querySelector('[data-complete]'), prev = root.querySelector('[data-prev]'), next = root.querySelector('[data-next]');
    function save() {
        try {
            localStorage.setItem(KEY, JSON.stringify({ lesson: lessons[current].id, completed: [...completed] }));
            storageAvailable = true;
        }
        catch {
            storageAvailable = false;
        }
    }
    function updateProgress() {
        const isDone = completed.has(lessons[current].id);
        progress.value = completed.size;
        status.textContent = `${completed.size} / ${lessons.length} complete${storageAvailable ? '' : ' · session only'}`;
        done.textContent = isDone ? '✓ Completed' : 'Mark complete';
        done.setAttribute('aria-pressed', String(isDone));
        for (const [i, option] of [...picker.options].entries())
            option.textContent = `${completed.has(lessons[i].id) ? '✓ ' : ''}${lessonNumber(i)} — ${lessons[i].title} (${lessons[i].level})`;
    }
    lessons.forEach((lesson, i) => { const option = document.createElement('option'); option.value = String(i); if (lesson.section) {
        let group = [...picker.querySelectorAll('optgroup')].find(item => item.label === lesson.section);
        if (!group) {
            group = document.createElement('optgroup');
            group.label = lesson.section;
            picker.append(group);
        }
        group.append(option);
    }
    else
        picker.append(option); });
    function showHome() {
        root.dataset.view = "home";
        article.innerHTML = renderHome(current, completed);
        article.scrollTop = 0;
    }
    function showLesson(index) {
        root.dataset.view = "lesson";
        current = Math.max(0, Math.min(lessons.length - 1, index));
        picker.value = String(current);
        article.innerHTML = renderLesson(lessons[current], { interactive: true, assetBase: './assets' });
        article.scrollTop = 0;
        mountExperiment(article, lessons[current].id);
        prev.disabled = current === 0;
        next.disabled = current === lessons.length - 1;
        save();
        updateProgress();
    }
    function close(focus = false) { root.hidden = true; launcher.setAttribute('aria-expanded', 'false'); if (focus)
        launcher.focus({ preventScroll: true }); }
    const expand = root.querySelector("[data-expand]");
    let restore = null;
    function clampPosition() {
        if (root.hidden)
            return;
        root.style.maxWidth = `${Math.max(0, clientToLayout(innerWidth) - 24)}px`;
        root.style.maxHeight = `${Math.max(0, clientToLayout(innerHeight) - 24)}px`;
        if (restore) {
            root.style.left = "12px";
            root.style.right = "auto";
            root.style.top = "12px";
            root.style.width = `${Math.max(0, clientToLayout(innerWidth) - 24)}px`;
            root.style.height = `${Math.max(0, clientToLayout(innerHeight) - 24)}px`;
            return;
        }
        if (!root.style.left) {
            root.style.left = `${root.offsetLeft}px`;
            root.style.right = "auto";
        }
        const maxX = Math.max(0, clientToLayout(innerWidth) - root.offsetWidth), maxY = Math.max(0, clientToLayout(innerHeight) - root.offsetHeight);
        root.style.left = `${Math.max(0, Math.min(maxX, root.offsetLeft))}px`;
        root.style.top = `${Math.max(0, Math.min(maxY, root.offsetTop))}px`;
    }
    expand.addEventListener('click', () => {
        if (restore) {
            const previous = restore;
            restore = null;
            Object.assign(root.style, previous);
        }
        else {
            restore = Object.fromEntries(['left', 'right', 'top', 'width', 'height'].map(key => [key, root.style[key]]));
        }
        setExpandControl(expand, Boolean(restore), 'Academy');
        clampPosition();
    });
    function open() {
        document.dispatchEvent(new Event('terraforge:academy-opened'));
        root.hidden = false;
        launcher.setAttribute('aria-expanded', 'true');
        clampPosition();
        picker.focus({ preventScroll: true });
    }
    picker.value = String(current);
    updateProgress();
    showHome();
    root.querySelector("[data-home]").addEventListener("click", showHome);
    launcher.addEventListener('click', () => root.hidden ? open() : close(true));
    document.addEventListener('terraforge:open-academy', e => { const index = lessons.findIndex(l => l.id === e.detail?.lesson); if (index >= 0)
        showLesson(index); open(); });
    root.querySelector('[data-close]').addEventListener('click', () => close(true));
    picker.addEventListener('change', () => showLesson(Number(picker.value)));
    prev.addEventListener('click', () => showLesson(current - 1));
    next.addEventListener('click', () => showLesson(current + 1));
    done.addEventListener('click', () => { const id = lessons[current].id; if (completed.has(id))
        completed.delete(id);
    else
        completed.add(id); save(); updateProgress(); });
    root.addEventListener('keydown', e => { if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(true);
    } });
    article.addEventListener('click', e => {
        const button = e.target.closest('button');
        if (!button)
            return;
        if (button.dataset.openLesson !== undefined) {
            showLesson(Number(button.dataset.openLesson));
            article.focus({ preventScroll: true });
        }
        else if (button.dataset.template) {
            const entry = lessonTemplate(button.dataset.template);
            if (!entry)
                return;
            close();
            document.dispatchEvent(new CustomEvent('terraforge:browse-academy-template', { detail: { id: entry.rootGroupId } }));
        }
        else if (button.dataset.node) {
            close();
            document.dispatchEvent(new CustomEvent('terraforge:open-node-handbook', { detail: { type: button.dataset.node } }));
        }
    });
    // Avoid overlapping the Library or Handbook when launched from the toolbar.
    document.getElementById('node-handbook-open')?.addEventListener('click', () => close());
    document.getElementById('toggle-node-palette')?.addEventListener('click', () => close());
    document.addEventListener('terraforge:open-node-handbook', () => close());
    // The reader is movable, but does not participate in the workspace docking tree.
    const header = root.querySelector('.academy-header');
    let drag = null;
    header.addEventListener('pointerdown', e => { if (restore || e.button !== 0 || e.target.closest('button'))
        return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: root.offsetLeft, top: root.offsetTop }; header.setPointerCapture(e.pointerId); e.preventDefault(); });
    header.addEventListener('pointermove', e => { if (drag?.id !== e.pointerId)
        return; root.style.right = 'auto'; root.style.left = `${drag.left + clientToLayout(e.clientX - drag.x)}px`; root.style.top = `${drag.top + clientToLayout(e.clientY - drag.y)}px`; clampPosition(); });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
        header.addEventListener(event, () => { drag = null; });
    const grip = root.querySelector('.academy-resize');
    let resizing = null;
    grip.addEventListener('pointerdown', e => { if (restore || e.button !== 0)
        return; clampPosition(); resizing = { id: e.pointerId, x: e.clientX, y: e.clientY, w: root.offsetWidth, h: root.offsetHeight }; grip.setPointerCapture(e.pointerId); e.preventDefault(); });
    grip.addEventListener('pointermove', e => { if (resizing?.id !== e.pointerId)
        return; const w = Math.max(0, clientToLayout(innerWidth) - 12), h = Math.max(0, clientToLayout(innerHeight) - 12); root.style.width = `${Math.min(w, Math.max(340, resizing.w + clientToLayout(e.clientX - resizing.x)))}px`; root.style.height = `${Math.min(h, Math.max(280, resizing.h + clientToLayout(e.clientY - resizing.y)))}px`; clampPosition(); });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
        grip.addEventListener(event, () => { resizing = null; });
    window.addEventListener('resize', clampPosition);
    document.addEventListener('terraforge:ui-scale-changed', clampPosition);
}
