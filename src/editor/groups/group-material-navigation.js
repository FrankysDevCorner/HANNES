/** Direct material editors available inside a reusable group. */
const MATERIAL_TYPES = new Set(["height-material-layers", "pbr-material-layers", "procedural-material-distribution"]);

export function groupMaterialEditors(group) {
  if (!group || !Array.isArray(group.nodes)) return [];
  return group.nodes
    .filter((node) => MATERIAL_TYPES.has(node.type))
    .map((node) => ({
      id: node.id,
      label:
        node.title?.trim() ||
        (node.type === "height-material-layers"
          ? "Height Material Layers"
          : node.type === "pbr-material-layers"
            ? "PBR Material Layers"
          : "Procedural Material Distribution"),
    }));
}
