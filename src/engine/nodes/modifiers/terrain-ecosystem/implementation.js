import { hydraulicErosionSimulation, thermalErosion } from "../hydraulic-erosion/implementation.js";
const clamp = (v) => Math.max(0, Math.min(1, v));
export function terrainEcosystem(field, p = {}) {
  const {cycles=3, iterations=12, rainfall=0.08, seasonality=0.6, strength=0.6, evaporation=0.2, thermal=0.15} = p;
  if (!Number.isInteger(cycles) || cycles < 1 || cycles > 8) throw new RangeError("cycles must be 1–8");
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 50) throw new RangeError("iterations must be 1–50");
  for (const [name, value] of Object.entries({rainfall,seasonality,strength,evaporation,thermal}))
    if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError(`${name} must be 0–1`);
  const size=field?.width*field?.height;
  // Validate through the existing hydraulic implementation before allocating outputs.
  let current=field, last;
  const erosion=new Float32Array(size), deposition=new Float32Array(size);
  const flowX=new Float32Array(size), flowY=new Float32Array(size);
  for (let cycle=0; cycle<cycles; cycle++) {
    // Alternate wetter and drier seasons; avoid negative or >1 rainfall.
    const wetness = cycles===1 ? 1 : 1 + seasonality * Math.cos(2*Math.PI*cycle/cycles);
    last=hydraulicErosionSimulation(current, {iterations, strength, rainfall:clamp(rainfall*wetness), evaporation});
    for (let i=0;i<size;i++) {
      erosion[i]+=last.erosion.data[i]; deposition[i]+=last.deposition.data[i];
      flowX[i]+=last.flow.x[i]; flowY[i]+=last.flow.y[i];
    }
    current=last.heightmap;
    if (thermal>0) current=thermalErosion(current,{iterations:2,strength:thermal,talus:0.005});
  }
  const scalar=(data,kind)=>({width:field.width,height:field.height,data,metadata:{...field.metadata,operation:"terrain-ecosystem",kind,cycles}});
  return {
    heightmap:{...current,metadata:{...current.metadata,operation:"terrain-ecosystem",cycles}},
    erosion:scalar(erosion,"gross-erosion"), deposition:scalar(deposition,"gross-deposition"),
    sediment:scalar(last.sediment.data,"last-cycle-suspended-sediment"),
    flow:{width:field.width,height:field.height,x:flowX,y:flowY,metadata:{kind:"vector-field",operation:"terrain-ecosystem",quantity:"cumulative-water-transfer",cycles}}
  };
}
