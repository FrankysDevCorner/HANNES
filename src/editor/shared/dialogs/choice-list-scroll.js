// Restore the local list scroll after a studio redraw, then reveal its selection.
// Offset coordinates are layout pixels, so content zoom does not change the calculation.
export function restoreChoiceListScroll(list, previous = 0) {
  list.scrollTop = previous;
  const active = list.querySelector('button[aria-pressed="true"]');
  if (!active) return;
  const top = active.offsetTop, bottom = top + active.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight)
    list.scrollTop = bottom - list.clientHeight;
}
