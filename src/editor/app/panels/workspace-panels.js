import { loadHtmlFragment } from "../../../shared/dom.js";

const builtInPanels = [
  {
    id: "editor",
    slot: "graph",
    title: "Graph",
    url: new URL("../../graph/panel/graph.html", import.meta.url),
    root: "section",
  },
  {
    id: "props",
    slot: "properties",
    title: "Properties",
    url: new URL("../../properties/panel/properties.html", import.meta.url),
    root: "#props-panel",
    body: "#node-properties",
  },
  {
    id: "previews",
    slot: "preview",
    title: "3D Preview",
    url: new URL("../../../viewer/panel/preview.html", import.meta.url),
    root: "#preview-panel",
    body: ".preview-scroll-body",
  },
  ...[
    ["cross-section", "Terrain Cross-Section", "cross-section-view"],
    ["timeline", "Terrain Time Machine", "terrain-timeline-view"],
    ["compare", "Before / After", "compare-view"],
  ].map(([id, title, root]) => ({ id, slot: id, title,
    url: new URL(`../../../viewer/panel/${id}.html`, import.meta.url), root: `#${root}` })),
];

export async function mountWorkspacePanels() {
  const panels = await Promise.all(builtInPanels.map(async ({ id, slot, title, url, root, body }) => {
    const anchor = document.querySelector(`main > [data-panel-slot="${slot}"]`);
    if (!anchor) throw new Error(`Missing workspace slot for ${title}.`);
    const element = await loadHtmlFragment(url, title);
    const tabBody = body ? element?.querySelector(body) : null;
    if (!element?.matches(root) || body && !tabBody) {
      throw new Error(`Invalid markup for ${title}.`);
    }
    return { id, title, element, tabBody, anchor };
  }));

  return Object.fromEntries(panels.map(({ id, title, element, tabBody, anchor }) => {
    anchor.replaceWith(element);
    return [id, { title, element, tabBody }];
  }));
}
