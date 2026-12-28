import { definition } from "./definition.js";
import { requireTerrain } from "../placement.js";

export function spawnParameters(parameters = {}) {
  const values = {};
  for (const spec of definition.parameters) {
    const value = parameters[spec.id] === undefined ? spec.default : parameters[spec.id];
    const valid = spec.type === "boolean" ? typeof value === "boolean"
      : Number.isFinite(value) && value >= spec.min && value <= spec.max;
    if (!valid) throw new RangeError("Invalid Player Spawn parameter: " + spec.id);
    values[spec.id] = value;
  }
  return values;
}

export function playerSpawn(field, parameters = {}) {
  requireTerrain(field);
  spawnParameters(parameters);
  // A marker, not a terrain modifier: preserve all material and terrain data.
  return field;
}

// Godot's forward is -Z. Positive Y-axis rotation turns it toward -X.
export function spawnDirection(yaw) {
  const angle = yaw * Math.PI / 180;
  return { x: -Math.sin(angle), y: -Math.cos(angle) };
}

export function spawnYawToward(origin, target) {
  const x = target.x - origin.x, y = target.y - origin.y;
  if (Math.hypot(x, y) < .0001) return null;
  return Math.round(Math.atan2(-x, -y) * 180 / Math.PI);
}
