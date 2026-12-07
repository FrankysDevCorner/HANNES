/** Native header action; keep graph gestures separate from button activation. */
export function createLibraryUpdateButton(doc, onUpdate) {
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'library-update-button';
  button.textContent = '↻';
  button.title = 'Update from Library';
  button.setAttribute('aria-label', button.title);
  for (const type of ['pointerdown', 'dblclick']) {
    button.addEventListener(type, event => event.stopPropagation());
  }
  button.addEventListener('click', event => {
    event.stopPropagation();
    onUpdate();
  });
  return button;
}
