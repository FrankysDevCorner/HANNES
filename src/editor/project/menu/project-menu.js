import { openTerrainWizard } from "../terrain-wizard.js";
import { $ } from "../../../shared/dom.js";
import { resetGraph } from "../../graph/reset-graph.js";
import { decorateContextAction } from "../../shared/menus/action-icons.js";

const actionIcons = {
  "new-project": "custom",
  "load-project": "open",
  "save-project": "save",
  "export-portable-project": "export",
  "import-portable-project": "import",
  "snapshots-action": "snapshot",
  "project-settings-action": "settings",
  "reset-graph": "reset",
};

export function bindProjectMenu() {
  for (const [id, icon] of Object.entries(actionIcons)) decorateContextAction($(id), icon);
  $("new-project").onclick = openTerrainWizard;
  $("reset-graph").onclick = resetGraph;
}
