import {definition as layoutDefinition} from "./settlement-layout/definition.js";
import {settlementLayout} from "./settlement-layout/implementation.js";
import {definition as exclusion} from "./exclusion-zone/definition.js";
import {exclusionZone} from "./exclusion-zone/implementation.js";
import {definition as bridge} from "./bridge-anchors/definition.js";
import {bridgeAnchors} from "./bridge-anchors/implementation.js";
import {definition as settlementDefinition} from "./settlement/definition.js";
import {settlement} from "./settlement/implementation.js";
import { definition as road } from "./road-path/definition.js";
import { definition as river } from "./river-path/definition.js";
import { roadPath, riverPath } from "./road-path/implementation.js";
import { definition } from "./building-pad/definition.js";
import { buildingPad } from "./building-pad/implementation.js";
import { requireInput } from "../require-input.js";

export const definitions = [definition, road, river, exclusion, bridge, settlementDefinition, layoutDefinition];
export const executors = {
  "settlement-layout": (inputs,params)=>settlementLayout(requireInput(inputs,"heightmap"),inputs.area,inputs.exclusion,params),
  "exclusion-zone": (inputs,params)=>exclusionZone(requireInput(inputs,"heightmap"),params),
  "bridge-anchors": (inputs,params)=>bridgeAnchors(requireInput(inputs,"heightmap"),params),
  "settlement": (inputs,params)=>settlement(requireInput(inputs,"heightmap"),params),
  "river-path": (inputs, params) => riverPath(requireInput(inputs, "heightmap"), params),
  "road-path": (inputs, params) => roadPath(requireInput(inputs, "heightmap"), params),
  "building-pad": (inputs, params) => buildingPad(requireInput(inputs, "heightmap"), params),
};
