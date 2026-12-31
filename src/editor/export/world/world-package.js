import {MAX_ASSETS,validAssetPoints} from "../../../engine/nodes/game-design/asset-placement/catalog.js";
import { spawnParameters } from "../../../engine/nodes/game-design/player-spawn/implementation.js";
import { evaluateGraph } from '../../../engine/core/graph.js';
import { getOperation } from '../../../engine/nodes/registry.js';
import { TERRAIN_CHUNK_GRIDS, terrainGlb } from '../godot/glb.js';
import { zipFiles } from '../shared/zip-export.js';
import { riverRecord, evaluatedWaterField } from './water.js';
import { roadClearance, MAX_VEGETATION_ROADS, MAX_VEGETATION_ROAD_POINTS, vegetationZone, vegetationSeed, containsVegetation, MAX_VEGETATION_ZONES, MAX_VEGETATION_CELLS } from './vegetation.js';
import { FEATURES, terrainLineage, placementLineage } from './terrain-lineage.js';
import { waterStatus } from "../../../engine/nodes/game-design/water-body/status.js";
import { MAX_WATER_BODIES, MAX_WATER_RECTS } from '../../../engine/nodes/game-design/water-body/implementation.js';
import { nodeDisplayNames, nodeDisplayName } from '../packages/node-display-names.js';
import { worldDimensions } from '../../../engine/nodes/compositing/world/definition.js';

const LIMIT = 128 * 1024 * 1024;
const point = p => [p.x, p.y];
const inRange = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;

function dimension(value, min, max, label) {
  if (!inRange(value, min, max))
    throw Error(`${label}: ${value.toFixed(2)} m. HANNES Game requires ${min}–${max} m. Adjust terrain size or pad dimensions.`);
  return value;
}

// The game manifest contract stays strict. Tile sample intervals, however,
// can turn a nominal 3 m pad into 2.98 m. Correct only the exported record
// within 5 cm of a limit; do not resize the authored terrain or its nodes.
const PAD_MIN = 3, PAD_MAX = 40, PAD_TOLERANCE = 0.05;
function buildingRecord(pad, size, label, warnings) {
  const width = pad.width * size / 100, depth = pad.length * size / 100;
  const dimensions = [width, depth];
  if (!dimensions.every(v => Number.isFinite(v) && v > 0))
    throw Error(`Invalid building pad dimensions in ${label}.`);
  const sizeText = dimensions.map(v => v.toFixed(2)).join(' × ') + ' m';
  // A tiny epsilon handles binary representation at the tolerance boundary.
  if (!dimensions.every(v => inRange(v, PAD_MIN - PAD_TOLERANCE - 1e-9, PAD_MAX + PAD_TOLERANCE + 1e-9))) {
    warnings.push(`${label} skipped: ${sizeText}. Building pads require 3–40 m per side. Adjust Width (%) or Length (%); terrain is unchanged.`);
    return null;
  }
  const fitted = dimensions.map(v => Math.max(PAD_MIN, Math.min(PAD_MAX,v)));
  if (fitted.some((v,i) => v !== dimensions[i])) {
    const fittedText = fitted.map(v => v.toFixed(2)).join(' × ') + ' m';
    warnings.push(`${label}: export size adjusted from ${sizeText} to ${fittedText} (within 5 cm tolerance). Terrain is unchanged.`);
  }
  return {center:point(pad),width:fitted[0],depth:fitted[1],rotation:pad.rotation};
}


function checkLimits(manifest) {
  if ((manifest.assets?.length??0)>MAX_ASSETS) throw Error("HANNES Game supports at most 256 placed assets per world.");
  if (manifest.buildings.length + manifest.bridges.length > 64)
    throw Error('HANNES Game supports at most 64 placed buildings and bridges per world.');
  if (manifest.rivers.length > 16 || manifest.rivers.reduce((n,r)=>n+r.points.length,0)>4096)
    throw Error('World export supports at most 16 rivers and 4096 river stations.');
  if (manifest.water_bodies.length > MAX_WATER_BODIES || manifest.water_bodies.reduce((n,b)=>n+b.rects.length,0)>MAX_WATER_RECTS)
    throw Error('World export supports at most 32 water bodies and 16384 surface rectangles. Select fewer basins or increase minimum area.');
  const vegetation=manifest.vegetation_zones??manifest.vegetation;
  if(vegetation && (vegetation.roads.length>MAX_VEGETATION_ROADS ||
    vegetation.roads.reduce((n,r)=>n+r.points.length,0)>MAX_VEGETATION_ROAD_POINTS))
    throw Error('Vegetation road clearance exceeds 32 roads or 8192 path points. Disable trees or simplify the roads.');
  if(vegetation?.zones && (vegetation.zones.length>MAX_VEGETATION_ZONES || vegetation.zones.reduce((n,z)=>n+z.width*z.height,0)>MAX_VEGETATION_CELLS))
    throw Error('Vegetation exceeds 64 zones or 1,048,576 mask samples. Use fewer vegetation nodes or painted tiles.');
}

function collectFeatures(graph, { nodeOutputs, result }, target, size, amplitude, handled = new Set(), displayNames, reportDisconnected = false, trees = false) {
  const { nodes, included, path } = placementLineage(graph, target);
  const manifest = { buildings: [], bridges: [], rivers: [], water_bodies: [], assets: [] }, warnings = [];
  const inspected = [], roads = [], zones = [], spawns = [];
  if(trees) {
    // Roads share normalized coordinates with recognized height-only filters.
    // Unknown transforms must not silently produce a wrong clearance path.
    const roadPath=terrainLineage(graph,target,{waterOnly:true});
    for(const node of roadPath.path) {
      if(node.bypassed)continue;
      if(node.type==="vegetation"){
        inspected.push(node.id);
        const mask=nodeOutputs.get(node.id)?.get("mask");
        zones.push(vegetationZone(mask,node.parameters?.seed??2026));
        continue;
      }
      if(node.type!=='road-path')continue;
      inspected.push(node.id);
      const field=nodeOutputs.get(node.id)?.get('heightmap');
      if(!field)throw Error('Missing evaluated road clearance terrain.');
      const p={...Object.fromEntries(getOperation(node.type).parameters.map(p=>[p.id,p.default])),...node.parameters};
      const road=roadClearance(field,p,size);
      if(road)roads.push(road);
    }
    for(const [id] of nodeOutputs) {
      const node=nodes.get(id);
      if(node?.type==="vegetation"&&!node.bypassed&&!roadPath.included.has(id)&&!handled.has(id))
        warnings.push(`Vegetation “${nodeDisplayName(node,displayNames)}” is outside the supported terrain path; its coverage was not exported.`);
      if(node?.type==='road-path' &&!node.bypassed&&!roadPath.included.has(id)&&!handled.has(id)&&node.parameters?.points?.length>=2 &&
        graph.connections.some(e=>e.from.node===id&&e.from.output==='heightmap'))
        warnings.push(`Road “${nodeDisplayName(node,displayNames)}” is outside the supported vegetation clearance path; trees may overlap it.`);
    }
  }
  for (const node of path) {
    if (!node.bypassed && FEATURES.has(node.type)) {
      inspected.push(node.id);
      const field = nodeOutputs.get(node.id)?.get('heightmap');
      if (!field) throw Error(`No evaluated terrain for ${node.type}.`);
      const p = { ...Object.fromEntries(getOperation(node.type).parameters.map(p => [p.id, p.default])), ...node.parameters };
      if (node.type === 'asset-placement') {
        if(!validAssetPoints(p.points))throw Error('Invalid Asset Anchors data.');
        for(const a of p.points)manifest.assets.push({center:[a.x,a.y],rotation:a.yaw,scale:a.scale});
        checkLimits(manifest);
        continue;
      }
      if (node.type === 'player-spawn') {
        const spawn=spawnParameters(p);
        if(spawn.placed) spawns.push({point:[spawn.x,spawn.y],yaw:spawn.yaw,name:nodeDisplayName(node,displayNames)});
        continue;
      }
      if (node.type === 'water-body') {
        // The GLB is built from the evaluated terminal terrain, not the
        // earlier node surface. Reanalyse when a downstream node changes it.
        const finalField=evaluatedWaterField(field,result,p);
        const bodies=finalField.metadata?.waterBodies;
        if(!Array.isArray(bodies))throw Error('Missing evaluated Water Body data.');
        for(const b of bodies) {
          const level=(b.level-.5)*size*.4*amplitude;
          if(!inRange(level,-100000,100000))throw Error('Water body elevation exceeds import bounds.');
          manifest.water_bodies.push({level,rects:b.rects});
        }
        const diagnostic=waterStatus(finalField.metadata);
        if(diagnostic.reason)warnings.push(`Water Body “${nodeDisplayName(node,displayNames)}”: ${diagnostic.reason}`);
        if(finalField.metadata.waterOmitted&&!finalField.metadata.waterDiagnostics?.selectedOmitted)
          warnings.push(`Water Body “${nodeDisplayName(node,displayNames)}”: ${finalField.metadata.waterOmitted} additional basins omitted by the 32-body analysis limit.`);
        checkLimits(manifest);
        continue;
      }
      if (node.type === 'river-path') {
        const river = riverRecord(field,p,size,amplitude);
        if (river) manifest.rivers.push(river);
        checkLimits(manifest);
        continue;
      }
      const pads = node.type === 'building-pad' ? (p.placed ? [p] : [])
        : node.type === 'settlement' ? field.metadata?.settlementPads : field.metadata?.bridgePads;
      if (!Array.isArray(pads)) throw Error(`Missing evaluated placement data for ${node.type}.`);
      if (pads.length && field.width !== field.height)
        throw Error('Exporting placed features requires a square terrain raster.');
      if (node.type === 'bridge-anchors') {
        if (pads.length === 2) {
          const width = pads[0].width * size / 100;
          // Landing pads may be wider than a playable bridge deck.
          if (width > 10) warnings.push('Bridge deck limited to 10 m within its wider landing pads.');
          manifest.bridges.push({ a: point(pads[0]), b: point(pads[1]),
            width: dimension(Math.min(width, 10), 1.5, 10, 'Bridge deck width') });
        }
      } else {
        for (const [index,pad] of pads.entries()) {
          const label = node.type === 'settlement'
            ? `Settlement “${nodeDisplayName(node,displayNames)}” pad ${index+1}`
            : `Building pad “${nodeDisplayName(node,displayNames)}”`;
          const record = buildingRecord(pad,size,label,warnings);
          if (record) manifest.buildings.push(record);
        }
      }
    }
    checkLimits(manifest);
  }
  // Report omitted reachable placement nodes (e.g. behind a spatial transform).
  for (const [id, outputs] of nodeOutputs) {
    const node = nodes.get(id);
    if (!node || node.bypassed || included.has(id) || handled.has(id) || !FEATURES.has(node.type)) continue;
    const field = outputs.get('heightmap');
    const active = node.type === 'asset-placement' ? node.parameters?.points?.length : node.type === 'water-body' ? true : node.type === 'river-path' ? (node.parameters?.points?.length >= 2) : ['building-pad','player-spawn'].includes(node.type) ? node.parameters?.placed
      : node.type === 'settlement' ? field?.metadata?.settlementPads?.length : field?.metadata?.bridgePads?.length;
    if (active) {
      warnings.push(`Placement “${nodeDisplayName(node,displayNames)}” was not exported: outside the supported terrain path.`);
      inspected.push(id);
    }
  }
  // A Water Body omitted from the selected output is not silently treated as
  // a successful water export, even if it had no evaluated/selected basins.
  // Source nodes captured in painted World tiles are excluded through handled.
  if(reportDisconnected)for(const node of nodes.values()) {
    if(node.type!=='water-body'||node.bypassed||included.has(node.id)||handled.has(node.id)||nodeOutputs.has(node.id))continue;
    warnings.push(`Water Body “${nodeDisplayName(node,displayNames)}” is not connected to this Terrain Output; no water exported from this node.`);
  }
  if(reportDisconnected)for(const node of nodes.values()) {
    if(node.type!=='player-spawn'||node.bypassed||!node.parameters?.placed||included.has(node.id)||handled.has(node.id)||nodeOutputs.has(node.id))continue;
    warnings.push(`Player Spawn “${nodeDisplayName(node,displayNames)}” is not connected to this Terrain Output; no spawn exported from this node.`);
  }
  if(reportDisconnected)for(const node of nodes.values()) {
    if(node.type!=='asset-placement'||node.bypassed||!node.parameters?.points?.length||included.has(node.id)||handled.has(node.id)||nodeOutputs.has(node.id))continue;
    warnings.push(`Asset Anchors “${nodeDisplayName(node,displayNames)}” is not connected to this Terrain Output; no assets exported from this node.`);
  }
  return { ...manifest, roads, zones, warnings, inspected, spawns };
}

export function evaluateWorld(plan, { size, name = 'Terrain', amplitude = 1, waterLevel = null, trees = false }, { onProgress } = {}) {
  if (!inRange(size, 2, 1000)) throw Error('Terrain size must be 2–1000 m.');
  if (!Number.isFinite(amplitude) || amplitude <= 0) throw Error('Invalid terrain height amplitude.');
  if (waterLevel !== null && !inRange(waterLevel,0,1)) throw Error('Water level must be 0–1.');
  if (plan.usesScript) throw Error('Bake reachable Script Nodes to a heightmap before World export.');
  if (!plan.terminal || plan.node.type === 'seamless-terrain-output')
    throw Error('World export requires a single Terrain Output.');
  const target = plan.refs[0].node;
  const manifest = { format: 'hannes-game-world', version: 2, geometry: 'glb',
    name: String(name).slice(0, 80), spawn: [.5, .5], spawn_yaw: 0, buildings: [], bridges: [], rivers: [], water_bodies: [], assets: [] };
  if (waterLevel !== null) {
    manifest.water_level = (waterLevel-.5)*size*.4*amplitude;
    if (!inRange(manifest.water_level,-100000,100000)) throw Error('Water elevation exceeds import bounds.');
  }
  const collectVegetation=trees||containsVegetation(plan.graph,plan.groups);
  const vegetation={seed:2026,roads:[],zones:[]};
  const warnings = [], handled = new Set(), tileSpawns = [];
  const activeWorlds = new Set(terrainLineage(plan.graph, target).path
    .filter(n => n.type === 'world' && !n.bypassed).map(n => n.id));
  const evaluation = evaluateGraph(plan.graph, {
    outputNodeId: target,
    onProgress: ({id,label}) => onProgress?.(`Evaluating ${plan.displayNames?.get(id) || label}`),
    worldTileCapture(node) {
      if (!activeWorlds.has(node.id)) return undefined;
      const { size: raster, tile } = worldDimensions(node.parameters?.worldResolution, node.parameters?.worldGrid);
      // The GLB spans samples 0..raster-1. A tile spans tile-1 sample intervals.
      // Use that same horizontal scale; height amplitude stays global.
      const scale = (tile - 1) / (raster - 1);
      const localNames = node.worldContext ? nodeDisplayNames(node.worldContext.graph,node.worldContext.groups) : plan.displayNames;
      return {
        captureTile: (graph, evaluated, terminal) => collectFeatures(graph, evaluated, terminal, size * scale, amplitude / scale, new Set(), localNames, false, collectVegetation),
        onTile(x, y, details) {
          onProgress?.(`Building World tile ${x+1}, ${y+1}`);
          const map = ([u,v]) => [(x * tile + u * (tile - 1)) / (raster - 1), (y * tile + v * (tile - 1)) / (raster - 1)];
          for (const spawn of details.spawns) {
            // Every painted occurrence is a distinct possible player start.
            if(tileSpawns.length<2) tileSpawns.push({...spawn,point:map(spawn.point)});
          }
          for (const a of details.assets) manifest.assets.push({...a,center:map(a.center)});
          for (const b of details.buildings) manifest.buildings.push({ ...b, center: map(b.center) });
          for (const b of details.bridges) manifest.bridges.push({ ...b, a: map(b.a), b: map(b.b) });
          for (const r of details.rivers) manifest.rivers.push({ ...r, points: r.points.map(map) });
          for (const b of details.water_bodies) manifest.water_bodies.push({...b,rects:b.rects.map(([x,y,a,c])=>[...map([x,y]),...map([a,c])])});
          if(collectVegetation){
            for(const r of details.roads)vegetation.roads.push({...r,points:r.points.map(map)});
            for(const z of details.zones)vegetation.zones.push({...z,bounds:[...map([0,0]),...map([1,1])]});
            if(vegetation.zones.length)checkLimits({...manifest,vegetation_zones:vegetation});
          }
          const scope = node.id.includes('/') ? node.id.slice(0, node.id.lastIndexOf('/') + 1) : '';
          for (const id of details.inspected) handled.add(scope + id);
          for (const warning of details.warnings) warnings.push(`World tile ${x+1}, ${y+1}: ${warning}`);
          checkLimits(manifest);
        }
      };
    }
  });
  const { result: terrain, nodeOutputs } = evaluation;
  if (!terrain?.data || terrain.metadata?.spherical || terrain.metadata?.seamlessTerrain?.gridSize > 1)
    throw Error('World export requires a single planar terrain.');
  const direct = collectFeatures(plan.graph, evaluation, target, size, amplitude, handled, plan.displayNames, true, collectVegetation);
  for (const key of ['buildings', 'bridges', 'rivers', 'water_bodies', 'assets']) manifest[key].push(...direct[key]);
  // One explicit spawn on the final terrain takes precedence over tile-local
  // markers. Never silently choose between multiple competing starts.
  if(direct.spawns.length>1)
    throw Error('Multiple Player Spawn nodes are placed on this Terrain Output. Uncheck Spawn placed on all but one.');
  if(!direct.spawns.length && tileSpawns.length>1)
    throw Error('Multiple Player Spawns in painted World tiles. Place one Player Spawn after the World node, or disable extra tile spawns.');
  const spawn=direct.spawns[0]??tileSpawns[0];
  // Omission protects authored headings (including zero) and legacy saves.
  if(!spawn)manifest.auto_spawn_view=true;
  if(spawn){
    manifest.spawn=spawn.point;
    manifest.spawn_yaw=spawn.yaw;
    if(direct.spawns.length&&tileSpawns.length)warnings.push('The Player Spawn on the final terrain overrides spawn markers in painted World tiles.');
  }

  if(collectVegetation){
    vegetation.roads.push(...direct.roads);
    vegetation.zones.push(...direct.zones);
    if(vegetation.zones.length){
      vegetation.seed=vegetationSeed(vegetation.zones);
      manifest.vegetation_zones=vegetation;
    }else if(trees){
      // A reachable controlled node on an unsupported path must never silently
      // turn into full-world trees. Report the missing coverage instead.
      const lost=direct.warnings.some(w=>w.startsWith("Vegetation “"))||
        warnings.some(w=>w.includes("Vegetation “"));
      if(lost)warnings.push("Automatic trees omitted because controlled vegetation could not be exported.");
      else manifest.vegetation={seed:2026,roads:vegetation.roads};
    }
  }
  warnings.push(...direct.warnings);
  for (const node of plan.graph.nodes) {
    if (node.type === 'world' && !node.bypassed && !activeWorlds.has(node.id) && nodeOutputs.has(node.id))
      warnings.push(`World “${nodeDisplayName(node,plan.displayNames)}” is outside the supported terrain path; placements in its tiles were not exported.`);
  }
  if(Object.hasOwn(manifest,'water_level')) {
    const hidden=manifest.water_bodies.filter(b=>b.level<=manifest.water_level+.001).length;
    if(hidden)warnings.push(`${hidden} water bodies lie at or below the optional global water level; Game will show the global surface instead. Disable horizontal water level for independent lakes.`);
  }
  checkLimits(manifest);
  if(!manifest.assets.length)delete manifest.assets;
  return { terrain, manifest, warnings };
}

export function buildWorldZip({ terrain, manifest }, { size, amplitude = 1, chunkGrid = 8, images = {}, chunkTextures = null }) {
  if (!inRange(size, 2, 1000) || !TERRAIN_CHUNK_GRIDS.includes(chunkGrid))
    throw Error('Invalid terrain size or chunk layout.');
  if (!Number.isFinite(amplitude) || amplitude <= 0) throw Error('Invalid terrain height amplitude.');
  let min = Infinity, max = -Infinity;
  for (const h of terrain.data) { min = Math.min(min, h); max = Math.max(max, h); }
  if ((max - min) * size * .4 * amplitude > 1000) throw Error('Terrain relief exceeds 1000 m.');
  let pixels = 0;
  for (const bytes of Object.values(images)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const w = view.getUint32(16), h = view.getUint32(20);
    pixels += w * h;
    if (w > 4096 || h > 4096 || pixels > 64 * 1024 * 1024)
      throw Error('Embedded terrain textures exceed HANNES Game limits.');
  }
  const glb = terrainGlb(terrain, { size, amplitude, chunkGrid, images, chunkTextures, collision: false });
  const json = new TextEncoder().encode(JSON.stringify(chunkTextures?{...manifest,chunk_textures:true}:manifest, null, 2));
  if (glb.byteLength + json.byteLength + 1024 > LIMIT) throw Error('World ZIP exceeds the 128 MiB import limit.');
  return zipFiles([{ name: 'world.json', data: json }, { name: 'terrain.glb', data: glb }]);
}
