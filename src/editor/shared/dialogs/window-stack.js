import { libraryConfirm } from './form-dialog.js';

// Custom overlays use one Escape dispatcher. Native modal dialogs keep their
// browser-managed top-layer order; they always take precedence.
const stack = [];
const nativeDrafts = new Map();
const pendingFields = new WeakSet();
const editableField = 'input:not([type=search]):not([type=button]):not([type=submit]),textarea,select,[contenteditable=true]';

export function hasPendingField(root) {
  const field = document.activeElement;
  return !!field?.matches(editableField) && root?.contains(field) && pendingFields.has(field);
}

// Change handlers commit synchronously when the user leaves a field. Don't
// save a previously committed value if the current field is invalid.
export function commitActiveField({ validate = false } = {}) {
  const field = document.activeElement;
  if (!field?.matches(editableField)) return true;
  if (validate && ((field.willValidate && !field.validity.valid) || (field.type === 'number' && field.value === ''))) {
    field.reportValidity();
    return false;
  }
  field.blur();
  return true;
}

export function restoreWindowFocus(launcher, fallback = document.getElementById('graph-stage')) {
  const target = launcher?.isConnected && launcher.getClientRects().length ? launcher : fallback;
  target?.focus({preventScroll:true});
}

function visible(entry) {
  return entry.root.isConnected && !entry.root.closest('[hidden]') && entry.root.getClientRects().length > 0;
}

// Registered windows are body-level overlays/readers or popups nested in
// one of them. Compare their actual CSS layers, not their opening order.
// A popup inherits the layer of its containing reader (e.g. Academy), then
// wins over that reader within the same layer. Equal-z siblings paint in
// document order. Native modal dialogs remain in the browser's top layer.
function layerPath(entry, entries) {
  return entries.filter(parent => parent === entry || parent.root.contains(entry.root))
    .sort((a, b) => a === b ? 0 : a.root.contains(b.root) ? -1 : 1)
    .map(item => ({ root: item.root, z: Number(getComputedStyle(item.root).zIndex) || 0 }));
}
function compareLayers(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i].root === b[i].root) continue;
    if (a[i].z !== b[i].z) return a[i].z - b[i].z;
    return a[i].root.compareDocumentPosition(b[i].root) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  }
  return a.length - b.length;
}
function top(predicate = () => true) {
  const entries = stack.filter(visible);
  let winner, winningPath;
  for (const entry of entries) {
    if (!predicate(entry)) continue;
    const path = layerPath(entry, entries);
    if (!winner || compareLayers(path, winningPath) > 0) {
      winner = entry;
      winningPath = path;
    }
  }
  return winner;
}
export function hasOpenWindow() {
  return Boolean(document.querySelector('dialog[open]') || top());
}
export function hasBlockingWindow() {
  return Boolean(document.querySelector('dialog[open]') || stack.some(entry => visible(entry) && entry.blocking));
}
export function hasWindowDraft() {
  return stack.some(entry => visible(entry) && entry.dirty && (entry.dirty() || hasPendingField(entry.root))) ||
    [...nativeDrafts].some(([dialog, dirty]) => dialog.open && (dirty() || hasPendingField(dialog)));
}

// Transient graph menus must not obscure a blocking dialog, even if it is
// opened by keyboard rather than by an outside pointer press.
function closeTransientWindows() {
  for (const entry of [...stack]) {
    if (entry.closeOnModal) entry.dismiss(false);
  }
}

// Native dialogs keep their own focus and top-layer handling; register their
// draft predicate for the unload guard and guard native Cancel consistently.
export function protectNativeDraft(dialog, dirty, { busy = () => false, launcher = document.activeElement } = {}) {
  bindWindowStack();
  closeTransientWindows();
  nativeDrafts.set(dialog, dirty);
  const dismiss = draftDismiss(dirty, () => dialog.close());
  const request = () => { if (!busy()) return dismiss(); };
  dialog.addEventListener('cancel', event => { event.preventDefault(); void request(); });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing) return;
    event.preventDefault();
    if (!event.repeat) void request();
  }, true);
  dialog.addEventListener('close', () => {
    nativeDrafts.delete(dialog);
    restoreWindowFocus(launcher);
  }, {once:true});
  return request;
}

// Visible feedback belongs to the active dialog, not the obscured graph bar.
export function showWindowFeedback(message, error = false) {
  const native = [...document.querySelectorAll('dialog[open]')].at(-1);
  const entry = top(item => item.blocking);
  const root = native ?? entry?.root;
  const panel = root?.matches('dialog,[role=dialog]') ? root : root?.querySelector('[role=dialog]');
  if (!panel) return false;
  let notice = panel.querySelector(':scope > .hannes-window-feedback');
  if (!notice) {
    notice = document.createElement('p');
    notice.className = 'hannes-window-feedback';
    notice.setAttribute('role','status');
    const header = panel.querySelector(':scope > header,:scope > h2,:scope > h3');
    if (header) header.after(notice);
    else panel.prepend(notice);
  }
  notice.classList.toggle('error', error);
  notice.textContent = message;
  clearTimeout(notice.dismissTimer);
  notice.dismissTimer = setTimeout(() => notice.remove(), error ? 12000 : 6000);
  return true;
}
let bound = false;
export function bindWindowStack() {
  if (bound) return;
  bound = true;
  document.addEventListener('input', event => {
    if (event.target.matches?.(editableField)) pendingFields.add(event.target);
  }, true);
  document.addEventListener('change', event => pendingFields.delete(event.target), true);
  document.addEventListener('focusout', event => pendingFields.delete(event.target), true);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
    const entry = top();
    if (!entry) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) void entry.dismiss();
  }, true);
}

// Register at open time, not construction time. Restoring focus is done only
// when the window was topmost and its actual launcher still exists.
export function registerWindow(root, dismiss, { launcher = document.activeElement, dirty, blocking = true, closeOnModal = false } = {}) {
  bindWindowStack();
  const previous = stack.findIndex(entry => entry.root === root);
  if (previous !== -1) return stack[previous].release;
  if (blocking) closeTransientWindows();
  const entry = { root, dismiss, dirty, blocking, closeOnModal, release(restore = true) {
    const wasTop = top() === entry;
    const index = stack.indexOf(entry);
    if (index !== -1) stack.splice(index, 1);
    if (wasTop && restore) {
      // A reader may have been opened before the blocking window below it.
      // Keep focus in that window instead of restoring to the obscured graph.
      const remaining = !entry.blocking && top(item => item.blocking);
      if (remaining && !remaining.root.contains(launcher)) {
        if (!remaining.root.contains(document.activeElement)) {
          const target = [...remaining.root.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')]
            .find(el => el.tabIndex >= 0 && el.getClientRects().length && !el.closest('[hidden]'));
          target?.focus({preventScroll:true});
        }
      } else restoreWindowFocus(launcher);
    }
  }};
  stack.push(entry);
  return entry.release;
}

// A deliberate press AND release on the backdrop is necessary. A text drag
// that starts inside must never count as a backdrop click.
export function bindBackdrop(root, dismiss) {
  let startedOutside = false;
  root.addEventListener('pointerdown', e => {
    startedOutside = e.target === root && e.button === 0;
  });
  root.addEventListener('pointercancel', () => { startedOutside = false; });
  root.addEventListener('click', e => {
    const outside = startedOutside && e.target === root;
    startedOutside = false;
    if (outside) void dismiss();
  });
}

export function draftDismiss(dirty, close) {
  let pending = false;
  return async () => {
    if (pending) return;
    const field = document.activeElement;
    const invalid = !!field?.matches(editableField) && field.willValidate && !field.validity.valid && pendingFields.has(field);
    commitActiveField();
    if (!invalid && !dirty()) { close(); return; }
    pending = true;
    try {
      if (await libraryConfirm('Discard changes?', 'Your unapplied changes will be lost. Continue editing or discard them?', 'Discard')) close();
      else if (field?.isConnected && field.getClientRects().length) field.focus({preventScroll:true});
    } finally { pending = false; }
  };
}
