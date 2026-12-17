import { definition as multiChannelOutputDefinition } from "../../output/multi-channel-output/definition.js";
import { definition as outputDefinition } from "../../output/output/definition.js";
import { definition as terrainOutputSimpleDefinition } from "../../output/terrain-output-simple/definition.js";
import { definition as terrainOutputMaterialDefinition } from "../../output/terrain-output-material/definition.js";
import { definition as seamlessTerrainOutputDefinition } from "../../output/seamless-terrain-output/definition.js";
import { definition as seamlessTerrainDefinition } from "../../modifiers/seamless-terrain/definition.js";
import { definition as rerouteHeightmapDefinition } from "../../other/reroute-heightmap/definition.js";
import { definition as rerouteVectorFieldDefinition } from "../../other/reroute-vector-field/definition.js";
import { definition as rerouteMaterialDefinition } from "../../other/reroute-material/definition.js";
import { execute as materialOutputExecute } from "../../output/terrain-output-material/implementation.js";
/** Output, seamless terrain and reroute nodes. */
import { requireInput } from "./require-input.js";
import { applyMaterialData } from "../../materials/material-apply/implementation.js";
import { terrainOutputPreview } from "./terrain-output-preview.js";
const rerouteTypes = ["heightmap", "vector-field", "material"];
export const definitions = [
  multiChannelOutputDefinition,
  outputDefinition,
  terrainOutputSimpleDefinition,
  terrainOutputMaterialDefinition,
  seamlessTerrainOutputDefinition,
  seamlessTerrainDefinition,
  rerouteHeightmapDefinition,
  rerouteVectorFieldDefinition,
  rerouteMaterialDefinition
];

export const executors = {
  "multi-channel-output": (inputs) => ({
    terrain: inputs.terrain ?? null,
    river: inputs.river ?? null,
    sediment: inputs.sediment ?? null,
    erosion: inputs.erosion ?? null,
    flow: inputs.flow ?? null,
  }),
  "seamless-terrain": (inputs) => requireInput(inputs, "heightmap"),
  "seamless-terrain-output": (inputs) => requireInput(inputs, "heightmap"),
  output: (inputs) => terrainOutputPreview(inputs, applyMaterialData),
  "terrain-output-simple": (inputs) => requireInput(inputs, "heightmap"),
  "terrain-output-material": materialOutputExecute,
  ...Object.fromEntries(
    rerouteTypes.map((type) => [`reroute-${type}`, (inputs) => requireInput(inputs, "in")]),
  ),
};
