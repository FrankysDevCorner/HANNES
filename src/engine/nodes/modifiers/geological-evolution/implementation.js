import { geologicalForces } from "../geological-forces/implementation.js";
import { hydraulicErosion, thermalErosion } from "../hydraulic-erosion/implementation.js";
import { terrainEcosystem } from "../terrain-ecosystem/implementation.js";
const allowed = new Set(["None", "Geological Forces", "Hydraulic Erosion", "Thermal Erosion", "Seasonal Erosion"]);
/** Run existing pure algorithms in user-defined order. Never mutate the input. */
export function geologicalEvolution(field, p = {}, { maxSnapshots = 0 } = {}) {
    if (!field || !Number.isInteger(field.width) || !Number.isInteger(field.height) || field.width < 2 || field.height < 2 || !(field.data instanceof Float32Array) || field.data.length !== field.width * field.height || !field.data.every(Number.isFinite))
        throw new TypeError("Geological Evolution requires a valid finite Float32 heightmap");
    const steps = p.steps ?? 5;
    if (!Number.isInteger(steps) || steps < 1 || steps > 50)
        throw new RangeError("Evolution steps must be 1–50");
    if (!Number.isInteger(maxSnapshots) || maxSnapshots < 0 || maxSnapshots > 64)
        throw new RangeError("maxSnapshots must be 0–64");
    const processes = [p.process1 ?? "Geological Forces", p.process2 ?? "Hydraulic Erosion", p.process3 ?? "Thermal Erosion"];
    if (processes.some(x => !allowed.has(x)))
        throw new RangeError("Unknown evolution process");
    const iterations = p.erosionIterations ?? 5;
    if (!Number.isInteger(iterations) || iterations < 1 || iterations > 50)
        throw new RangeError("Erosion iterations must be 1–50");
    const forceStrength = p.forceStrength ?? 0.08, erosionStrength = p.erosionStrength ?? 0.45, rainfall = p.rainfall ?? 0.08, thermalStrength = p.thermalStrength ?? 0.3;
    for (const [key, value] of Object.entries({ forceStrength, erosionStrength, rainfall, thermalStrength }))
        if (!Number.isFinite(value) || value < 0 || value > 1)
            throw new RangeError(`${key} must be 0–1`);
    const forceMode = p.forceMode ?? "Uplift";
    if (!["Compression", "Extension", "Shear", "Uplift", "Subsidence"].includes(forceMode))
        throw new RangeError("Unknown geological force");
    let current = field;
    const snapshots = [];
    const capture = (step) => snapshots.push({ iteration: step, heightmap: { ...current, data: new Float32Array(current.data), metadata: { ...current.metadata } } });
    if (maxSnapshots > 0)
        capture(0);
    const captureSteps = new Set(Array.from({ length: Math.min(steps, Math.max(0, maxSnapshots - 1)) }, (_, i) => Math.round((i + 1) * steps / Math.min(steps, maxSnapshots - 1))));
    for (let step = 1; step <= steps; step++) {
        for (const process of processes) {
            switch (process) {
                case "Geological Forces":
                    current = geologicalForces(current, { mode: forceMode, strength: forceStrength });
                    break;
                case "Hydraulic Erosion":
                    current = hydraulicErosion(current, { iterations, strength: erosionStrength, rainfall });
                    break;
                case "Thermal Erosion":
                    current = thermalErosion(current, { iterations, strength: thermalStrength });
                    break;
                case "Seasonal Erosion":
                    current = terrainEcosystem(current, { cycles: 1, iterations, strength: erosionStrength, rainfall, thermal: thermalStrength }).heightmap;
                    break;
                case "None": break;
            }
        }
        if (captureSteps.has(step))
            capture(step);
    }
    return { heightmap: { ...current, data: current === field ? new Float32Array(field.data) : current.data, metadata: { ...current.metadata, operation: "geological-evolution", steps, processes } }, snapshots };
}
