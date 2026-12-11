import { parameterTargets, numericParameter, mappedParameterValue } from "../../../engine/groups/parameter-links.js";
import { editorState } from "../../app/state.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { setMessage } from "../../graph/model.js";
import { render } from "../../graph/node-view.js";
import { showProperties } from "../../graph/selection.js";
import { commitGroupEdit } from "../../groups/boundary.js";
import { groupById } from "../../groups/group-navigation.js";

/** Controls that publish a parameter on its Nodegroup. */
export function renderGroupExposure(id, p, wrap) {
  const group = groupById(editorState.activeGroupId);
  const published = (group.parameters ?? []).find(
    (x) => parameterTargets(x).some(t => t.node === id && t.parameter === p.id),
  );
  const controls = document.createElement('div');
  controls.className = 'parameter-link-controls';
  const refresh = () => {
    render();
    showProperties(id);
    evaluate();
  };
  const number = (label, value) => {
    const field = document.createElement('input');
    field.type = 'number';
    field.step = 'any';
    field.value = value;
    field.setAttribute('aria-label', label);
    field.title = label;
    return field;
  };
  if (published) {
    const target = parameterTargets(published).find(t => t.node === id && t.parameter === p.id);
    const info = document.createElement('small');
    info.textContent = `Controlled by Group Parameters: ${published.label}`;
    controls.append(info);
    if (numericParameter(published) && numericParameter(p)) wrap._linkedValue = mappedParameterValue(published.default, target);
    if (numericParameter(published) && numericParameter(p)) {
      const factor = number('Factor', target.factor ?? 1), offset = number('Offset', target.offset ?? 0);
      const result = document.createElement('small');
      result.textContent = `Mapped group default: ${mappedParameterValue(published.default, target)}`;
      const apply = document.createElement('button');
      apply.type = 'button';
      apply.textContent = 'Apply mapping';
      apply.onclick = () => {
        if (!factor.value.trim() || !offset.value.trim() || !Number.isFinite(Number(factor.value)) || !Number.isFinite(Number(offset.value))) return setMessage('Enter finite factor and offset.', true);
        if (commitGroupEdit(() => {
          target.factor = Number(factor.value);
          target.offset = Number(offset.value);
          target.integer = p.type === 'integer';
        }) !== false) refresh();
      };
      controls.append(document.createTextNode('Factor'), factor, document.createTextNode('Offset'), offset, apply, result);
    }

  }
  if (controls.children.length) wrap._exposeToggle = controls;
}
