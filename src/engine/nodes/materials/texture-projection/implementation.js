import { requireInput } from "../../shared/adapters/require-input.js";
export function projectTexture(terrain, parameters = {}) {
  if (!terrain?.data || !Number.isInteger(terrain.width) || !Number.isInteger(terrain.height))
    throw new TypeError("texture projection requires a heightmap");
  const image = terrain.metadata?.sourceColorImage;
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) || image.data?.length !== image.width * image.height * 4)
    return terrain; // No source texture: leave the terrain unchanged.
  const number = (key, fallback) => {
    const value = Number(parameters[key] ?? fallback);
    if (!Number.isFinite(value)) throw new RangeError(`Invalid ${key}`);
    return value;
  };
  const scale = number("scale", 1);
  if (scale <= 0) throw new RangeError("Texture scale must be positive");
  return {
    ...terrain,
    metadata: {
      ...terrain.metadata,
      sourceColorProjection: {
        offsetX: number("offsetX", 0), offsetY: number("offsetY", 0),
        scale, rotation: number("rotation", 0),
        wrap: parameters.wrap === "clamp" ? "clamp" : "repeat",
      },
    },
  };
}
export const execute = (inputs, parameters) => projectTexture(requireInput(inputs, "heightmap"), parameters);
