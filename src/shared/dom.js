/** DOM helper shared by the editor and the 3D viewer. */
export const $ = (id) => document.getElementById(id);

export async function loadHtmlFragment(url, label) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${label} (HTTP ${response.status}).`);
  const template = document.createElement("template");
  template.innerHTML = await response.text();
  if (template.content.childElementCount !== 1) throw new Error(`Invalid markup for ${label}.`);
  return template.content.firstElementChild;
}
