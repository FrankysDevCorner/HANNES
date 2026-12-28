import { number, terrainInput, terrainOutput } from "../placement.js";

export const definition = {
  type: "player-spawn", label: "Player Spawn", category: "Game Design", gameOnly: true,
  native: { category: "A", implemented: true, generator: false },
  description: "Set the player's starting position and facing direction in HANNES Game. Connect terrain, then choose Place spawn in 3D View. The terrain is unchanged.",
  inputs: [terrainInput], outputs: [terrainOutput],
  parameters: [
    { id: "placed", label: "Spawn placed", type: "boolean", default: false },
    number("x", "Position X", .5, 0, 1, .001),
    number("y", "Position Y", .5, 0, 1, .001),
    number("yaw", "Facing (°)", 0, -180, 180, 1)
  ]
};
