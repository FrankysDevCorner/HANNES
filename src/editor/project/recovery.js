import { PROJECT_VERSION } from "./project.js";
import { $, editorState, history } from "../app/state.js";
import { setMessage } from "../app/status-message.js";
import { setProjectSnapshots } from "./dialogs/snapshots/snapshots-dialog.js";
import { libraryConfirm } from "../shared/dialogs/form-dialog.js";
import { decodeSnapshotProject, encodeSnapshotProject } from "./snapshots.js";
import { updateHistoryButtons } from "./history-controller.js";

function openStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(`hannes-recovery-v${PROJECT_VERSION}`, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("drafts", {keyPath:"id"}).createIndex("time", "time");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Keep one record per editing session. Prune within the same transaction, including across tabs.
function transaction(db, action, data, limit) {
  return new Promise((resolve, reject) => {
    const readOnly = ["list", "read", "latest"].includes(action);
    const tx = db.transaction("drafts", readOnly ? "readonly" : "readwrite");
    const drafts = tx.objectStore("drafts");
    let result = [];
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error);
    if (action === "read") {
      const request = drafts.get(data);
      request.onsuccess = () => { result = request.result; };
      return;
    }
    if (action === "remove") {
      drafts.delete(data);
      return;
    }
    if (action === "write") drafts.put(data);
    const index = drafts.index("time");
    const cursor = action === "list" ? index.openCursor(null, "prev") : index.openKeyCursor(null, "prev");
    let count = 0;
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) return;
      if (action === "latest") { result = row.key; return; }
      if (action === "list") {
        const {id,time,count} = row.value;
        result.push({id,time,count});
      } else if (++count > limit) drafts.delete(row.primaryKey);
      row.continue();
    };
    if (action === "latest") result = null;
  });
}

export function bindRecovery(currentProject, apply) {
  const hint = $("recovery-hint"), box = $("project-settings-modal");
  const toggle = $("recovery-enabled"), interval = $("recovery-interval"), limit = $("recovery-limit");
  const list = $("recovery-list"), status = $("recovery-last"), error = $("recovery-error");
  const offKey = "hannes-recovery-off", intervalKey = "hannes-recovery-seconds", limitKey = "hannes-recovery-sessions";
  let db, timer, session, failed = false, dirty = false;
  function preference(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function remember(key, value) {
    try { localStorage.setItem(key, String(value)); }
    catch { error.hidden = false; error.textContent = "This preference applies only until you reload."; }
  }
  function syncControls() {
    toggle.checked = preference(offKey) !== "true";
    for (const [control,key] of [[interval,intervalKey],[limit,limitKey]]) {
      const value = preference(key);
      if ([...control.options].some(o => o.value === value)) control.value = value;
    }
    interval.disabled = !toggle.checked;
  }
  syncControls();
  let keep = Number(limit.value);
  const stamp = time => new Date(time).toLocaleString();
  function showLast(time) {
    status.textContent = time ? "Last copy · " + stamp(time) : "No local copies yet.";
    status.dataset.time = time ? String(time) : "";
  }
  function warning() {
    error.hidden = false;
    error.textContent = "Local recovery unavailable. Save your project to a file.";
    if (!failed) setMessage(error.textContent, true);
    failed = true;
  }
  function newSession() {
    session = Date.now() + "-" + Math.random().toString(36).slice(2);
    hint.hidden = true;
    dirty = false;
  }
  newSession();
  function cancelTimer() {
    clearTimeout(timer);
    timer = null;
  }
  function flush() {
    cancelTimer();
    if (!dirty || !toggle.checked || !db) return;
    const {graph, snapshots} = editorState;
    dirty = false;
    if (!(graph.nodes.length || graph.frames?.length || snapshots.length)) return;
    try {
      const text = encodeSnapshotProject(currentProject(), snapshots);
      const data = {id:session, time:Date.now(), count:graph.nodes.length, text};
      transaction(db, "write", data, keep).then(() => {
        if (failed) error.hidden = true;
        failed = false;
        showLast(data.time);
        if (box.open) refresh();
      }).catch(warning);
    } catch { warning(); }
  }
  // Start one timer on the first change so continuous edits cannot postpone a copy indefinitely.
  function schedule() {
    hint.hidden = true;
    if (!toggle.checked) return;
    dirty = true;
    if (!timer) timer = setTimeout(flush, Number(interval.value) * 1000);
  }
  document.addEventListener("hannes:edited", schedule);
  $("terrain-material").addEventListener("change", e => { if (e.isTrusted) schedule(); });
  $("project-settings-preview")?.addEventListener("change", schedule);
  document.addEventListener("hannes:project-switch", () => { flush(); newSession(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
  window.addEventListener("pagehide", flush);
  window.addEventListener("storage", event => {
    if (![offKey,intervalKey,limitKey].includes(event.key)) return;
    syncControls();
    keep = Number(limit.value);
    cancelTimer();
    if (dirty) schedule();
  });
  const ready = openStore().then(async store => {
    db = store;
    const time = await transaction(db, "latest");
    showLast(time);
    if (dirty) schedule();
    else if (toggle.checked && time && !editorState.graph.nodes.length) {
      hint.hidden = false;
      hint.textContent = "Recover project · " + stamp(time);
    }
  }).catch(() => {
    toggle.disabled = interval.disabled = limit.disabled = true;
    warning();
  });
  document.addEventListener("hannes:settings-open", () => ready.then(refresh));
  hint.onclick = () => {
    $("project-settings-action").click();
    $("settings-tab-project").click();
    requestAnimationFrame(() => {
      $("recovery-settings").scrollIntoView({block:"start"});
      (list.querySelector("button") || toggle).focus({preventScroll:true});
    });
  };
  toggle.onchange = () => {
    interval.disabled = !toggle.checked;
    cancelTimer();
    dirty = false;
    hint.hidden = true;
    remember(offKey, !toggle.checked);
    if (toggle.checked && editorState.graph.nodes.length) schedule();
  };
  interval.onchange = () => {
    remember(intervalKey,interval.value);
    cancelTimer();
    if (dirty) schedule();
  };
  limit.onchange = async () => {
    const next = Number(limit.value);
    if (next < keep) {
      if (!await libraryConfirm("Keep fewer sessions", "Keep only the latest " + next +
        (next === 1 ? " session? " : " sessions? ") + "Older recovery copies will be deleted from this browser.", "Continue")) {
        limit.value = String(keep);
        return;
      }
      try { await transaction(db,"trim",null,next); }
      catch { limit.value = String(keep); warning(); return; }
    }
    keep = next;
    remember(limitKey,keep);
    refresh();
  };
  async function restore(row) {
    if ((editorState.graph.nodes.length || editorState.graph.frames?.length || editorState.snapshots.length) &&
        !await libraryConfirm("Restore project", "Replace the open project and its undo history? Save a file first to keep it.", "Restore")) return;
    try {
      const copy = await transaction(db, "read", row.id);
      if (!copy || copy.time !== row.time) {
        await refresh();
        error.hidden = false;
        error.textContent = "This copy changed. Choose a session again.";
        return;
      }
      const loaded = decodeSnapshotProject(copy.text);
      document.dispatchEvent(new Event("hannes:project-switch"));
      apply(loaded);
      setProjectSnapshots(loaded.snapshots);
      history.reset();
      updateHistoryButtons();
      box.close();
      setMessage("Project recovered. Save a file to keep a permanent copy.");
    } catch (e) { error.hidden = false; error.textContent = "Restore failed: " + e.message; }
  }
  async function remove(row) {
    if (!await libraryConfirm("Delete recovery copy", "Remove the copy from " + stamp(row.time) + "?", "Delete")) return;
    try {
      await transaction(db,"remove",row.id);
      await refresh();
    } catch { warning(); }
  }
  async function refresh() {
    if (!db) return;
    try {
      const rows = await transaction(db, "list");
      showLast(rows[0]?.time);
      if (!hint.hidden) {
        if (rows.length) hint.textContent = "Recover project · " + stamp(rows[0].time);
        else hint.hidden = true;
      }
      list.replaceChildren();
      for (const row of rows) {
        const line = document.createElement("div"), name = document.createElement("span");
        name.textContent = stamp(row.time) + " · " + row.count + (row.count === 1 ? " node" : " nodes");
        const open = document.createElement("button"), del = document.createElement("button");
        open.type = del.type = "button";
        open.textContent = "Restore";
        del.className = "hannes-remove";
        del.textContent = "Delete";
        open.onclick = () => restore(row);
        del.onclick = () => remove(row);
        line.append(name,open,del);
        list.append(line);
      }
    } catch { warning(); }
  }
}
