import { resolutionDescriptor } from "../../engine/resolution/resolution-descriptor.js";
export const prefixOf = path => path ? path+'/' : '';
const rootJob = key => ['main','pad','field','reference','settlement-status'].includes(key);
const priority = key => key === 'main' ? 3 : key.startsWith('preview:') ? 2 : 1;

export function indexResolutionProfiles(entries) {
  const root = new Map(), local = new Map();
  // Main evaluation outranks temporary previews; later timings within the
  // same run are the actual expanded-grid evaluation (e.g. seamless terrain).
  for (const entry of [...entries].filter(e=>e && !e.error && (e.profile || e.resolutionProfile))
    .sort((a,b)=>priority(a.key)-priority(b.key))) {
    const target = rootJob(entry.key) ? root : local;
    for (const row of (entry.profile ?? entry.resolutionProfile).timings ?? []) {
      target.set(row.id,{
        input:row.inputResolution ?? {}, output:row.outputResolution ?? {},
        terminal:row.terminalResolution ?? null,
      });
    }
    const lastId = entry.executionOrder?.at(-1);
    // Seamless terminals return a stitched result, not a single tile.
    if (entry.key==='main' && target.get(lastId)) {
      target.get(lastId).terminal=resolutionDescriptor(entry.result) ?? target.get(lastId).terminal;
    }
  }
  return {root,local};
}

/** Group interfaces map to their nested compiled instance ports. */
export function resolveReadoutPort(node, port, side, groups, prefix = '', depth = 0) {
  if (!node || depth>groups.length) return null;
  const id = prefix+node.id;
  if (node.type !== 'group') return {id,port};
  const group = groups.find(g=>g.id===node.groupId);
  const binding=(side==='input'?group?.inputs:group?.outputs)?.find(p=>p.id===port);
  const edge=side==='input'?binding?.to:binding?.from;
  return edge ? resolveReadoutPort(group.nodes.find(n=>n.id===edge.node),
    edge[side],side,groups,id+'/',depth+1) : null;
}
export function formatReadout(size) {
  if (!size) return null;
  const dimensions = size.width && size.height ? `${size.width} × ${size.height}` : null;
  if (!dimensions && !size.maps) return null;
  const maps=size.maps ? Object.entries(size.maps).map(([name,map])=>`${name}: ${map.width} × ${map.height}`).join(' · ') : '';
  return {text:dimensions ?? 'Mixed sizes', detail:maps || dimensions};
}
export function measuredPort(index, node, port, side, groups, path) {
  const real=resolveReadoutPort(node,port,side,groups,prefixOf(path));
  const preview=resolveReadoutPort(node,port,side,groups);
  const rootRow=real && index.root.get(real.id);
  if (rootRow) return {size:rootRow[side]?.[real.port],context:'Evaluated'};
  const localRow=preview && index.local.get(preview.id);
  return localRow ? {size:localRow[side]?.[preview.port],context:path?'Local preview':'Evaluated preview'} : null;
}

