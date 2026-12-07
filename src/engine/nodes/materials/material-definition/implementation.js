import {requireInput} from "../../shared/adapters/require-input.js";
import {materialStops} from "../../shared/algorithms/materials/material-layers.js";
import {applyMaterialData} from "../material-apply/implementation.js";
export function execute(inputs, params = {}) {
  const terrain = requireInput(inputs,"heightmap");
  if (!Number.isInteger(terrain.width) || !Number.isInteger(terrain.height) || terrain.width < 1 || terrain.height < 1 || terrain.data?.length !== terrain.width * terrain.height) throw new TypeError("invalid terrain");
  const layers = materialStops({layers:[{height:0,name:params.name ?? "Sandstone",color:params.color ?? "#b58b62",roughness:params.roughness ?? 0.85,metallic:params.metallic ?? 0,normalStrength:params.normalStrength ?? 1}]});
  const material = {kind:"material",width:terrain.width,height:terrain.height,metadata:{materialLayers:layers,materialWeightMaps:[new Uint8Array(terrain.data.length).fill(255)]}};
  return {heightmap:applyMaterialData(terrain,material),material};
}
