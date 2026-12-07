import { workshopNotes } from "./workshop-notes.js";
// Editorial notes from the v40 handbook, grouped by node family.
import { compositingNotes } from "./compositing.js";
import { filtersNotes } from "./filters.js";
import { generatorsNotes } from "./generators.js";
import { masksNotes } from "./masks.js";
import { materialsNotes } from "./materials.js";
import { mathValuesNotes } from "./math-values.js";
import { modifiersNotes } from "./modifiers.js";
import { otherNotes } from "./other.js";
import { outputNotes } from "./output.js";

export const DETAILS = {
  ...compositingNotes,
  ...filtersNotes,
  ...generatorsNotes,
  ...masksNotes,
  ...materialsNotes,
  ...mathValuesNotes,
  ...modifiersNotes,
  ...otherNotes,
  ...outputNotes,
};

for (const [type, notes] of Object.entries(workshopNotes)) {
  const previous = DETAILS[type] ?? {};
  DETAILS[type] = {...previous, ...notes, parameterNotes: {...previous.parameterNotes, ...notes.parameterNotes}};
}

DETAILS['stylized-material'] = {
  overview: 'Applies stylized elevation and slope colors without changing the source height samples. Low Poly also controls the preview mesh density.',
  example: 'Noise → Stylized Material → Terrain Output',
  tips: 'Choose a style and palette first. Use Custom to edit individual colors. Low Poly preview geometry is not a reduction of the exported heightmap.',
  parameterNotes: {
    style: 'Selects a stylized shading approach and applies its surface presets.',
    palette: 'Selects a coordinated set of colors. Custom uses the four editable colors.',
    lowland: 'Color for lower elevations in the Custom palette.', highland: 'Color for higher elevations in the Custom palette.',
    rock: 'Color for steep surfaces in the Custom palette.', snow: 'Color for summit areas in the Custom palette.',
    roughness: 'Controls surface reflection roughness; higher values produce a more matte appearance.',
    metallic: 'Controls the metallic response of the material.',
    rockSlope: 'Slope threshold for rock coloration; higher values restrict rock to steeper surfaces.',
    snowLine: 'Elevation threshold for summit coloration.',
    variation: 'Amount of procedural variation in the elevation used for coloring; ignored for Low Poly and voxel block shading.',
    transition: 'Controls the width of the color blending transitions.',
    bands: 'Number of quantized elevation and slope bands in Toon style.',
    cells: 'Number of facet cells per axis in Low Poly style; affects the preview mesh and facet colors, not source height samples.'
  }
};
DETAILS['voxel-terrain'] = {
  overview: 'Averages height samples in square blocks and quantizes their elevations. Produces a block-style heightfield, not a volumetric voxel mesh.',
  example: 'Noise → Voxel Terrain → Stylized Material → Terrain Output',
  tips: 'Use larger blocks for a coarser horizontal grid and fewer height levels for stronger vertical steps.',
  parameterNotes: {
    blockSize: 'Width and height of each averaging block in samples (pixels).',
    levels: 'Number of discrete elevation levels between zero and one.'
  }
};

// Parameter notes checked against the generator implementations.
const generatorParameterNotes = {
  mesa: {count:'Number of mesa formations, including the central formation.', height:'Peak elevation of the central plateau.', radius:'Controls the horizontal extent of each formation.', plateau:'Fraction of the formation radius occupied by the flat top.', steepness:'Higher values narrow the cliff transition.', irregularity:'Amount of noise applied to the radial outline.'},
  'alluvial-fan': {radius:'Controls the distance from the fan apex to its outer edge.', angle:'Opening angle of the fan in degrees.', elevation:'Maximum elevation at the fan apex.', direction:'Rotates the fan in degrees.', channels:'Controls the number of angular grooves across the fan.'},
  'river-delta': {branches:'Number of distributary channels.', width:'Controls the width of each carved channel.', depth:'Elevation subtracted at the channel center.', spread:'Controls how far the branches fan out downstream.', meander:'Amount of noise-driven sideways channel displacement.'},
  fjord: {seaLevel:'Reference elevation from which valleys and mountains are measured.', depth:'Amount carved below the reference elevation at valley centers.', branches:'Number of valley centerlines.', width:'Controls the distance from the valley center to the steep walls.', height:'Maximum mountain elevation added above the reference level.', meander:'Amount of sideways variation in the valley centerlines.'},
  'atoll-archipelago': {seaLevel:'Reference elevation added to the island and lagoon relief.', count:'Number of island centers generated.', size:'Controls the base radius of the islands.', height:'Controls the elevation of island peaks and atoll rims.', distribution:'Controls how widely island centers are scattered.', irregularity:'Amount of noise applied to island outlines.', atoll:'Blends solid island cones toward ring-shaped atolls.'},
  'alien-terrain': {scale:'Controls the coordinate scale of the entire pattern.', symmetry:'Number of angular repetitions in the distorted ring pattern.', rings:'Controls radial ring frequency.', distortion:'Amount of angular and noise-based distortion of the rings.', chaos:'Blends the ring pattern toward fine-scale noise.'},
  'crystal-landscape': {density:'Controls the number of crystal grid cells across the terrain.', height:'Scales crystal peak elevations.', facets:'Number of sides in the polygonal crystal profile.', sharpness:'Higher values make the peak profile narrower.', orientation:'Rotates the polygonal crystal profiles in degrees.'},
  'material-definition': {name:'Name assigned to the generated material layer.', color:'Base color of the material layer.', roughness:'Controls the surface reflection roughness.', metallic:'Controls the metallic response of the surface.', normalStrength:'Controls the strength of the material normal effect.'}
};
for (const [type, notes] of Object.entries(generatorParameterNotes)) {
  const previous = DETAILS[type] ?? {};
  DETAILS[type] = {...previous, parameterNotes: {...previous.parameterNotes, ...notes}};
}
