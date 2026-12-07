import { pbrExportImage } from "../materials/pbr-export-maps.js";
import { evaluateNormalGenerator } from "../../shared/normal-map-preview.js";
import { isPreviewTarget } from "../../../engine/core/graph.js";
import { sampleExportTexture } from "../materials/material-texture-sampling.js";
import { dispatchEvaluation } from "../../evaluation/evaluate.js";
import { setMessage } from "../../graph/model.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { heightmapToPng16 } from "../heightmaps/heightmap-16bit.js";
import { materialExportData } from "../materials/material-export.js";
import { zipFiles } from "../shared/zip-export.js";
import { pbrFileStem, heightNormalRgba, roughnessRgba } from "../materials/pbr-package.js";
import { downloadBytes } from "../shared/download.js";
import { rgbaPngBytes, decodeMaterialTexture } from "../materials/texture-encoding.js";
import { evaluateScalarMapGenerator, grayscaleMapRgba } from "../materials/scalar-maps.js";
import { evaluateSelectedMaterial } from "../materials/selected-source.js";
import { createExportManifest, exportManifestFile } from "../shared/export-manifest.js";

/** One-click package reuses the existing heightmap, material and preset encoders. */
export function exportUnifiedTerrain(nodeId, portId, options = null) {
  const graph = options?.sourceGraph ?? visibleGraph();
  const seamless = isPreviewTarget(graph.nodes.find(node => node.id === nodeId));
  const syntheticId = "__unified_export_output__";
  if (!seamless && graph.nodes.some(node => node.id === syntheticId)) {
    setMessage("Reserved unified export ID is already in use.", true);
    return;
  }
  const exportGraph = seamless ? graph : {
    nodes: [...graph.nodes, { id: syntheticId, type: "output", parameters: {} }],
    connections: [...graph.connections, {
      from: { node: nodeId, output: portId },
      to: { node: syntheticId, input: "heightmap" },
    }],
  };
  setMessage("Preparing complete terrain package");
  dispatchEvaluation([{
    key: "unified-export", phase: "Unified terrain export", graph: exportGraph,
    outputNodeId: seamless ? nodeId : syntheticId,
    expanded: !!options?.sourceGraph,
  }], async results => {
    const result = results.find(item => item.key === "unified-export");
    if (!result?.result) {
      setMessage(`Export failed: ${result?.error ?? "No terrain produced"}`, true);
      return;
    }
    try {
      const source = result.result;
      const terrain = source;
      const entries = [];
      const stem = options?.stem ?? pbrFileStem(nodeId);
      const channels = options?.channels ?? { Height: true, Normal: true, Albedo: true, Bump: false, Roughness: true };
      // Prefer the actual baked PBR maps displayed by Terrain Output (Material).
      // Only an explicitly selected different source requires graph reevaluation.
      let materialSource = source;
      if (options?.albedoSource && (channels.Albedo || channels.Normal || channels.Roughness || channels.Bump)) {
        // The unified export evaluates the selected HEIGHT source, not the
        // Terrain Output (Material) node. Its result therefore cannot contain
        // the attached PBR maps, even when the selected material is directly
        // connected to that Terrain Output. Always evaluate the selected
        // material source with the selected heightmap.
        materialSource = evaluateSelectedMaterial(graph, { node: nodeId, output: portId }, options.albedoSource, !!options.sourceGraph);
      }
      const bakedPbr = channel => pbrExportImage(materialSource, channel);
      const addBakedPbr = async (channel, filename) => {
        const map = bakedPbr(channel);
        if (!map) return false;
        const raster = map;
        entries.push({ name: `${stem}_${filename}.png`, data: await rgbaPngBytes(raster.width, raster.height, raster.rgba) });
        return true;
      };
      const stops=materialSource.metadata?.materialLayers;
      let materialBundle=null;
      if(Array.isArray(stops)&&stops.length&&(channels.Albedo||channels.Normal||channels.Bump||channels.Roughness)){
        const mapKeys=["texture","roughnessMap","metallicMap","normalMap","bumpMap","aoMap"];
        const decoded=await Promise.all(stops.map(async stop=>Object.fromEntries(await Promise.all(mapKeys.map(async key=>[key,await decodeMaterialTexture(stop,key)])))));
        const sampleMap=(stop,u,v,key)=>{
          const pixels=decoded[stops.indexOf(stop)]?.[key];
          return pixels?sampleExportTexture(pixels,stop,u,v):null;
        };
        materialBundle=materialExportData(materialSource,(stop,u,v)=>sampleMap(stop,u,v,"texture"),{width:source.width,height:source.height,sampleChannel:sampleMap});
      }
      const addRaster=async(filename,rgba)=>entries.push({name:`${stem}_${filename}.png`,data:await rgbaPngBytes(source.width,source.height,rgba)});
      // Height is the primary PBR terrain displacement map (16-bit lossless PNG).
      if (channels.Height) entries.push({ name: `${stem}_Height.png`, data: heightmapToPng16(terrain) });
      if (channels.Normal) {
        if (options?.normalNodeId) {
          const map = evaluateNormalGenerator(options.normalNodeId, options.sourceGraph ?? null);
          const raster = map;
          entries.push({ name: `${stem}_Normal.png`, data: await rgbaPngBytes(raster.width, raster.height, raster.rgba) });
        } else if (!await addBakedPbr("normal", "Normal") && materialBundle?.normal) {
          await addRaster("Normal",materialBundle.normal);
        } else if (!bakedPbr("normal") && !materialBundle?.normal) {
          const raster = { width: source.width, height: source.height, rgba: heightNormalRgba(source) };
          entries.push({ name: `${stem}_Normal.png`, data: await rgbaPngBytes(raster.width, raster.height, raster.rgba) });
        }
      }
      if (channels.Bump) {
        const map = options?.bumpNodeId ? evaluateScalarMapGenerator(options.bumpNodeId, "bumpMap", options.sourceGraph ?? null) : null;
        if (map) {
          const raster = map;
          entries.push({ name: `${stem}_Bump.png`, data: await rgbaPngBytes(raster.width, raster.height, raster.rgba) });
        } else if (!await addBakedPbr("bump", "Bump") && materialBundle?.bump) {
          await addRaster("Bump",materialBundle.bump);
        } else if (!bakedPbr("bump") && !materialBundle?.bump) {
          const raster = { width: source.width, height: source.height, rgba: grayscaleMapRgba(source) };
          entries.push({ name: `${stem}_Bump.png`, data: await rgbaPngBytes(raster.width, raster.height, raster.rgba) });
        }
      }
      if (channels.Roughness) {
        if (options?.roughnessNodeId) {
          const map = evaluateScalarMapGenerator(options.roughnessNodeId, "roughnessMap", options.sourceGraph ?? null);
          const raster = map;
          entries.push({ name: `${stem}_Roughness.png`, data: await rgbaPngBytes(raster.width, raster.height, raster.rgba) });
        } else if (!await addBakedPbr("roughness", "Roughness") && materialBundle) await addRaster("Roughness",roughnessRgba(materialBundle));
        else if (!bakedPbr("roughness") && !materialBundle) throw new Error("Roughness selected but source contains no exportable Roughness map");
      }
      if (channels.Albedo && !await addBakedPbr("albedo", "Albedo") && !Array.isArray(materialSource.metadata?.materialLayers)) throw new Error("Albedo selected but source contains no exportable Albedo map");
      if(channels.Albedo&&!bakedPbr("albedo")&&materialBundle)await addRaster("Albedo",materialBundle.colors);
      // Never silently omit a requested map. Check the actual ZIP entries.
      for (const [channel, active] of Object.entries(channels)) {
        if (active && !entries.some(entry => entry.name === `${stem}_${channel}.png`))
          throw new Error(`${channel} was selected but could not be generated. Check its source.`);
      }
      if (!entries.length) throw new Error("No export components selected or available. Select components in the export dialog.");
      const outputNode=graph.nodes.find(node=>node.id===nodeId);
      entries.push(exportManifestFile(createExportManifest({
        category:"terrain-packages",assetType:"unified-terrain",name:stem,
        source:{nodeId,nodeType:outputNode?.type,outputPort:portId},
        files:entries.map(entry=>({path:entry.name,encoding:entry.name.endsWith("Height.png")?"PNG 16-bit":"PNG RGBA8"})),
        details:{width:terrain.width,height:terrain.height,channels:Object.fromEntries(Object.entries(channels).filter(([,active])=>active))},
      })));
      downloadBytes(zipFiles(entries), `${stem}.zip`, "application/zip");
      setMessage(`Exported unified terrain package (${entries.length} files).`);
    } catch (error) {
      setMessage(`Unified export failed: ${error.message}`, true);
    }
  });
}
