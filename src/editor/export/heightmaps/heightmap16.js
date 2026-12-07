import { dispatchEvaluation } from "../../evaluation/evaluate.js";
import { setMessage } from "../../graph/model.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { heightmapToPng16, heightmapToRaw16 } from "./heightmap-16bit.js";
import { exportFilename } from "./heightmap-export.js";
import { downloadBytes } from "../shared/download.js";
import { zipFiles } from "../shared/zip-export.js";
import { createExportManifest, exportManifestFile } from "../shared/export-manifest.js";

export function exportHeightmap16(nodeId, portId, format) {
  const syntheticId = "__export_output__",
    currentGraph = visibleGraph();
  if (currentGraph.nodes.some((n) => n.id === syntheticId)) {
    setMessage("Reserved export node ID is already in use.", true);
    return;
  }
  const exportGraph = {
    nodes: [...currentGraph.nodes, { id: syntheticId, type: "output", parameters: {} }],
    connections: [
      ...currentGraph.connections,
      { from: { node: nodeId, output: portId }, to: { node: syntheticId, input: "heightmap" } },
    ],
  };
  setMessage(`Exporting ${format.toUpperCase()} from ${nodeId}`);
  dispatchEvaluation(
    [{ key: "export", phase: "16-bit export", graph: exportGraph, outputNodeId: syntheticId }],
    (results) => {
      const entry = results.find((r) => r.key === "export");
      if (!entry?.result) {
        setMessage(`Export failed: ${entry?.error ?? "No heightmap produced"}`, true);
        return;
      }
      try {
        const bytes =
          format === "raw" ? heightmapToRaw16(entry.result) : heightmapToPng16(entry.result);
        const name = exportFilename(nodeId, portId).replace(
          /\.png$/,
          format === "raw" ? "-r16.raw" : "-16bit.png",
        );
        const outputName=name;
        const graphNode=currentGraph.nodes.find(node=>node.id===nodeId);
        const manifest=createExportManifest({
          category:"heightmaps",assetType:"heightmap",name:outputName,
          source:{nodeId,nodeType:graphNode?.type,outputPort:portId},
          files:[{path:outputName,encoding:format==="raw"?"RAW 16-bit":"PNG 16-bit",width:entry.result.width,height:entry.result.height}],
        });
        const archiveName=outputName.replace(/\.(?:png|raw)$/i,"")+'.zip';
        downloadBytes(zipFiles([{name:outputName,data:bytes},exportManifestFile(manifest)]),archiveName,"application/zip");
        setMessage(`Exported ${archiveName} · ${entry.result.width} × ${entry.result.height}`);
      } catch (error) {
        setMessage(`Export failed: ${error.message}`, true);
      }
    },
  );
}
