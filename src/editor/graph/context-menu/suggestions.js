// Curated, local recommendations; only compatible ports are offered.
const recipes = {
  noise: ['hydraulic-erosion', 'thermal-erosion', 'height-material-layers'],
  voronoi: ['gaussian-blur', 'terrace', 'height-material-layers'],
  'ridged-mountains': ['hydraulic-erosion', 'thermal-erosion', 'height-material-layers'],
  'hydraulic-erosion': ['height-material-layers', 'normal-map-generator', 'terrain-output-simple'],
  'thermal-erosion': ['height-material-layers', 'normal-map-generator', 'terrain-output-simple'],
};
const reasons = {
  'hydraulic-erosion': 'Carve water-driven erosion patterns.',
  'thermal-erosion': 'Redistribute loose material downhill.',
  'height-material-layers': 'Add elevation-based colors and materials.',
  'gaussian-blur': 'Soften sharp cell boundaries.',
  terrace: 'Create stepped geological layers.',
  'normal-map-generator': 'Generate surface normals for shading.',
  'terrain-output-simple': 'Preview and export a heightmap terrain.',
};
export function suggestNodes(node, definition, definitions, graph, inGroup) {
  const source = definition?.outputs?.find(p => p.type === 'heightmap' && p.id === 'heightmap');
  if (!source) return [];
  const downstream = new Set(graph.connections.filter(e => e.from.node === node.id && e.from.output === source.id).map(e => e.to.node));
  const existing = new Set(graph.nodes.filter(n => downstream.has(n.id)).map(n => n.type));
  return (recipes[node.type] || ['height-material-layers', 'normal-map-generator', 'terrain-output-simple'])
    .filter(type => type !== node.type && !existing.has(type) && !(inGroup && type === 'terrain-output-simple'))
    .flatMap(type => {
      const target = definitions.find(d => d.type === type);
      const input = target?.inputs?.find(p => p.type === source.type && p.id === 'heightmap');
      return input ? [{ type, label: target.label, reason: reasons[type], output: source.id, input: input.id }] : [];
    });
}
