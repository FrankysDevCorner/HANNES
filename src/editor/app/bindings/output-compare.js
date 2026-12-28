import { chooseMainOutput } from "../../evaluation/main-output-selector.js";
/** Main-output selector and before/after comparison controls. */
import { evaluate, refreshComparison } from "../../evaluation/evaluate.js";
import { notify3DSculptAvailability } from "../sculpt-3d.js";
import { $, compareChoice } from "../state.js";

export function bindOutputAndCompare() {
  document.addEventListener("hannes:comparison-shown", refreshComparison);
  $("main-output-select").addEventListener("change", (event) => {
    chooseMainOutput(event.target.value);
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
