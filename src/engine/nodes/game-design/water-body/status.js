/** Shared authoring/export diagnostics, derived from the exact evaluated field. */
export function waterStatus(metadata) {
  const d=metadata?.waterDiagnostics;
  if(!d)return {text:'Connect terrain and use Edit water in 3D View to detect basins.',warning:false};
  const {mode,detected,filtered,candidates,selected,pointCount,selectedOmitted}=d;
  const count=selected+' / '+candidates+' water bodies selected';
  let reason='';
  if(!detected)reason='No natural basin detected. Flat or open slopes stay dry.';
  else if(!candidates)reason='All basins excluded by filters. Lower Minimum area and Minimum depth.';
  else if(mode==='Automatic (selected)'&&!selected)reason=pointCount?'Saved picks no longer match wet basins. Select a highlighted basin again.':'Select a highlighted basin or use the basin list.';
  else if(mode==='Manual region'&&pointCount<3)reason='Draw a region with at least three points across a basin.';
  else if(mode==='Manual region'&&!selected)reason='No natural basin intersects the drawn region. Move the outline over a highlighted basin.';
  if(selectedOmitted)reason+=(reason?' ':'')+selectedOmitted+' selected basins omitted (32-body limit).';
  const omitted=metadata.waterOmitted??0;
  const detail=filtered?' · '+filtered+' filtered':'';
  return {text:count+detail+(omitted?' · '+omitted+' omitted (limit 32)':'')+(reason?' · '+reason:''),warning:!!reason,reason,selected,candidates};
}
