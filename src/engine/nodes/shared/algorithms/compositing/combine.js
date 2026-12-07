/**
 * HANNES Core Engine — combine two heightmaps.
 * Inputs must have identical dimensions. Inputs are never modified.
 */

const OPERATIONS = new Set(["add", "subtract", "absolute-difference", "multiply", "min", "max", "average", "blend", "power", "divide", "modulo", "greater", "less", "smoothstep"]);

function assertHeightmap(heightmap, name) {
  if (
    !heightmap ||
    !Number.isInteger(heightmap.width) ||
    !Number.isInteger(heightmap.height) ||
    heightmap.width < 1 ||
    heightmap.height < 1 ||
    !(heightmap.data instanceof Float32Array) ||
    heightmap.data.length !== heightmap.width * heightmap.height
  ) {
    throw new TypeError(`${name} must contain valid width, height and Float32Array data`);
  }
}

/**
 * Combine maps using add, subtract (A - B), multiply, min, max or average.
 * Results are clamped to [0, 1] by default.
 */
export function combineHeightmaps(a, b, { operation = "add", clamp = true, blend = 0.5, width = 0.1 } = {}) {
  assertHeightmap(a, "first heightmap");
  assertHeightmap(b, "second heightmap");

  if (a.width !== b.width || a.height !== b.height) {
    throw new RangeError("heightmaps must have identical dimensions");
  }
  if (!OPERATIONS.has(operation)) {
    throw new RangeError(`unsupported combine operation: ${operation}`);
  }
  if (typeof clamp !== "boolean") throw new TypeError("clamp must be a boolean");

  if (operation === "blend" && (!Number.isFinite(blend) || blend < 0 || blend > 1)) throw new RangeError("blend must be between 0 and 1");

  const data = new Float32Array(a.data.length);
  for (let i = 0; i < data.length; i++) {
    const av = a.data[i];
    const bv = b.data[i];
    let value;

    switch (operation) {
      case "power": value = Math.pow(Math.max(0, av), bv); break;
      case "divide": value = Math.abs(bv) < 1e-8 ? 0 : av / bv; break;
      case "modulo": value = Math.abs(bv) < 1e-8 ? 0 : av % bv; break;
      case "greater": value = av > bv ? 1 : 0; break;
      case "less": value = av < bv ? 1 : 0; break;
      case "smoothstep": { const t = Math.max(0, Math.min(1, (av-bv)/Math.max(0.00001,width)+0.5)); value=t*t*(3-2*t); break; }
      case "add":
        value = av + bv;
        break;
      case "subtract":
        value = av - bv;
        break;
      case "absolute-difference":
        value = Math.abs(av - bv);
        break;
      case "multiply":
        value = av * bv;
        break;
      case "min":
        value = Math.min(av, bv);
        break;
      case "max":
        value = Math.max(av, bv);
        break;
      case "blend":
        value = blend === 0 ? av : blend === 1 ? bv : av * (1 - blend) + bv * blend;
        break;
      case "average":
        value = (av + bv) * 0.5;
        break;
    }

    if (["power", "divide", "modulo", "greater", "less", "smoothstep"].includes(operation) && !Number.isFinite(value)) value = 0;
    data[i] = clamp ? Math.min(1, Math.max(0, value)) : value;
  }

  return {
    width: a.width,
    height: a.height,
    data,
    metadata: {
      operation: "combine",
      combineOperation: operation,
      inputs: [a.metadata ?? null, b.metadata ?? null],
    },
  };
}
