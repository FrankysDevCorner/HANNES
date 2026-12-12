/** Shared numeric field for Biome Studio and Properties, matching Material Studio. */
export function appendBiomeNumericField(parent, { label, value, min = 0, max = 1, step = .01, defaultValue = .5, onCommit }) {
  const line = document.createElement('div');
  line.className = 'material-studio-number biome-numeric-field';
  const caption = document.createElement('label'); caption.textContent = `${label} (${min}–${max})`;
  const slider = document.createElement('input'); slider.type = 'range';
  const number = document.createElement('input'); number.type = 'number';
  for (const control of [slider, number]) {
    control.min = String(min); control.max = String(max); control.step = String(step);
    control.value = String(value);
    control.title = `${label}: ${min}–${max}, step ${step}`;
  }
  const reset = document.createElement('button'); reset.type = 'button';
  reset.textContent = '↺'; reset.title = `Reset ${label} to ${defaultValue}`;
  slider.setAttribute('aria-label', label);
  number.setAttribute('aria-label', label + ' value');
  const commit = raw => {
    const n = Number(raw);
    if (!String(raw).trim() || !Number.isFinite(n) || n < min || n > max) {
      number.value = slider.value; return;
    }
    slider.value = number.value = String(n);
    onCommit(n);
  };
  slider.addEventListener('input', () => { number.value = slider.value; });
  slider.addEventListener('change', () => commit(slider.value));
  number.addEventListener('input', () => {
    const n = Number(number.value);
    if (number.value.trim() && Number.isFinite(n)) slider.value = String(Math.max(min, Math.min(max, n)));
  });
  number.addEventListener('change', () => commit(number.value));
  reset.addEventListener('click', () => commit(defaultValue));
  line.append(caption, slider, number, reset); parent.append(line);
  return line;
}
