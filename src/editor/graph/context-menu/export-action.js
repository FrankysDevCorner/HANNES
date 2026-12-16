import { nodeExportModes } from "../../export/dialogs/export-modes.js";
import { openNodeExportDialog } from "../../export/dialogs/node-export-dialog.js";

export function nodeExportAction(node, definition) {
  return nodeExportModes(node, definition).length ? () => openNodeExportDialog(node.id) : null;
}
