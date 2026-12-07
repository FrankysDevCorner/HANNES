import { voronoi, crater, dunes, waves, faults, tectonic, strata, shapes } from "./generators.js";
import { remap, blur, pixelate, slope, slopeMask, sharpen } from "./filters.js";
import { domainWarp, heightBandMask, heightSelect, slopeBlend } from "./compositing.js";
import { distance, histogramEqualize, river } from "./terrain-transforms.js";
import { curvatureAnalysis } from "./curvature.js";
import { reactionDiffusion } from "./reaction-diffusion.js";
import { terrainCavity } from "./terrain-cavity.js";

export const creativeExecutors = {
  voronoi: (_i, p) => voronoi(p),
  "crater-field": (_i, p) => crater(p),
  dunes: (_i, p) => dunes(p),
  "radial-waves": (_i, p) => waves(p),
  "fault-lines": (_i, p) => faults(p),
  "tectonic-plates": (_i, p) => tectonic(p),
  strata: (_i, p) => strata(p),
  shape: (_i, p) => shapes(p),
  "curvature-analysis": (i, p) => curvatureAnalysis(i.heightmap, p),
  "terrain-cavity": (i, p) => terrainCavity(i.heightmap, p),
  "reaction-diffusion": (_i, p) => reactionDiffusion(p),
  "pixelate-field": (i, p) => pixelate(i.heightmap, p),
  "histogram-equalize": (i, p) => histogramEqualize(i.heightmap, p),
  "curve-remap": (i, p) => remap(i.heightmap, p),
  "directional-blur": (i, p) => blur(i.heightmap, p),
  slope: (i, p) => slope(i.heightmap, p),
  sharpen: (i, p) => sharpen(i.heightmap, p),
  "distance-transform": (i, p) => distance(i.heightmap, p),
  "river-carving": (i, p) => river(i.heightmap, p),
  "height-band-mask": (i, p) => heightBandMask(i.heightmap, p),
  "slope-mask": (i, p) => slopeMask(i.heightmap, p),
  "domain-warp": (i, p) => domainWarp(i.a, i.b, p),
  "height-select": (i, p) => heightSelect(i.a, i.b, p),
  "slope-blend": (i, p) => slopeBlend(i.a, i.b, p),
};
/** Parameter definition; `min`/`max` are optional bounds. */
