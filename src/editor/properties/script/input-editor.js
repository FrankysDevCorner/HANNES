import { readTerrainResolution } from "../../project/terrain-resolution.js";
import { normalizeScriptInputs } from "../../../engine/script/script-inputs.js";
import { editorState } from "../../app/state.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { setMessage } from "../../graph/model.js";
import { render } from "../../graph/node-view.js";
import { commitGroupEdit } from "../../groups/boundary.js";
import { groupById, visibleGraph } from "../../groups/group-navigation.js";

/** Custom Heightmap inputs with stable IDs, even after renaming the JS alias. */
export function renderScriptInputs(pane, node, refreshInspector) {
  const section = document.createElement('section');
  const heading = document.createElement('h4'); heading.textContent = 'Custom heightmap inputs'; section.append(heading);
  const hint = document.createElement('small');
  hint.textContent = 'New Script Nodes start with no inputs. Add heightmap ports as needed; use inputs.name in JavaScript. Renaming keeps connections.';
  const customMode = node.parameters.scriptInputMode === 'custom';
  const hasInput = visibleGraph().connections.some(c => c.to.node === node.id) ||
    (editorState.activeGroupId && groupById(editorState.activeGroupId)?.inputs.some(c => c.to.node === node.id));
  if (customMode && hasInput) {
    const row = document.createElement('label'); row.className='script-property-field';
    const label = document.createElement('span'); label.textContent='Resolution source';
    const mode = document.createElement('select');
    for (const value of ['Input','Custom']) {
      const option=document.createElement('option'); option.value=value; option.textContent=value==='Input'?'From input':value; mode.append(option);
    }
    mode.value=node.parameters.resolutionMode ?? 'Input';
    mode.addEventListener('change',()=>{
      if (commitGroupEdit(()=>{node.parameters.resolutionMode=mode.value;}) !== false) {refreshInspector(); evaluate();}
    });
    row.append(label,mode); section.append(row);
  }
  if (customMode && (!hasInput || node.parameters.resolutionMode==='Custom')) {
    const resRow = document.createElement('div'); resRow.className='script-property-field script-resolution-field';
    const label = document.createElement('label'); label.textContent='Resolution';
    const resolution = document.createElement('input'); resolution.type='number'; resolution.min='16'; resolution.max='2048'; resolution.step='1';
    resolution.value=String(node.parameters.scriptResolution ?? 256);
    const slider = document.createElement('input'); slider.type='range'; slider.min='16'; slider.max='2048'; slider.step='1'; slider.value=resolution.value;
    const reset = document.createElement('button'); reset.type='button'; reset.className='property-reset'; reset.textContent='↺'; reset.title='Reset resolution to project default';
    const commitResolution = () => {
      const next=Number(resolution.value);
      if (!Number.isInteger(next) || next<16 || next>2048) {setMessage('Resolution must be 16–2048',true);return;}
      slider.value=String(next);
      if (next === (node.parameters.scriptResolution ?? 256)) return;
      const ok=commitGroupEdit(()=>{node.parameters.scriptResolution=next;});
      if (ok !== false) evaluate();
    };
    resolution.addEventListener('change',commitResolution);
    slider.addEventListener('input',()=>{resolution.value=slider.value;});
    slider.addEventListener('change',commitResolution);
    reset.addEventListener('click',()=>{resolution.value=String(readTerrainResolution());commitResolution();});
    const controls=document.createElement('div'); controls.className='script-resolution-controls'; controls.append(slider,resolution,reset);
    slider.setAttribute('aria-label','Resolution slider'); resolution.setAttribute('aria-label','Resolution'); reset.setAttribute('aria-label','Reset resolution');
    resRow.append(label,controls);section.append(resRow);
  }
  section.append(hint);
  const inputs = normalizeScriptInputs(node.parameters.scriptInputs);
  const save = next => {
    const normalized = normalizeScriptInputs(next);
    const removed = new Set(inputs.map(p => p.id).filter(id => !normalized.some(p => p.id === id)));
    const group = editorState.activeGroupId ? groupById(editorState.activeGroupId) : null;
    const ok = commitGroupEdit(() => {
      node.parameters.scriptInputs = normalized;
      if (removed.size) {
        const graph = visibleGraph();
        graph.connections = graph.connections.filter(c => c.to.node !== node.id || !removed.has(c.to.input));
        if (group) group.inputs = group.inputs.filter(p => p.to.node !== node.id || !removed.has(p.to.input));
      }
      if (group) for (const port of group.inputs) {
        if (port.to.node !== node.id) continue;
        const updated = normalized.find(p => p.id === port.to.input);
        if (updated && (!port.label || port.label === inputs.find(p => p.id === updated.id)?.name)) port.label = updated.name;
      }
    });
    if (ok !== false) {
      render(); refreshInspector(); evaluate();
    }
  };
  for (const [index, entry] of inputs.entries()) {
    const row = document.createElement('div'); row.className = 'script-property-card';
    const header = document.createElement('div'); header.className = 'script-property-header';
    const title = document.createElement('strong'); title.textContent = `Input ${String(index + 1).padStart(2, '0')}`;
    const name = document.createElement('input'); name.type='text'; name.value=entry.name; name.title='JavaScript input name';
    name.addEventListener('change', () => {
      try { save(inputs.map((p,i) => i === index ? {...p,name:name.value.trim()} : p)); }
      catch (error) { setMessage(error.message,true); name.value=entry.name; }
    });
    const optional = document.createElement('input'); optional.type='checkbox'; optional.checked=entry.optional;
    optional.title='Optional input'; optional.addEventListener('change', () => {
      try { save(inputs.map((p,i) => i === index ? {...p,optional:optional.checked} : p)); }
      catch (error) { setMessage(error.message,true); }
    });
    const remove = document.createElement('button'); remove.type='button'; remove.textContent='×'; remove.title='Remove input and its connections';
    remove.addEventListener('click', () => save(inputs.filter((_,i) => i !== index)));
    header.append(title, remove);
    const nameLabel = document.createElement('label'); nameLabel.className = 'script-property-field';
    const nameCaption = document.createElement('span'); nameCaption.textContent = 'Input name';
    nameLabel.append(nameCaption, name);
    const optionalLabel = document.createElement('label'); optionalLabel.className = 'script-property-checkline script-port-option';
    const optionalCaption = document.createElement('span'); optionalCaption.textContent = 'Optional input';
    optionalLabel.append(optional, optionalCaption);
    row.append(header, nameLabel, optionalLabel); section.append(row);
  }
  const add = document.createElement('button'); add.type='button'; add.className='property-add-button'; add.textContent='Add input'; add.disabled=inputs.length>=30;
  add.addEventListener('click', () => {
    let n=1; while (inputs.some(p => p.name === `terrain${n}`)) n++;
    const id=`script-in-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
    try { save([...inputs,{id,name:`terrain${n}`,optional:true}]); }
    catch (error) { setMessage(error.message,true); }
  });
  hint.after(add); pane.append(section);
}
