import { configureExposedParameterRange } from '../../engine/groups/group-parameters.js';
import { commitGroupEdit } from './boundary.js';

export function renderParameterRangeControls(group, spec, refresh) {
  const panel = document.createElement('div');
  panel.className = 'parameter-range-controls';
  const field = (label, value) => {
    const wrapper = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'number';
    input.step = spec.type === 'integer' ? '1' : 'any';
    input.value = value ?? '';
    wrapper.append(label, input);
    panel.append(wrapper);
    return input;
  };
  const min = field('Minimum', spec.min);
  const max = field('Maximum', spec.max);
  const initial = field('Default', spec.default);
  const read = input => input.validity.badInput ? NaN : input.value.trim() === '' ? null : Number(input.value);
  const apply = document.createElement('button');
  apply.type = 'button';
  apply.textContent = 'Apply range';
  apply.onclick = () => {
    if (commitGroupEdit(() => configureExposedParameterRange(group, spec.id, {
      min: read(min), max: read(max), defaultValue: read(initial),
    })) !== false) refresh();
  };
  panel.append(apply);
  return panel;
}
