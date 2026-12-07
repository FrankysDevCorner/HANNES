// Shared immutable layer-list editing for the inspector and Material Studio.
export function editMaterialLayerList(layers, selected, action) {
  if (action === "add" && layers.length < 64) {
    const next = structuredClone(layers);
    let n = next.length + 1;
    while (next.some((layer) => layer.name === `Layer ${n}`)) n++;
    next.push({ name: `Layer ${n}`, height: 0.5, color: "#888888", texture: null });
    return { layers: next, selected: next.length - 1 };
  }
  if (
    action === "remove" &&
    layers.length > 1 &&
    Number.isInteger(selected) &&
    selected >= 0 &&
    selected < layers.length
  ) {
    const next = structuredClone(layers);
    next.splice(selected, 1);
    return { layers: next, selected: Math.min(selected, next.length - 1) };
  }
  return { layers, selected };
}
