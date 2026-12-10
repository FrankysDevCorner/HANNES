// Split focused data wires into solid exterior and dashed node crossings.
// Both paths are visual only; the original hit path remains behind nodes.
const NS = "http://www.w3.org/2000/svg";
let serial = 0;
const svg = (name, attrs = {}) => {
  const el = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
};
export function styleFocusedOverlap(layer, path, bodies) {
  layer.querySelector(".wire-crossing-defs")?.remove();
  layer.querySelector(".wire-crossing")?.remove();
  path.removeAttribute("mask");
  const visible = bodies.filter(b => b.width > 0 && b.height > 0);
  if (!visible.length) return;
  const box = path.getBBox();
  const bounds = {x: box.x-8, y: box.y-8, width: box.width+16, height: box.height+16};
  const id = `wire-crossing-${++serial}`;
  const defs = svg("defs", {class: "wire-crossing-defs"});
  const mask = svg("mask", {id: `${id}-mask`, maskUnits: "userSpaceOnUse", maskContentUnits: "userSpaceOnUse", ...bounds});
  mask.append(svg("rect", {...bounds, fill: "white"}));
  const clip = svg("clipPath", {id: `${id}-clip`, clipPathUnits: "userSpaceOnUse"});
  for (const {x,y,width,height} of visible) {
    const rect = {x,y,width,height,rx:9};
    mask.append(svg("rect", {...rect, fill:"black"}));
    clip.append(svg("rect", rect));
  }
  defs.append(mask, clip);
  const crossing = path.cloneNode(false);
  crossing.classList.add("wire-crossing");
  crossing.setAttribute("clip-path", `url(#${id}-clip)`);
  crossing.setAttribute("stroke-width", "2");
  crossing.setAttribute("stroke-dasharray", "5 4");
  crossing.setAttribute("opacity", "0.85");
  crossing.setAttribute("pointer-events", "none");
  path.setAttribute("mask", `url(#${id}-mask)`);
  layer.prepend(defs);
  layer.append(crossing);
}
