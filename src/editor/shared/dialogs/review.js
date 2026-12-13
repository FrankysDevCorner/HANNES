export function reviewDialog(title, html) {
  const box = document.createElement("dialog");
  box.className = "review-dialog";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", title);
  // Only static, application-owned markup goes into this template.
  box.innerHTML = '<header><strong></strong><button type="button" class="hannes-window-close" aria-label="Close">×</button></header>' + html;
  box.querySelector("strong").textContent = title;
  box.querySelector("header button").onclick = () => box.close();
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
  return box;
}
