export function exportField(label, control) {
  const wrapper = document.createElement("label");
  wrapper.className = "hannes-export-field";
  const caption = document.createElement("span");
  caption.textContent = label;
  wrapper.append(caption, control);
  return wrapper;
}
