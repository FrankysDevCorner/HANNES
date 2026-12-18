// Game Worlds use only existing operations and self-contained, original,
// periodic material maps made with HANNES's own Texture Generator.
import surfaces from './game-world-surfaces.json' with { type: 'json' };
// Denser UV tiling keeps the surface detail in proportion to playable terrain.
const layer = (id, name, height, scale = 16) =>
  ({...surfaces[id], name, height, textureScale:scale, textureVariation:60, macroVariation:50});
const material = (...layers) => ['height-material-layers', {layers}];
const biome = (id, name, distribution, scale=16) =>
  ({...layer(id,name,.5,scale),temp:.5,moist:.5,distribution});
const points = (...pairs) => pairs.map(([x,y])=>({x,y}));
const remap = (a,b) => ['remap',{outputStart:a,outputEnd:b}];
const linear = (nodes) => nodes.slice(1).map((_,i)=>[i,'heightmap',i+1,'heightmap']);
const world = (id,name,level,description,nodes,links=linear(nodes),output='heightmap') => ({
  id:'game-world-'+id, name, category:'Game Worlds',level,description,nodes,links,
  last:nodes.length-1, output,
  positions:nodes.map((_,i)=>[i*320,0]),
  terminalPosition:[nodes.length*320,0],
  focusType:nodes[0][0]
});
export const gameWorldRecipes = [
  world('green-highlands','Green Highlands','Beginner',
    'Gentle grassy hills, exposed stone and softer lowlands. A compact terrain for exploration and open-ended level design.',[
      ['noise',{seed:42,scale:3.4,octaves:5,roughness:.43}],
      remap(.18,.63),
      material(layer('earth','Soil',.18,14),layer('turf','Grass',.32,18),layer('granite','Rock',.67,14))
    ]),
  world('survival-island','Survival Island','Beginner',
    'A rugged island with sandy shores and inland grassland. Add the water plane and vegetation in your game engine.',[
      ['island-archipelago',{seed:19,count:1,coverage:.48,coastRoughness:.44,relief:.85,seaLevel:.34}],
      material(layer('sand','Seabed',0,16),layer('sand','Beach',.36,16),layer('turf','Grass',.56,18),layer('granite','Rock',.86,14))
    ]),
  world('red-rock-frontier','Red Rock Frontier','Intermediate',
    'Weathered sandstone mesas and sandy travel corridors. Designed as a starting point for desert exploration.',[
      ['mesa',{seed:184,count:4,height:.78,radius:.28,plateau:.36,steepness:.48,irregularity:.58}],
      ['spatial-warp',{amount:.035,frequency:5,seed:77}],
      ['thermal-erosion',{iterations:14,strength:.6,talus:.004}],
      remap(.08,.72),
      material(layer('sand','Sand',.12,16),layer('earth','Dry soil',.3,18),layer('sandstone','Sandstone',.65,14))
    ]),
  world('alpine-valley','Alpine Valley','Intermediate',
    'A broad mountain valley with rocky slopes and alpine snow. Low ground can serve as the route through your level.',[
      ['fjord',{seed:17,seaLevel:.31,depth:.17,branches:1,width:.16,height:.65,meander:.66}],
      ['spatial-warp',{amount:.024,frequency:5,seed:16}],
      ['thermal-erosion',{iterations:12,strength:.55,talus:.004}],
      material(layer('turf','Meadow',.19,16),layer('granite','Rock',.54,16),layer('snow','Snow',.86,14))
    ]),
  world('river-hamlet','River Hamlet','Advanced',
    'A rolling countryside with an editable river, a track and a level building site. Riverbed and track use dedicated material masks.',[
      ['noise',{seed:213,scale:2.8,octaves:5,roughness:.4}],
      remap(.28,.55),
      ['river-path',{width:4.8,shoulder:5,depth:.045,fall:.06,points:points([.15,0],[.24,.23],[.43,.44],[.39,.7],[.61,1])}],
      ['road-path',{width:1.9,shoulder:4,profile:'Grade between points',points:points([.91,0],[.77,.23],[.67,.43],[.75,.65],[.88,1])}],
      ['building-pad',{placed:true,x:.75,y:.66,width:14,length:12,rotation:0,transition:5,target:'Auto'}],
      ['biome-designer',{backgroundColor:'#65704d',biomes:[
        biome('turf','Grass',{mode:'everywhere'},18),
        biome('granite','Rock',{mode:'slope',min:.65,max:1,transition:.13},14),
        biome('sand','Riverbed',{mode:'mask'},14),
        biome('earth','Track',{mode:'mask'},18),
        biome('earth','Building site',{mode:'mask'},16)
      ]}]
    ],[[0,'heightmap',1,'heightmap'],[1,'heightmap',2,'heightmap'],[2,'heightmap',3,'heightmap'],[3,'heightmap',4,'heightmap'],[4,'heightmap',5,'heightmap'],[2,'mask',5,'mask3'],[3,'mask',5,'mask4'],[4,'mask',5,'mask5']],'terrain'),
  world('northern-wilderness','Northern Wilderness','Advanced',
    'A varied highland region with weathered ridges, rocky scree, meadows and snow. A winding mountain track provides an editable route.',[
      ['noise',{seed:62,scale:2.7,octaves:4,roughness:.42}],
      ['ridged-mountains',{seed:79,scale:3.1,octaves:4,sharpness:1.35,warp:.35,blend:.46}],
      ['thermal-erosion',{iterations:18,strength:.65,talus:.004}],
      remap(.15,.83),
      ['road-path',{width:2.6,shoulder:5,profile:'Follow terrain',points:points([0,.78],[.22,.7],[.45,.84],[.65,.55],[.81,.58],[1,.4])}],
      ['biome-designer',{backgroundColor:'#65704d',biomes:[
        biome('turf','Grass',{mode:'everywhere'},16),
        biome('granite','Rock',{mode:'slope',min:.55,max:1,transition:.2},14),
        biome('snow','Snow',{mode:'height',min:.72,max:1,transition:.12},14),
        biome('earth','Mountain track',{mode:'mask'},18)
      ]}]
    ],[[0,'heightmap',1,'heightmap'],[1,'heightmap',2,'heightmap'],[2,'heightmap',3,'heightmap'],[3,'heightmap',4,'heightmap'],[4,'heightmap',5,'heightmap'],[4,'mask',5,'mask4']],'terrain')
];
