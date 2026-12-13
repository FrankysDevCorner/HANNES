// Use the existing cancel/close path, including disabled-state guards.
export function addWindowClose(header, cancel) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hannes-window-close';
  button.textContent = '×';
  button.title = 'Close';
  button.setAttribute('aria-label', 'Close window');
  button.addEventListener('click', () => cancel.click());
  const sync = () => { button.disabled = cancel.disabled; };
  new MutationObserver(sync).observe(cancel, {attributes:true, attributeFilter:['disabled']});
  sync();
  header.classList.add('hannes-window-heading');
  header.append(button);
  return button;
}
