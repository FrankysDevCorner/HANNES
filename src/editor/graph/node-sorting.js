/** Stable, locale-aware alphabetical ordering shared by node creation surfaces. */
const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
export function sortNodeDefinitions(definitions) {
  return [...definitions].sort(
    (a, b) => collator.compare(a.label, b.label) || collator.compare(a.type, b.type),
  );
}
export function sortLibraryEntries(entries) {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => collator.compare(a.entry.name, b.entry.name) || a.index - b.index);
}

/** Sort display records only; preserve graph order and fallback numbering. */
export function sortOutputOptions(options) {
  return [...options].sort((a,b) => collator.compare(a.label,b.label));
}
