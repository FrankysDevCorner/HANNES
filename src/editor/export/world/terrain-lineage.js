export const FEATURES = new Set(['building-pad', 'bridge-anchors', 'settlement', 'river-path', 'water-body', 'player-spawn', 'asset-placement']);
// Explicit coordinate-preserving terrain routes. Unknown spatial transforms,
// compositors and mask outputs must not silently move authored objects.
const LINEAGE = new Set([...FEATURES, 'vegetation', 'road-path', 'river-path', 'remap', 'curve-remap', 'transform',
  'height-material-layers', 'pbr-material-layers', 'material-apply', 'stylized-material',
  'advanced-biome-designer', 'procedural-material-distribution', 'texture-projection',
  'biome-material-blend', 'biome-designer', 'resolution-resample', 'reroute-heightmap']);

// Water differs from static placement assets: a height-only modifier can
// change the shape of the basin, so recompute on the final terrain. Do not
// expand the supported routes for buildings/bridges or follow spatial warps.
const WATER_HEIGHT_FILTERS = new Set([
  'gaussian-blur','directional-blur','sharpen','histogram-equalize','terrace',
  'sculpt-layer','crater-stamp','plateau','thermal-erosion','hydraulic-erosion',
  'sediment-deposition','river-carving','karst-sinkholes','glacier-carver'
]);
export function terrainLineage(graph, target, {waterOnly=false}={}) {
  const nodes = new Map(graph.nodes.map(n => [n.id, n]));
  const input = (id, port = 'heightmap') => graph.connections.find(e => e.to.node === id && e.to.input === port);
  const included = new Set(), path = [];
  let edge = input(target);
  while (edge) {
    const node = nodes.get(edge.from.node);
    if (!node || included.has(node.id) || !(LINEAGE.has(node.type) || node.type === 'world' || (waterOnly&&WATER_HEIGHT_FILTERS.has(node.type)))) break;
    if (edge.from.output !== (node.type === 'reroute-heightmap' ? 'out' : node.type === 'biome-designer' ? 'terrain' : 'heightmap')) break;
    if (node.type === 'resolution-resample' && node.parameters?.mode === 'native') break;
    included.add(node.id);
    path.push(node);
    // Sources are painted references, not one continuous heightmap input.
    if (node.type === 'world') break;
    edge = input(node.id, node.type === 'reroute-heightmap' ? 'in' : node.type === 'biome-material-blend' ? 'base' : 'heightmap');
  }
  return { nodes, included, path };
}


/** Include coordinate-preserving height filters for water and player spawn without expanding the
 * route for static pads, bridges, roads, or rivers. */
export function placementLineage(graph,target) {
  const ordinary=terrainLineage(graph,target);
  const extended=terrainLineage(graph,target,{waterOnly:true});
  for(const node of extended.path)if(['water-body','player-spawn','asset-placement'].includes(node.type)&&!ordinary.included.has(node.id)){
    ordinary.path.push(node);
    ordinary.included.add(node.id);
  }
  return ordinary;
}
