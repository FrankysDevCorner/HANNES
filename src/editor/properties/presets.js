import { libraryDialog, libraryConfirm } from "../shared/dialogs/form-dialog.js";
import { commitGroupEdit } from "../groups/boundary.js";
import { nodeAt } from "../graph/model.js";
import { render } from "../graph/node-view.js";
import { showProperties } from "../graph/selection.js";
import { evaluate } from "../evaluation/evaluate.js";
import { normalizeParameterValue } from "./parameters/parameter-controls.js";
import { setMessage } from "../app/status-message.js";

import { examples } from "./starter-presets.js";

function checked(p, value) {
  if (p.type === "enum" && p.options.includes(value)) return value;
  if (p.type === "boolean" && typeof value === "boolean") return value;
  if (p.type === "color" && /^#[a-f0-9]{6}$/i.test(value)) return value;
  if (["number","integer"].includes(p.type) && typeof value === "number") return normalizeParameterValue(p,value);
  throw Error("Incompatible value for " + p.label);
}
export function renderPresets(pane, node, def) {
  if (["group","script-heightmap","terrain-composer","world","resolution-resample"].includes(node.type)) return;
  const fields = def.parameters.filter(p => ["integer","number","boolean","enum","color"].includes(p.type)
    && !["resolution","tileResolution","coordinateSpace"].includes(p.id));
  if (!fields.length) return;
  const key = "hannes-presets-v1:" + node.type;
  const defaults = examples[node.type] ?? [];
  const box = document.createElement("details");
  box.className = "parameter-presets";
  box.innerHTML = '<summary title="Parameter presets (Shift+P)" aria-keyshortcuts="Shift+P">Parameter presets</summary><select aria-label="Choose preset"></select><output class="preset-changes" aria-live="polite"></output><div><button>Apply</button><button>Save as…</button><button class="hannes-remove">Delete</button></div><small>Local settings only. Resolution, images and custom data stay unchanged.</small>';
  const list = box.querySelector("select");
  const [apply,save,remove] = box.querySelectorAll("button");
  const read = () => {
    const rows = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(rows) || rows.some(r => !r || typeof r.name !== "string" || !r.values)) throw Error("Invalid preset data.");
    return rows;
  };
  const preview = box.querySelector("output");
  let rows = [];
  function changes() {
    const values = rows[list.selectedIndex]?.values ?? {};
    const matching = fields.filter(p => Object.hasOwn(values, p.id));
    if (!matching.length) throw Error("No matching parameters.");
    return matching
      .map(p => ({label:p.label, id:p.id, before:node.parameters[p.id] ?? p.default,
        after:checked(p, values[p.id])}))
      .filter(change => change.before !== change.after);
  }
  function updatePreview() {
    remove.disabled = list.disabled || list.selectedIndex < defaults.length;
    apply.disabled = true;
    preview.textContent = "";
    if (list.disabled) return;
    try {
      const edits = changes();
      apply.disabled = edits.length === 0;
      const lines = edits.map(c => c.label + " " + c.before + " → " + c.after);
      preview.textContent = edits.length ? lines.join(" · ") : "Already applied";
    } catch (error) {
      preview.textContent = error.message;
    }
  }
  function refresh(index = 0) {
    try { rows = [...defaults, ...read()]; }
    catch { rows = defaults; save.disabled = true; box.querySelector("small").textContent = "Local storage unavailable."; }
    list.replaceChildren();
    rows.forEach((row,i) => list.add(new Option(row.name, String(i))));
    if (!rows.length) list.add(new Option("No saved presets", ""));
    list.disabled = apply.disabled = !rows.length;
    list.selectedIndex = Math.min(index,list.length-1);
    updatePreview();
  }
  list.onchange = updatePreview;
  box.ontoggle = updatePreview;
  box.addEventListener("hannes:refresh-preset", updatePreview);
  apply.onclick = () => {
    try {
      if (nodeAt(node.id) !== node) return;
      const {name} = rows[list.selectedIndex];
      const next = Object.fromEntries(changes().map(c => [c.id, c.after]));
      if (!Object.keys(next).length) return;
      if (commitGroupEdit(() => { Object.assign(node.parameters,next); }) === false) return;
      render();
      showProperties(node.id);
      const updated = pane.querySelector(".parameter-presets");
      if (updated && nodeAt(node.id) === node) {
        updated.open = true;
        const select = updated.querySelector("select");
        select.value = list.value;
        select.dispatchEvent(new Event("change"));
      }
      evaluate();
      setMessage("Applied " + name + ". Undo to revert.");
    } catch (e) { setMessage(e.message,true); }
  };
  save.onclick = async () => {
    const result = await libraryDialog("Save " + def.label + " preset", [{key:"name",label:"Preset name",maxLength:60,required:true}]);
    if (!result?.name || nodeAt(node.id) !== node) return;
    try {
      const own = read();
      if ([...defaults,...own].some(r => r.name.toLowerCase() === result.name.toLowerCase())) throw Error("Choose a different preset name.");
      const values = Object.fromEntries(fields.map(p => [p.id,checked(p,node.parameters[p.id] ?? p.default)]));
      own.push({name:result.name,values});
      localStorage.setItem(key,JSON.stringify(own));
      refresh(defaults.length + own.length - 1);
    } catch (e) { setMessage("Preset not saved: " + e.message,true); }
  };
  remove.onclick = async () => {
    const row = rows[list.selectedIndex];
    if (!row || defaults.includes(row) || !await libraryConfirm("Delete preset", "Delete " + row.name + "?", "Delete")) return;
    try {
      localStorage.setItem(key,JSON.stringify(read().filter(r => r.name !== row.name)));
      refresh();
    } catch (e) { setMessage(e.message,true); }
  };
  refresh();
  pane.append(box);
}
