import { registerWindow } from '../../../shared/dialogs/window-stack.js';
import { libraryConfirm } from "../../../shared/dialogs/form-dialog.js";
import { compareSnapshots, comparisons, thumbnailFor } from "./compare.js";
import { setMessage } from "../../../graph/model.js";
import { captureHistory, commitHistory } from "../../history-controller.js";
import { parseProject } from "../../project.js";
import { MAX_PROJECT_BYTES, snapshotText, encodeSnapshotProject, makeSnapshot, planSnapshot } from "../../snapshots.js";
import { $, editorState } from "../../../app/state.js";

export function setProjectSnapshots(items) {
  editorState.snapshots = items;
  $("snapshots-badge").textContent = String(items.length);
}

function button(label, click, className = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  b.textContent = label;
  b.onclick = click;
  return b;
}

export function bindSnapshotsDialog(currentProject, applyLoadedProject, settings, downloadProject) {
  const modal = $("snapshot-modal"), form = $("snapshot-form"), list = $("snapshot-list");
  const selected = new Set();
  let cleaning = false, releaseWindow;
  const status = text => { $("snapshot-status").textContent = text; };
  const clean = $("snapshot-clean"), del = $("snapshot-delete"), compare = $("compare-snapshots");
  compare.onclick = compareSnapshots;
  setProjectSnapshots(editorState.snapshots);
  $("snapshots-action").onclick = () => {
    releaseWindow = registerWindow(modal, () => { if (cleaning) clean.click(); else $("snapshot-close").click(); });
    modal.hidden = false;
    cleaning = false;
    selected.clear();
    status("Save your project file to keep these snapshots.");
    render();
    modal.querySelector(".snapshot-body").scrollTop = 0;
    $("snapshot-name").focus();
  };
  $("snapshot-close").onclick = () => {
    releaseWindow?.();
    releaseWindow = null;
    modal.hidden = true;
    selected.clear();
    $("snapshots-action").focus();
  };
  document.addEventListener("hannes:project-switch", () => {
    form.reset();
    selected.clear();
    list.replaceChildren();
    releaseWindow?.();
    releaseWindow = null;
    modal.hidden = true;
  });

  function commit(items, message) {
    setProjectSnapshots(items);
    document.dispatchEvent(new Event("hannes:edited"));
    selected.clear();
    cleaning = false;
    status(message + " Save project to keep changes.");
    render();
  }
  form.onsubmit = async e => {
    e.preventDefault();
    try {
      const items = editorState.snapshots, config = settings();
      const {blocked,victim,ask} = planSnapshot(items, config);
      if (blocked) return status(blocked);
      const project = currentProject();
      const thumbnail = config.snapshotImages ? thumbnailFor(editorState.snapshotPreview) : null;
      const entry = makeSnapshot(project,$("snapshot-name").value,$("snapshot-description").value,thumbnail);
      const next = [...items.filter(s => s !== victim), entry];
      encodeSnapshotProject(project,next);
      if (ask && !await libraryConfirm("Replace oldest snapshot",
        'Replace “'+victim.name+'” with “'+entry.name+'”? This cannot be undone.',"Replace")) return;
      if (items !== editorState.snapshots || victim?.protected) return;
      form.reset();
      commit(next,victim ? "Snapshot replaced." : "Snapshot created.");
    } catch (error) { status(error.message); }
  };
  clean.onclick = () => {
    selected.clear();
    cleaning = !cleaning;
    render();
    clean.focus();
  };
  function updateSelection() {
    del.textContent = "Delete selected (" + selected.size + ")";
    del.disabled = !selected.size;
  }
  async function remove(entries) {
    const targets = entries.filter(s => !s.protected && editorState.snapshots.includes(s));
    if (!targets.length) return;
    const label = targets.length === 1 ? '“'+targets[0].name+'”' : targets.length+" selected snapshots";
    if (!await libraryConfirm("Delete snapshots","Delete "+label+"? This cannot be undone.","Delete")) return;
    commit(editorState.snapshots.filter(s => s.protected || !targets.includes(s)), "Selection deleted.");
  }
  del.onclick = () => remove([...selected]);
  function render() {
    const items = editorState.snapshots, config = settings();
    const {snapshotLimit:limit,snapshotWarning:warn} = config;
    const {blocked,victim,ask} = planSnapshot(items,config);
    const bytes = new TextEncoder().encode(snapshotText(currentProject(),items)).length;
    const messages = [];
    function meter(id,value,max) {
      const bar = $(id);
      bar.max = max;
      bar.value = value;
      const warning = value >= max || (warn > 0 && value/max >= warn/100);
      bar.classList.toggle("at-capacity",warning);
      return warning;
    }
    $("snapshot-count").textContent = "Snapshots · "+items.length+" / "+limit;
    $("snapshot-size").textContent = "Project JSON · "+(bytes < 1e6 ? (bytes/1000).toFixed(1)+" kB" : (bytes/1e6).toFixed(2)+" MB")+" / 32 MB";
    const full = meter("snapshot-slots",items.length,limit);
    const large = meter("snapshot-bytes",bytes,MAX_PROJECT_BYTES);
    if (blocked) messages.push(blocked);
    else if (victim) messages.push(ask ? "Limit reached. You’ll be asked before replacing “"+victim.name+"”." :
      "Next snapshot replaces “"+victim.name+"” automatically.");
    else if (full) messages.push("Approaching the snapshot limit.");
    if (large) messages.push(bytes >= MAX_PROJECT_BYTES ? "Project size limit reached. Free space before saving." : "Project size is approaching 32 MB.");
    $("snapshot-alert").textContent = messages.join(" ");
    $("snapshot-alert").hidden = !messages.length;
    $("snapshot-create").disabled = !!blocked;
    compare.disabled = comparisons().length < 2;
    compare.title = compare.disabled ? "Two previews are needed, including the current terrain if available." : "Compare two output images";
    clean.textContent = cleaning ? "Done" : "Clean up";
    clean.disabled = !items.some(s=>!s.protected);
    form.hidden = cleaning;
    compare.hidden = cleaning;
    del.hidden = !cleaning;
    updateSelection();
    list.replaceChildren(...[...items].reverse().map(rowFor));
  }
  function rowFor(entry) {
    const row = document.createElement("article");
    row.className = "snapshot-entry";
    if (cleaning) {
      const check = document.createElement("input");
      check.type = "checkbox";
      check.disabled = !!entry.protected;
      check.setAttribute("aria-label","Select "+entry.name);
      check.onchange = () => {
        if (check.checked && !entry.protected) selected.add(entry);
        else selected.delete(entry);
        updateSelection();
      };
      row.append(check);
    }
    if (entry.thumbnail) {
      const image = new Image();
      image.src = entry.thumbnail;
      image.alt = "Terrain snapshot";
      row.append(image);
    }
    const info = document.createElement("div");
    const title = document.createElement("strong"), date = document.createElement("small"), desc = document.createElement("p");
    title.textContent = entry.name;
    date.textContent = new Date(entry.createdAt).toLocaleString();
    desc.textContent = entry.description;
    info.append(title,date,desc);
    const actions = document.createElement("div");
    actions.className = "snapshot-actions";
    row.append(info,actions);
    const protect = button(entry.protected ? "Protected" : "Protect", () => {
      const next = editorState.snapshots.map(s => s === entry ? {...s,protected:!s.protected} : s);
      try {
        if (!entry.protected) encodeSnapshotProject(currentProject(),next);
        commit(next,entry.protected ? "Protection removed." : "Snapshot protected.");
      } catch (error) { status(error.message); }
    },"snapshot-protect");
    protect.setAttribute("aria-pressed",String(!!entry.protected));
    protect.title = entry.protected ? "Remove protection" : "Prevent replacement and deletion";
    protect.disabled = cleaning;
    const save = button("Export",async () => {
      save.disabled = true;
      try {
        await downloadProject(encodeSnapshotProject(JSON.stringify(entry.project),[]),
          "hannes-"+entry.name.replace(/[^a-z0-9_-]+/gi,"-"));
      } catch(error) { await libraryConfirm("Snapshot export failed",error.message,"Close"); }
      finally { save.disabled = false; }
    });
    save.title = "Download as a standalone project, including required library assets";
    if (cleaning) {
      if (entry.protected) actions.append(protect);
      actions.append(save);
      return row;
    }
    const restore = button("Restore",async () => {
      if (!await libraryConfirm("Restore snapshot",'Restore “'+entry.name+'”? Unsaved graph changes will be replaced (Undo is available).',"Restore")) return;
      if (!editorState.snapshots.includes(entry)) return;
      try {
        const loaded = parseProject(JSON.stringify(entry.project));
        // Restore the graph without rolling back project retention or resolution preferences.
        loaded.settings = {...settings(),preview:loaded.settings?.preview ?? settings().preview};
        const before = captureHistory();
        applyLoadedProject(loaded);
        commitHistory(before);
        releaseWindow?.();
    releaseWindow = null;
    modal.hidden = true;
        setMessage("Snapshot restored: "+entry.name);
      } catch (error) { status(error.message); }
    });
    const discard = button("Delete",()=>remove([entry]),"hannes-remove");
    discard.disabled = !!entry.protected;
    actions.append(protect,save,restore,discard);
    return row;
  }
}
