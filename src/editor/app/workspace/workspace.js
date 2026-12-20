import { hasOpenWindow } from '../../shared/dialogs/window-stack.js';
import { $ } from '../../../shared/dom.js';
import { setExpandControl } from '../../../shared/expand-control.js';
import { createDockUI } from './dock-ui.js';
import { ANALYSIS_PANELS } from './dock-layout.js';
import { loadWorkspaceLayout, saveWorkspaceLayout, workspaceLayout } from './layout-state.js';

export function initializeWorkspace(panels, { onResize = () => {} } = {}) {
  const main = document.querySelector('main');
  let layout = loadWorkspaceLayout(), resizeFrame = 0, comparisonVisible = false;
  main.classList.add('hannes-dock-active', 'hannes-dock-v2');
  for (const [id, panel] of Object.entries(panels)) panel.element.dataset.dockPanel = id;
  const toggles = { props: $('toggle-props'), previews: $('toggle-previews'), ...Object.fromEntries(ANALYSIS_PANELS.map(id => [id, $(`toggle-${id}`)])) };
  const expands = { editor: $('maximize-editor'), previews: $('terrain-expand'), props: main.querySelector('[data-expand="props"]'), ...Object.fromEntries(ANALYSIS_PANELS.map(id => [id, main.querySelector(`[data-expand="${id}"]`)])) };
  const dock = createDockUI(main, panels, {
    getTree: () => layout.dockTree,
    getFloating: () => layout.floatingPanels,
    setFloating(floatingPanels, duringDrag = false) {
      layout = { ...layout, floatingPanels };
      if (!duringDrag) saveWorkspaceLayout(layout);
      apply();
    },
    dockAt(tree, id) {
      const floatingPanels = { ...layout.floatingPanels }; delete floatingPanels[id];
      update({ dockTree: tree, floatingPanels });
    },
    setTree(tree, duringDrag = false) {
      if (!tree) return;
      layout = { ...layout, dockTree: tree };
      if (!duringDrag) saveWorkspaceLayout(layout);
      apply();
    },
  });
  function isVisible(id) {
    return id === 'editor' || (id === 'props' ? layout.propsVisible : id === 'previews' ? layout.previewsVisible : layout.analysisVisible[id]);
  }
  function apply() {
    const expanded = layout.expanded;
    main.classList.toggle('editor-maximized', expanded === 'editor');
    main.classList.toggle('preview-maximized', expanded === 'previews');
    panels.previews.element.classList.toggle('terrain-expanded', expanded === 'previews');
    for (const [id, button] of Object.entries(toggles)) {
      const active = isVisible(id); button.setAttribute('aria-pressed', String(active)); button.querySelector('.workspace-action-label').textContent = panels[id].title;
    }
    for (const [id, button] of Object.entries(expands)) {
      setExpandControl(button, expanded === id, panels[id].title, 'Esc');
    }
    main.classList.toggle('hannes-single-dock', Boolean(expanded));
    dock.render(layout.dockTree, new Set(expanded ? [expanded] : Object.keys(panels).filter(isVisible)), expanded);
    const comparisonShown = !panels.compare.element.hidden;
    const newlyShown = comparisonShown && !comparisonVisible;
    comparisonVisible = comparisonShown;
    if (newlyShown) document.dispatchEvent(new Event('hannes:comparison-shown'));
    if (!resizeFrame) resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; onResize(); });
  }
  function update(changes) { layout = { ...layout, ...changes }; saveWorkspaceLayout(layout); apply(); }
  function toggle(id) {
    const changes = id === 'props' ? { propsVisible: !isVisible(id) } : id === 'previews' ? { previewsVisible: !isVisible(id) } : { analysisVisible: { ...layout.analysisVisible, [id]: !isVisible(id) } };
    update({ ...changes, expanded: null });
  }
  for (const [id, button] of Object.entries(toggles)) button.onclick = () => toggle(id);
  for (const [id, button] of Object.entries(expands)) button.onclick = () => update({ expanded: layout.expanded === id ? null : id });
  for (const id of ANALYSIS_PANELS) main.querySelector(`[data-hide="${id}"]`).onclick = () => toggle(id);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || hasOpenWindow() || !layout.expanded) return;
    event.preventDefault(); const button = expands[layout.expanded]; update({ expanded: null }); button?.focus();
  });
  $('reset-workspace').onclick = () => { update(workspaceLayout()); document.dispatchEvent(new Event('hannes:reset-workspace')); };
  document.addEventListener('hannes:show-workspace-panel', event => {
    const id = event.detail;
    if (!ANALYSIS_PANELS.includes(id)) return;
    update({ analysisVisible: { ...layout.analysisVisible, [id]: true }, expanded: null });
  });
  window.addEventListener('resize', apply);
  document.addEventListener('hannes:ui-scale-changed', apply);
  new ResizeObserver(apply).observe(main);
  apply();
}
