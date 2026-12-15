export const pointLimit = 64;
export function validPoints(points) {
  if (!Array.isArray(points) || points.length > pointLimit) return false;
  for (let i=0; i<points.length; i++) {
    const p = points[i], prev = points[i-1];
    if (!p || typeof p !== "object" || Array.isArray(p) || Object.keys(p).length !== 2 ||
        ![p.x,p.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1) ||
        (prev && p.x === prev.x && p.y === prev.y)) return false;
  }
  return true;
}
export const definition = {
  type: "road-path", label: "Road / Path", category: "Game Design",
  native: {category:"A", implemented:true, generator:false},
  description: "Shape a road across a heightmap. Choose Edit path in 3D View and tap at least twice. Width and shoulder use percentages of the shorter terrain span.",
  inputs: [{id:"heightmap", label:"Heightmap", type:"heightmap"}],
  outputs: [{id:"heightmap", label:"Terrain", type:"heightmap"}, {id:"mask", label:"Road mask", type:"heightmap"}],
  parameters: [
    {id:"shape", label:"Path shape", type:"enum", options:["Straight","Smooth"], default:"Smooth"},
    {id:"width", label:"Width (%)", type:"number", min:0.1, max:100, step:0.1, default:4},
    {id:"shoulder", label:"Shoulder (%)", type:"number", min:0, max:50, step:0.1, default:3},
    {id:"profile", label:"Height profile", type:"enum", options:["Follow terrain","Grade between points"], default:"Follow terrain"},
    {id:"offset", label:"Height offset", type:"number", min:-1, max:1, step:0.001, default:0},
    {id:"points", label:"Points", type:"points", default:[]},
  ],
};
