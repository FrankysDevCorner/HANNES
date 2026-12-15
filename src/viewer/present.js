import { $ } from "../shared/dom.js";
import { craterPlacementTarget } from "../editor/app/crater-placement.js";
import { setMessage } from "../editor/app/status-message.js";
import { editorState } from "../editor/app/state.js";

export function bindPresentation() {
  $("present-terrain").onclick = () => {
    if (!editorState.snapshotPreview) return setMessage("Connect a terrain output and wait for the preview first.");
    if (editorState.padEdit) return setMessage("Choose Done before presenting the terrain.", true);
    if ($("terrain-sculpt-enable").checked || craterPlacementTarget()) {
      setMessage("Finish sculpting or crater placement before presenting.",true);
      return;
    }
    const view = $("three"), spin = $("terrain-spin"), original = spin.checked;
    const anchor = document.createComment("3D viewport");
    view.before(anchor);
    const dialog = document.createElement("dialog");
    dialog.id = "terrain-presentation";
    dialog.setAttribute("role","dialog");
    dialog.setAttribute("aria-label","Terrain presentation");
    dialog.innerHTML = '<div><button>Auto-rotate</button><button>Reset camera</button><button>Exit · Esc</button></div>';
    const [rotate,reset,exit] = dialog.querySelectorAll("button");
    const sync = () => rotate.setAttribute("aria-pressed",String(spin.checked));
    sync();
    rotate.onclick = () => { spin.checked = !spin.checked; sync(); };
    reset.onclick = () => $("terrain-reset").click();
    exit.onclick = () => dialog.close();
    let timer;
    function wake() {
      dialog.classList.remove("quiet");
      clearTimeout(timer);
      timer = setTimeout(() => dialog.classList.add("quiet"),2200);
    }
    dialog.onpointermove = dialog.onpointerdown = wake;
    dialog.onkeydown = e => {
      e.stopPropagation();
      wake();
      if (e.key === "Escape") { e.preventDefault(); dialog.close(); }
    };
    dialog.onclose = () => {
      clearTimeout(timer);
      spin.checked = original;
      anchor.replaceWith(view);
      dialog.remove();
      $("present-terrain").focus({preventScroll:true});
    };
    dialog.tabIndex = -1;
    dialog.prepend(view);
    document.body.append(dialog);
    dialog.showModal();
    dialog.focus();
    wake();
  };
}
