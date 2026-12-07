/** Main-output selector and before/after comparison controls. */
import { evaluate, refreshComparison } from "../../evaluation/evaluate.js";
import { notify3DSculptAvailability } from "../sculpt-3d.js";
import { $, compareChoice, editorState } from "../state.js";

export function bindOutputAndCompare() {
  $("main-output-select").addEventListener("change", (event) => {
    editorState.selectedMainOutputId = event.target.value;
    notify3DSculptAvailability();
    evaluate();
  });
  for (const side of ["before", "after"]) {
    $(`compare-${side}`).addEventListener("change", (event) => {
      compareChoice[side] = event.target.value;
      refreshComparison();
    });
  }
}
