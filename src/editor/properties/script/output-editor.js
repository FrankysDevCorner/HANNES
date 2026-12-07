import { normalizeScriptOutputs } from "../../../engine/script/script-outputs.js";
import { editorState } from "../../app/state.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { setMessage } from "../../graph/model.js";
import { render } from "../../graph/node-view.js";
import { commitGroupEdit } from "../../groups/boundary.js";
import { groupById, visibleGraph } from "../../groups/group-navigation.js";

/** Additional script output channels; IDs are stable across display-name edits. */
export function renderScriptOutputs(pane, node, refreshInspector) {
  const section = document.createElement('section');
  const heading = document.createElement('h4'); heading.textContent='Custom script outputs'; section.append(heading);
  const hint = document.createElement('small');
  hint.textContent='The original heightmap output remains available. Additional outputs require an object return: return {heightmap: height, mask: height > 0.5 ? 1 : 0}; Mask values are clamped to 0–1.';
  section.append(hint);
  const outputs = normalizeScriptOutputs(node.parameters.scriptOutputs);
  const save = next => {
    const normalized = normalizeScriptOutputs(next);
    const removed = new Set(outputs.map(p=>p.id).filter(id=>!normalized.some(p=>p.id===id)));
    const group = editorState.activeGroupId ? groupById(editorState.activeGroupId) : null;
    const ok = commitGroupEdit(() => {
      node.parameters.scriptOutputs = normalized;
      if (removed.size) {
        const graph = visibleGraph();
        graph.connections = graph.connections.filter(c => c.from.node !== node.id || !removed.has(c.from.output));
        if (group) group.outputs = group.outputs.filter(p => p.from.node !== node.id || !removed.has(p.from.output));
      }
      if (group) for (const port of group.outputs) {
        if (port.from.node !== node.id) continue;
        const updated = normalized.find(p => p.id === port.from.output);
        if (updated && (!port.label || port.label === outputs.find(p=>p.id===updated.id)?.name)) port.label=updated.name;
      }
    });
    if (ok !== false) {
      render(); refreshInspector(); evaluate();
    }
  };
  for (const [index,entry] of outputs.entries()) {
    const row=document.createElement('div'); row.className='script-property-card';
    const header=document.createElement('div'); header.className='script-property-header';
    const title=document.createElement('strong'); title.textContent=`Output ${String(index + 1).padStart(2, '0')}`;
    const name=document.createElement('input'); name.type='text'; name.value=entry.name; name.title='Output name used in JavaScript';
    name.addEventListener('change',()=>{try {save(outputs.map((p,i)=>i===index?{...p,name:name.value.trim()}:p));}catch(error){setMessage(error.message,true);name.value=entry.name;}});
    const kind=document.createElement('select');
    for (const type of ['heightmap','mask']) {const option=document.createElement('option');option.value=type;option.textContent=type;kind.append(option);}
    kind.value=entry.kind;
    kind.addEventListener('change',()=>{try{save(outputs.map((p,i)=>i===index?{...p,kind:kind.value}:p));}catch(error){setMessage(error.message,true);}});
    const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.title='Remove output and its connections';remove.addEventListener('click',()=>save(outputs.filter((_,i)=>i!==index)));
    header.append(title,remove);
    const nameLabel=document.createElement('label'); nameLabel.className='script-property-field';
    const nameCaption=document.createElement('span'); nameCaption.textContent='Output name'; nameLabel.append(nameCaption,name);
    const kindLabel=document.createElement('label'); kindLabel.className='script-property-field';
    const kindCaption=document.createElement('span'); kindCaption.textContent='Output type'; kindLabel.append(kindCaption,kind);
    row.append(header,nameLabel,kindLabel);section.append(row);
  }
  const add=document.createElement('button');add.type='button';add.className='property-add-button';add.textContent='Add output';add.disabled=outputs.length>=29;
  add.addEventListener('click',()=>{
    let n=1;while(outputs.some(p=>p.name===`channel${n}`))n++;
    const id=`script-out-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
    try{save([...outputs,{id,name:`channel${n}`,kind:'heightmap'}]);}catch(error){setMessage(error.message,true);}
  });
  section.append(add);pane.append(section);
}
