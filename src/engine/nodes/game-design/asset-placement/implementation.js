import {definition} from "./definition.js";
import {placementParameters,requireTerrain} from "../placement.js";
export function assetPlacement(field,params={}) {
  requireTerrain(field);
  placementParameters(definition,params);
  return field;
}
