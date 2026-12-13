import { convertControlIcon } from "./control-icons.js";
// Shared control polish, including dynamically mounted dialogs.
export function initializeControlPolish() {
  const scan = () => {
    for (const button of document.querySelectorAll('button')) {
      convertControlIcon(button);
      const label = button.textContent.trim();
      const iconOnly = !label && button.querySelector('svg,img');
      button.classList.toggle('hannes-single-control', !button.matches('.hannes-character, .asset-preview') && (Array.from(label).length === 1 || Boolean(iconOnly)));
    }
  };
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scan(); });
  }).observe(document.body, {subtree:true, childList:true, characterData:true});
  scan();
}

// Only bypass wire hit targets, never a foreground node or other control.
export function portAtPoint(x, y) {
  for (const element of document.elementsFromPoint(x,y)) {
    if (element.closest('.wire-hit,.parameter-link-wire')) continue;
    return element.closest('.port');
  }
  return null;
}
export function initializePortPriority() {
  const stage = document.getElementById('graph-stage');
  for (const type of ['pointerdown','click','dblclick']) {
    stage.addEventListener(type, event => {
      if (event.button !== 0 || !event.target.closest('.wire-hit,.parameter-link-wire')) return;
      const port = portAtPoint(event.clientX,event.clientY);
      if (!port) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      if (type !== 'dblclick') port.dispatchEvent(type === 'pointerdown' ? new PointerEvent(type,event) : new MouseEvent(type,event));
    }, true);
  }
}
