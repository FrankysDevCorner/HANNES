// The Water Body node never modifies the terrain heights. While the worker
// recalculates basin selection after an edit, its last displayed terrain is
// still a valid spatial reference. Do not retain it across other edit targets
// or a replacement of the displayed field without a matching sample.
export const isManualRegion = node => node?.type === "water-body" &&
  node.parameters.mode === "Manual region";

export function manualRegionSurface(previous, node, sample, view) {
  const field = view.heightmap;
  if (!isManualRegion(node) || !field || !view.mesh ||
      field.metadata?.spherical || view.mesh.userData?.planetMaterial) return null;
  if (sample?.node === node) return {node, field};
  return previous?.node === node && previous.field === field ? previous : null;
}
