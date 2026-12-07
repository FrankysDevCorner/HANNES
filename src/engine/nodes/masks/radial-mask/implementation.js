import { tiledGenerator } from "../../shared/algorithms/seamless/tile-mosaic.js";
import { radialMask } from "../../shared/algorithms/compositing/masks.js";

export const execute = (_inputs, parameters) => tiledGenerator(radialMask, { seeded: false })(parameters);
