import { parameterTargets, removeParameterTargets } from "../../../engine/groups/parameter-links.js";
import { normalizeScriptControls } from "../../../engine/script/script-controls.js";
import { editorState } from "../../app/state.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { setMessage } from "../../graph/model.js";
import { commitGroupEdit } from "../../groups/boundary.js";
import { groupById } from "../../groups/group-navigation.js";
import { renderGroupExposure } from "../groups/parameter-exposure.js";

/** First custom-script milestone: editable, persisted typed parameters. */
export function renderScriptControls(pane, node, refreshInspector) {
  const section = document.createElement('section');
  section.className = 'script-controls';
  const heading = document.createElement('h4');
  heading.textContent = 'Custom script parameters';
  section.append(heading);
  const hint = document.createElement('small');
  hint.textContent = 'Use params.name in JavaScript. Up to 32 numeric or boolean parameters.';
  section.append(hint);
  const controls = normalizeScriptControls(node.parameters.scriptControls);
  const save = (next) => {
    const oldControls = controls;
    const normalized = normalizeScriptControls(next);
    const group = editorState.activeGroupId ? groupById(editorState.activeGroupId) : null;
    // Keep published references valid when controls are renamed or deleted.
    const updateExposures = () => {
      if (!group) return;
      for (const entry of [...(group.parameters ?? [])]) {
        for (const target of parameterTargets(entry)) {
          if (target.node !== node.id || !target.parameter.startsWith('script-control:')) continue;
          const oldId = target.parameter.slice('script-control:'.length);
          const oldIndex = oldControls.findIndex(c => c.id === oldId);
          const nextControl = normalized[oldIndex];
          if (!nextControl) { removeParameterTargets(group, t => t === target); continue; }
          target.parameter = `script-control:${nextControl.id}`;
          if (entry.to === target) {
            entry.type = nextControl.type;
            if (entry.autoLabel) entry.label = `${node.title?.trim() || 'Script Heightmap'}.${nextControl.id}`;
          }
        }
      }
    };
    const ok = commitGroupEdit(() => { updateExposures(); node.parameters.scriptControls = normalized; });
    if (ok !== false) {
      refreshInspector();
      evaluate();
    }
  };
  for (const [index, control] of controls.entries()) {
    const row = document.createElement('div');
    row.className = 'script-property-card';
    const header = document.createElement('div'); header.className = 'script-property-header';
    const title = document.createElement('strong'); title.textContent = `Parameter ${String(index + 1).padStart(2, '0')}`;
    const remove = document.createElement('button');
    remove.type = 'button'; remove.textContent = '×'; remove.title = 'Remove parameter';
    remove.setAttribute('aria-label', 'Remove parameter');
    remove.addEventListener('click', () => save(controls.filter((_, i) => i !== index)));
    header.append(title, remove); row.append(header);
    const field = (labelText, input) => {
      const label = document.createElement('label'); label.className = 'script-property-field';
      const caption = document.createElement('span'); caption.textContent = labelText;
      label.append(caption, input); return label;
    };
    const name = document.createElement('input');
    name.type = 'text'; name.value = control.id; name.title = 'Parameter identifier';
    name.addEventListener('change', () => {
      try { save(controls.map((c, i) => i === index ? {...c, id:name.value.trim()} : c)); }
      catch (error) { setMessage(error.message, true); name.value = control.id; }
    });
    row.append(field('Parameter name', name));
    const pair = document.createElement('div'); pair.className = 'script-property-pair';
    const kind = document.createElement('select');
    for (const type of ['number', 'boolean']) { const option = document.createElement('option'); option.value = type; option.textContent = type; kind.append(option); }
    kind.value = control.type; kind.title = 'Parameter type';
    kind.addEventListener('change', () => save(controls.map((c, i) => i === index ? {...c, type:kind.value, value:kind.value === 'boolean' ? Boolean(c.value) : Number(c.value)} : c)));
    const value = document.createElement('input');
    value.type = control.type === 'boolean' ? 'checkbox' : 'number';
    if (control.type === 'boolean') value.checked = control.value;
    else { value.value = control.value; value.step = 'any'; }
    value.title = 'Parameter value';
    value.addEventListener('change', () => {
      const next = control.type === 'boolean' ? value.checked : Number(value.value);
      try { save(controls.map((c, i) => i === index ? {...c, value:next} : c)); }
      catch (error) { setMessage(error.message, true); }
    });
    pair.append(field('Type', kind));
    if (control.type === 'boolean') {
      const toggle = document.createElement('label'); toggle.className = 'script-property-field';
      const caption = document.createElement('span'); caption.textContent = 'Default value';
      const checkline = document.createElement('span'); checkline.className = 'script-property-checkline';
      const state = document.createElement('span'); state.textContent = value.checked ? 'True' : 'False';
      value.addEventListener('change', () => { state.textContent = value.checked ? 'True' : 'False'; });
      checkline.append(value, state); toggle.append(caption, checkline); pair.append(toggle);
    } else pair.append(field('Default value', value));
    row.append(pair);
    if (editorState.activeGroupId) {
      const wrap = document.createElement('div'); wrap.className = 'script-property-exposure';
      renderGroupExposure(node.id, {id:`script-control:${control.id}`, label:control.id}, wrap);
      if (wrap._exposeToggle) row.append(wrap._exposeToggle);
    }
    section.append(row);
  }
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'property-add-button'; add.textContent = 'Add parameter';
  add.disabled = controls.length >= 32;
  add.addEventListener('click', () => {
    let index = controls.length + 1;
    while (controls.some(c => c.id === `parameter${index}`)) index++;
    save([...controls, {id:`parameter${index}`, type:'number', value:1}]);
  });
  section.append(add);
  pane.append(section);
}
