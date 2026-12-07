/** Shared presentation only; the owning panel retains its layout behavior. */
export function setExpandControl(button, expanded, name, restoreShortcut = '') {
  const label = `${expanded ? 'Restore' : 'Expand'} ${name}`;
  button.setAttribute('aria-pressed', String(expanded));
  button.setAttribute('aria-label', label);
  button.title = expanded && restoreShortcut ? `${label} (${restoreShortcut})` : label;
}
