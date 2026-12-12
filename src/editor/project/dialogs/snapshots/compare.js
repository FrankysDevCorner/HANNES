import { reviewDialog } from "../../../shared/dialogs/review.js";
import { previewPixels } from "../../../evaluation/previews/preview.js";
import { editorState } from "../../../app/state.js";

export function thumbnailFor(field) {
  if (!field) return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.putImageData(new ImageData(previewPixels(field,128),128,128),0,0);
    return canvas.toDataURL("image/png");
  } catch { return null; }
}

export function comparisons() {
  const entries = editorState.snapshots.filter(s => s.thumbnail);
  const live = thumbnailFor(editorState.snapshotPreview);
  if (live) entries.push({name:"Current terrain",thumbnail:live,project:{graph:editorState.graph}});
  return entries;
}

export function compareSnapshots() {
  const entries = comparisons();
  if (entries.length < 2) return;
  const dialog = reviewDialog("Compare terrain snapshots", `
    <div class="compare-picks"><label>Left<select></select></label><label>Right<select></select></label></div>
    <div class="snapshot-wipe"><img alt="Right terrain"><img alt="Left terrain"><i></i></div>
    <input type="range" min="0" max="100" value="50" aria-label="Reveal left terrain">
    <p class="comparison-note"></p><small>Output previews at capture time. Move the slider to reveal either side.</small>`);
  const [a,b] = dialog.querySelectorAll("select");
  const [right,left] = dialog.querySelectorAll("img");
  const slider = dialog.querySelector("input");
  entries.forEach((s,i) => {
    const label = s.createdAt ? (i+1) + " · " + s.name : s.name;
    for (const select of [a,b]) select.add(new Option(label,String(i)));
  });
  // Prefer two saved views when the latest capture already matches the live preview.
  const last = entries.length - 1;
  b.selectedIndex = last > 1 && !entries[last].createdAt &&
    entries[last].thumbnail === entries[last-1].thumbnail ? last - 1 : last;
  a.selectedIndex = b.selectedIndex - 1;
  function show() {
    const x = entries[a.selectedIndex], y = entries[b.selectedIndex];
    left.src = x.thumbnail;
    right.src = y.thumbnail;
    const summary = s => s.project.graph.nodes.length + " nodes · " + s.project.graph.connections.length + " connections";
    dialog.querySelector("p").textContent = x.thumbnail === y.thumbnail ? "The two previews are identical." : summary(x) + "   →   " + summary(y);
  }
  slider.oninput = () => dialog.style.setProperty("--split",slider.value + "%");
  const wipe = dialog.querySelector(".snapshot-wipe");
  function drag(event) {
    const rect = wipe.getBoundingClientRect();
    slider.value = 100 * (event.clientX - rect.left) / rect.width;
    slider.oninput();
  }
  wipe.onpointerdown = event => {
    event.preventDefault();
    wipe.setPointerCapture(event.pointerId);
    drag(event);
  };
  wipe.onpointermove = event => { if (wipe.hasPointerCapture(event.pointerId)) drag(event); };
  a.onchange = b.onchange = show;
  show();
}
