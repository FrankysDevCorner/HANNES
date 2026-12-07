import { isPreviewTarget } from "../../../engine/core/graph.js";
import { openProjectExportDialog } from "../../export/dialogs/project-export.js";
import { openSimpleTextureExportDialog } from "../../export/dialogs/simple-texture-export.js";
import { exportSingleNode } from "../../export/packages/single-node.js";
import { visibleGraph } from "../../groups/group-navigation.js";

export function nodeExportAction(node, definition) {
  if (node.type === "seamless-terrain-output") return () => exportSingleNode(node.id);
  if (node.type === "terrain-output-simple") {
    const source = visibleGraph().connections.find(
      edge => edge.to?.node === node.id && edge.to?.input === "heightmap",
    )?.from;
    return source ? () => openSimpleTextureExportDialog(node.id) : null;
  }
  if (isPreviewTarget(node)) return () => openProjectExportDialog(node.id, "heightmap");
  if (definition.outputs?.length) return () => exportSingleNode(node.id);
  return null;
}
