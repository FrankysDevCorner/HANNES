import { readSetting } from "../../shared/storage-migration.js";
import { clientToLayout, uiScale } from "../../shared/ui-scale.js";
const POSITION_KEY = 'hannes-mascot-position-v1';

export function intersects(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function bindMascotPosition(root, character, panel, {
  isVisible, isAlarmFlying, dismissAlarm, onDragComplete, setSleeping, showPanel,
}) {
  // Move the companion without touching the editor's drag/drop or graph handlers.
  // Position is stored as viewport-relative coordinates for different window sizes.
  let position = null;
  try {
    const saved = JSON.parse(readSetting(localStorage, POSITION_KEY) || 'null');
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) &&
        saved.x >= 0 && saved.x <= 1 && saved.y >= 0 && saved.y <= 1) position = saved;
  } catch { /* ignore invalid or inaccessible storage */ }
  function clamp(value, min, max) { return Math.min(Math.max(value, min), Math.max(min, max)); }
  function place(x, y) {
    const w = (character.offsetWidth || 91) * uiScale(), h = (character.offsetHeight || 112) * uiScale();
    const left = clamp(x, 0, window.innerWidth - w);
    const top = clamp(y, 0, window.innerHeight - h);
    root.style.left = `${clientToLayout(left)}px`;
    root.style.top = `${clientToLayout(top)}px`;
    root.style.right = 'auto';
    root.style.bottom = 'auto';
    return { left, top };
  }
  function updatePanelPlacement() {
    const r = character.getBoundingClientRect();
    const panelWidth = (panel.offsetWidth || 252) * uiScale();
    const panelHeight = (panel.offsetHeight || 220) * uiScale();
    panel.style.left = r.left + panelWidth > window.innerWidth - 8 ? 'auto' : '0';
    panel.style.right = r.left + panelWidth > window.innerWidth - 8 ? '0' : 'auto';
    panel.style.bottom = r.top < panelHeight + 8 ? 'auto' : '100%';
    panel.style.top = r.top < panelHeight + 8 ? '100%' : 'auto';
  }
  function savePosition() {
    const r = character.getBoundingClientRect();
    position = { x: r.left / Math.max(1, window.innerWidth - r.width),
                 y: r.top / Math.max(1, window.innerHeight - r.height) };
    try { localStorage.setItem(POSITION_KEY, JSON.stringify(position)); } catch { /* storage unavailable */ }
  }
  if (position) place(position.x * Math.max(0, window.innerWidth - character.offsetWidth * uiScale()),
                      position.y * Math.max(0, window.innerHeight - character.offsetHeight * uiScale()));
  let drag = null;
  // One shared dodge controller for context menus, toolbar dropdowns and dialogs.
  // The user's saved position is never changed by temporary avoidance.
  let dodgeOrigin = null;
  let dodgeFrame = 0;
  let returnTimer = 0;
  const obstacleSelector = [
    '#node-context-menu',
    'details.toolbar-dropdown[open] > .toolbar-dropdown-content',
    '.hannes-library-overlay:not([hidden]) .hannes-library-dialog',
    '[role="dialog"]:not([hidden])',
    '[role="alertdialog"]:not([hidden])',
    'dialog[open]',
    '#hannes-academy:not([hidden])',
    '.hannes-floating-panel',
    '#preview-panel.terrain-expanded',
    '.hannes-library-dialog',
    '.material-studio-dialog',
    '.hannes-export-dialog',
    '[role="menu"]:not([hidden])',
    '[data-hannes-obstacle]:not([hidden])'
  ].join(', ');
  const rectAt = (p, w, h) => ({ left: p.left, top: p.top, right: p.left + w, bottom: p.top + h });
  function activeObstacles() {
    return [...document.querySelectorAll(obstacleSelector)].filter(el => {
      if (root.contains(el) || el.closest('[hidden], [inert], dialog:not([open])')) return false;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
    }).map(el => el.getBoundingClientRect());
  }
  let excavation = null;
  let excavated = false;
  let emerged = false;
  let digTarget = null;
  // Reserve the action row even when a large dialog leaves no room outside it.
  function diggingPlace(point, w, h) {
    const rows = document.querySelectorAll(
      '.hannes-dialog-actions,.world-studio-footer,.terrain-layout-footer,.hannes-export-buttons,.hannes-template-actions,.project-settings-form footer,.snapshot-toolbar'
    );
    let top = clamp(point.top, 0, innerHeight - h);
    const left = clamp(point.left, 0, innerWidth - w);
    const padding = 18 * uiScale();
    for (const row of rows) {
      const r = row.getBoundingClientRect();
      if (!r.width || !r.height || r.top >= innerHeight || r.bottom <= 0) continue;
      if (top + h + padding > r.top && top - 64 * uiScale() < r.bottom)
        top = Math.min(top, r.top - h - padding);
    }
    return top >= 0 ? {left, top} : null;
  }
  function emerge(origin) {
    stopExcavation();
    emerged = true;
    root.classList.remove('hannes-obstructed', 'hannes-dodging');
    place(origin.left, origin.top);
    updatePanelPlacement();
  }
  function stopExcavation() {
    if (excavation) { excavation.remove(); excavation = null; }
  }
  function excavate(origin, w, h) {
    if (excavated) return;
    excavated = true;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { emerge(origin); return; }
    const scene = document.createElement('div');
    scene.className = 'hannes-excavation';
    scene.setAttribute('aria-hidden', 'true');
    scene.setAttribute('inert', '');
    scene.style.width = `${clientToLayout(w)}px`;
    scene.style.height = `${clientToLayout(h)}px`;
    scene.style.left = `${clientToLayout(clamp(origin.left, 0, innerWidth - w))}px`;
    scene.style.top = `${clientToLayout(clamp(origin.top, 0, innerHeight - h))}px`;
    const art = character.querySelector('svg');
    if (!art) { emerge(origin); return; }
    const clone = art.cloneNode(true);
    for (const el of clone.querySelectorAll('[id]')) {
      const id = el.id;
      el.id = `excavation-${id}`;
      for (const target of clone.querySelectorAll('*')) for (const attr of [...target.attributes]) {
        if (attr.value.includes(`url(#${id})`)) target.setAttribute(attr.name, attr.value.replaceAll(`url(#${id})`, `url(#excavation-${id})`));
      }
    }
    scene.append(clone);
    const tool = document.createElement('span'); tool.className = 'hannes-pick'; tool.textContent = '⛏️'; scene.append(tool);
    const dust = document.createElement('span'); dust.className = 'hannes-dust'; dust.textContent = '✦ · • · ✦'; scene.append(dust);
    const caption = document.createElement('span'); caption.className = 'hannes-dig-caption'; caption.textContent = 'Procedural excavation…'; scene.append(caption);
    excavation = scene;
    document.body.append(scene);
    // Manual popovers are non-modal top-layer decorations, including over dialogs.
    if (typeof scene.showPopover === 'function') {
      scene.setAttribute('popover', 'manual');
      try { scene.showPopover(); } catch { scene.removeAttribute('popover'); }
    }
    const flourish = document.createElement('span');
    flourish.className = 'hannes-dig-flourish';
    flourish.textContent = ['✨', '🏳️', '💎'][Math.floor(Math.random() * 3)];
    scene.append(flourish);
    caption.textContent = ['Procedural excavation…', 'No clipping required.', 'One does not simply dodge.'][Math.floor(Math.random() * 3)];
    window.setTimeout(() => {
      if (excavation !== scene) return;
      emerge(origin);
    }, 2300);
  }
  function restoreFromMenu() {
    stopExcavation(); excavated = false; emerged = false; digTarget = null;
    root.classList.remove('hannes-obstructed');
    if (!dodgeOrigin) return;
    const origin = dodgeOrigin;
    dodgeOrigin = null;
    place(origin.left, origin.top);
    updatePanelPlacement();
    clearTimeout(returnTimer);
    returnTimer = window.setTimeout(() => { if (!dodgeOrigin) root.classList.remove('hannes-dodging'); }, 250);
  }
  let frontModal = null;
  function syncModalLayer() {
    const modal = [...document.querySelectorAll('dialog[open]')].filter(el=>el.matches(':modal')).at(-1) || null;
    if (modal === frontModal) return;
    frontModal = modal;
    if (typeof root.showPopover !== 'function') return;
    if (root.matches(':popover-open')) root.hidePopover();
    root.removeAttribute('popover'); root.classList.remove('hannes-modal-front');
    if (modal) {
      const r = character.getBoundingClientRect();
      root.setAttribute('popover','manual');
      root.classList.add('hannes-modal-front');
      try { root.showPopover(); place(r.left,r.top); }
      catch { root.removeAttribute('popover'); root.classList.remove('hannes-modal-front'); }
    }
  }
  function syncMenuDodge() {
    dodgeFrame = 0;
    syncModalLayer();
    if (isAlarmFlying() && !activeObstacles().length) return;
    if (isAlarmFlying()) dismissAlarm(false);
    if (drag) return;
    if (!isVisible() || !character.offsetWidth) { restoreFromMenu(); return; }
    const obstacles = activeObstacles();
    // Keep an active inspector clear without treating it as an open menu.
    const inspector = document.querySelector("#node-properties:has(> .property)");
    if (inspector && inspector.getClientRects().length) {
      const area = inspector.getBoundingClientRect();
      if (area.width && area.height) obstacles.push(area);
    }
    if (!obstacles.length) { restoreFromMenu(); return; }
    const current = character.getBoundingClientRect();
    const origin = dodgeOrigin || { left: current.left, top: current.top };
    const w = current.width, h = current.height, gap = 14;
    const overlaps = p => obstacles.some(r => intersects(rectAt(p, w, h), r));
    if (!overlaps(origin)) { restoreFromMenu(); return; }
    if (!dodgeOrigin) dodgeOrigin = origin;
    const clampPoint = (x, y) => ({ left: clamp(x, 0, innerWidth - w), top: clamp(y, 0, innerHeight - h) });
    const candidates = [clampPoint(current.left, current.top), clampPoint(origin.left, origin.top)];
    for (const r of obstacles) {
      candidates.push(
        clampPoint(r.left - w - gap, origin.top), clampPoint(r.right + gap, origin.top),
        clampPoint(origin.left, r.top - h - gap), clampPoint(origin.left, r.bottom + gap),
        clampPoint(r.left - w - gap, r.top - h - gap), clampPoint(r.right + gap, r.bottom + gap),
        clampPoint(r.left - w - gap, r.bottom + gap), clampPoint(r.right + gap, r.top - h - gap)
      );
    }
    const xs = new Set([0, innerWidth - w, origin.left]);
    const ys = new Set([0, innerHeight - h, origin.top]);
    for (const r of obstacles) {
      xs.add(r.left - w - gap); xs.add(r.right + gap);
      ys.add(r.top - h - gap); ys.add(r.bottom + gap);
    }
    for (const x of xs) for (const y of ys) candidates.push(clampPoint(x, y));
    const valid = candidates.filter(p => !overlaps(p));
    if (!valid.length) {
      const target = diggingPlace(origin, w, h);
      if (target && digTarget && target.left === digTarget.left && target.top === digTarget.top &&
          (emerged || excavation)) return;
      stopExcavation();
      excavated = false;
      emerged = false;
      digTarget = target;
      root.classList.add('hannes-obstructed');
      if (target) excavate(target, w, h);
      return;
    }
    stopExcavation(); excavated = false; emerged = false; digTarget = null;
    root.classList.remove('hannes-obstructed');
    // Favor staying put once safely dodged; otherwise use the nearest free location.
    valid.sort((a, b) => Math.hypot(a.left - current.left, a.top - current.top) * .35 +
      Math.hypot(a.left - origin.left, a.top - origin.top) -
      (Math.hypot(b.left - current.left, b.top - current.top) * .35 + Math.hypot(b.left - origin.left, b.top - origin.top)));
    clearTimeout(returnTimer);
    root.classList.add('hannes-dodging');
    place(valid[0].left, valid[0].top);
    updatePanelPlacement();
  }
  function scheduleMenuDodge() {
    if (!dodgeFrame) dodgeFrame = requestAnimationFrame(syncMenuDodge);
  }
  // Watch visibility changes, not every frame. Native <select> popup geometry is
  // browser-controlled and cannot reliably be measured from page JavaScript.
  const menuObserver = new MutationObserver(records => {
    if (records.some(record => !root.contains(record.target) || record.target === character && record.attributeName === 'hidden')) scheduleMenuDodge();
  });
  menuObserver.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'class', 'style', 'aria-expanded'], childList: true });
  document.addEventListener('hannes:context-menu-visibility', scheduleMenuDodge);
  document.addEventListener('toggle', scheduleMenuDodge, true);
  document.addEventListener('close', scheduleMenuDodge, true);
  document.addEventListener('pointermove', event => { if (event.buttons && !drag) scheduleMenuDodge(); }, true);
  document.addEventListener('pointerup', scheduleMenuDodge, true);
  document.addEventListener('transitionend', scheduleMenuDodge, true);
  window.addEventListener('resize', scheduleMenuDodge);
  document.addEventListener('scroll', scheduleMenuDodge, true);

  character.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !isVisible()) return;
    if (dodgeOrigin && !emerged) restoreFromMenu();
    if (isAlarmFlying()) dismissAlarm(false);
    const r = character.getBoundingClientRect();
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY,
             left: r.left, top: r.top, moved: false };
    character.setPointerCapture(event.pointerId);
  });
  character.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    place(drag.left + dx, drag.top + dy);
    updatePanelPlacement();
  });
  function finishDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.moved) {
      if (event.type === 'pointerup') {
        savePosition();
        dodgeOrigin = null;
      }
    }
    const movedByUser = drag.moved && event.type === 'pointerup';
    drag = null;
    if (movedByUser) onDragComplete();
    scheduleMenuDodge();
  }
  character.addEventListener('pointerup', finishDrag);
  character.addEventListener('pointercancel', finishDrag);
  character.addEventListener('contextmenu', event => {
    event.preventDefault();
    event.stopPropagation();
    if (!isVisible() || drag) return;
    setSleeping(false);
    showPanel(panel.hidden);
    if (!panel.hidden) updatePanelPlacement();
  });
  const reposition = () => {
    if (dodgeOrigin) restoreFromMenu();
    if (position) place(position.x * Math.max(0, window.innerWidth - character.offsetWidth * uiScale()),
                        position.y * Math.max(0, window.innerHeight - character.offsetHeight * uiScale()));
    if (!panel.hidden) updatePanelPlacement();
    scheduleMenuDodge();
  };
  window.addEventListener('resize', reposition);
  document.addEventListener('hannes:ui-scale-changed', reposition);
  return { activeObstacles, restoreFromMenu, isDragging: () => drag !== null };
}
