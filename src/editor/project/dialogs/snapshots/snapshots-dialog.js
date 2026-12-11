import { libraryConfirm } from '../../../shared/dialogs/form-dialog.js';
import { previewPixels } from "../../../evaluation/previews/preview.js";
import { setMessage } from "../../../graph/model.js";
import { captureHistory, commitHistory } from "../../history-controller.js";
import { parseProject } from "../../project.js";
import { MAX_SNAPSHOTS, encodeSnapshotProject, makeSnapshot } from "../../snapshots.js";
import { $, editorState } from "../../../app/state.js";

export function bindSnapshotsDialog(currentProject, applyLoadedProject) {
  $("snapshots-action").onclick = () => {
    $("snapshot-modal").hidden = false;
    renderSnapshots(applyLoadedProject);
    $("snapshot-name").focus();
  };
  $("snapshot-close").onclick = () => {
    $("snapshot-modal").hidden = true;
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("snapshot-modal").hidden) $("snapshot-modal").hidden = true;
  });
  $("snapshot-form").onsubmit = (e) => {
    e.preventDefault();
    try {
      const project = currentProject();
      let thumbnail = null;
      if (editorState.snapshotPreview) {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 96;
          const ctx = canvas.getContext("2d");
          const image = ctx.createImageData(96, 96);
          image.data.set(previewPixels(editorState.snapshotPreview, 96));
          ctx.putImageData(image, 0, 0);
          thumbnail = canvas.toDataURL("image/png");
        } catch {}
      }
      const entry = makeSnapshot(
        project,
        $("snapshot-name").value,
        $("snapshot-description").value,
        thumbnail,
      );
      const next = [...editorState.snapshots, entry];
      encodeSnapshotProject(project, next);
      editorState.snapshots = next;
      e.target.reset();
      renderSnapshots(applyLoadedProject);
      $("snapshot-status").textContent = "Snapshot created. Save project to keep it.";
    } catch (error) {
      $("snapshot-status").textContent = error.message;
    }
  };
}

function renderSnapshots(applyLoadedProject) {
  const list = $("snapshot-list");
  list.replaceChildren();
  $("snapshot-create").disabled = editorState.snapshots.length >= MAX_SNAPSHOTS;
  $("snapshot-count").textContent = `${editorState.snapshots.length} / ${MAX_SNAPSHOTS} snapshots`;
  [...editorState.snapshots].reverse().forEach((entry) => {
    const row = document.createElement("article");
    row.className = "snapshot-entry";
    if (entry.thumbnail) {
      const image = document.createElement("img");
      image.src = entry.thumbnail;
      image.alt = "Terrain snapshot";
      row.append(image);
    }
    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = entry.name;
    const date = document.createElement("small");
    date.textContent = new Date(entry.createdAt).toLocaleString();
    const desc = document.createElement("p");
    desc.textContent = entry.description;
    info.append(title, date, desc);
    row.append(info);
    const actions = document.createElement("div");
    actions.className = "snapshot-actions";
    const restore = document.createElement("button");
    restore.textContent = "Restore";
    restore.onclick = async () => {
      if (
        !await libraryConfirm("Restore snapshot",
          `Restore "${entry.name}"? Unsaved graph changes will be replaced (Undo is available).`,
          "Restore",
        )
      )
        return;
      if (!editorState.snapshots.includes(entry)) return;
      try {
        const loaded = parseProject(JSON.stringify(entry.project));
        const before = captureHistory();
        applyLoadedProject(loaded);
        commitHistory(before);
        $("snapshot-modal").hidden = true;
        setMessage(`Snapshot restored: ${entry.name}`);
      } catch (error) {
        setMessage(error.message, true);
      }
    };
    const remove = document.createElement("button");
    remove.textContent = "Delete";
    remove.onclick = async () => {
      if (!await libraryConfirm("Delete snapshot", `Delete snapshot "${entry.name}"?`, "Delete")) return;
      editorState.snapshots = editorState.snapshots.filter((s) => s !== entry);
      renderSnapshots(applyLoadedProject);
    };
    actions.append(restore, remove);
    row.append(actions);
    list.append(row);
  });
}
