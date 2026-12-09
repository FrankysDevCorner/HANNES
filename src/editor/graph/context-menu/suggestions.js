// Shared curated recommendations for the context menu and companion.
const recipes = {
  noise: ['hydraulic-erosion', 'terrace', 'height-material-layers'],
  voronoi: ['gaussian-blur', 'terrace', 'height-material-layers'],
  'ridged-mountains': ['hydraulic-erosion', 'thermal-erosion', 'height-material-layers'],
  'hydraulic-erosion': ['height-material-layers', 'normal-map-generator', 'terrain-output-simple'],
  'thermal-erosion': ['height-material-layers', 'normal-map-generator', 'terrain-output-simple'],
  'height-material-layers': ['terrain-output-material', 'terrain-output-simple'],
  'advanced-biome-designer': ['terrain-output-material', 'terrain-output-simple'],
};
const reasons = {
  'hydraulic-erosion': 'Carve water-driven erosion patterns.',
  'thermal-erosion': 'Redistribute loose material downhill.',
  'height-material-layers': 'Add elevation-based colors and materials.',
  'gaussian-blur': 'Soften sharp cell boundaries.',
  terrace: 'Create stepped geological layers.',
  'normal-map-generator': 'Generate surface normals for shading.',
  'terrain-output-simple': 'Preview and export a heightmap terrain.',
  'terrain-output-material': 'Preview and export terrain with material data.',
  noise: 'Start with procedural terrain.',
  'ridged-mountains': 'Start with mountain ridges.',
  voronoi: 'Start with cellular terrain patterns.',
};
const rootOnly = new Set(['seamless-terrain', 'seamless-terrain-output', 'output', 'terrain-output-simple', 'terrain-output-material']);
export function suggestNodes(node, definition, definitions, graph, inGroup, selectedPort = null, outputsOnly = false) {
  if (!node || !definition || node.bypassed || !graph) return [];
  const incoming = graph.connections.filter(e => e.to.node === node.id);
  const outgoing = graph.connections.filter(e => e.from.node === node.id);
  const neighbors = new Set([...incoming.map(e => e.from.node), ...outgoing.map(e => e.to.node)]);
  const existing = new Set(graph.nodes.filter(n => neighbors.has(n.id)).map(n => n.type));
  const ports = selectedPort ? [{ ...selectedPort, ...definition[selectedPort.side === 'input' ? 'inputs' : 'outputs']?.find(p => p.id === selectedPort.id) }] : [
    ...(definition.outputs || []).map(p => ({...p, side:'output'})),
    ...(!outputsOnly ? (definition.inputs || []) : []).map(p => ({...p, side:'input'})),
  ];
  const result = [];
  for (const port of ports) {
    if (!port.type || (port.side === 'input' && incoming.some(e => e.to.input === port.id))) continue;
    const candidates = port.side === 'input'
      ? ['noise', 'ridged-mountains', 'voronoi', 'height-material-layers']
      : port.type === 'material' ? ['terrain-output-material'] : port.type === 'heightmap'
        ? (recipes[node.type] || ['height-material-layers', 'normal-map-generator', 'terrain-output-simple']) : [];
    for (const type of candidates) {
      if (type === node.type || existing.has(type) || result.some(r => r.type === type) || (inGroup && rootOnly.has(type))) continue;
      const target = definitions.find(d => d.type === type);
      const match = target?.[port.side === 'input' ? 'outputs' : 'inputs']?.find(p => p.type === port.type);
      if (!match) continue;
      result.push({type, label:target.label, reason:reasons[type], side:port.side, port:port.id, targetPort:match.id, output:port.side === 'input' ? match.id : port.id, input:port.side === 'input' ? port.id : match.id});
      if (result.length === 3) return result;
    }
  }
  return result;
}
