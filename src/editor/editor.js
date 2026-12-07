/** Public API of the editor (facade over the modules in this folder). */
export { initializeEditor } from "./app/initialize-editor.js";
export {
  get3DSculptAvailability,
  begin3DSculpt,
  append3DSculpt,
  end3DSculpt,
} from "./app/sculpt-3d.js";

export { beginCraterPlacement, craterPlacementTarget, craterPlacementRadius, cancelCraterPlacement, placeCraterAt } from "./app/crater-placement.js";
