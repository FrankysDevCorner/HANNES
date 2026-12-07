export function bindToolbarDropdowns(toolbar) {
  const dropdowns = [...toolbar.querySelectorAll("details.toolbar-dropdown")];
  for (const dropdown of dropdowns) {
    dropdown.addEventListener("click", event => {
      if (event.target.closest("button")) dropdown.open = false;
    });
  }
  document.addEventListener("pointerdown", event => {
    for (const dropdown of dropdowns) {
      if (dropdown.open && !dropdown.contains(event.target)) dropdown.open = false;
    }
  });
}
