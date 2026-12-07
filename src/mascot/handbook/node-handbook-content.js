import { workshopNotes } from "./workshop-notes.js";
// Editorial notes from the v40 handbook, grouped by node family.
import { compositingNotes } from "./compositing.js";
import { filtersNotes } from "./filters.js";
import { generatorsNotes } from "./generators.js";
import { masksNotes } from "./masks.js";
import { materialsNotes } from "./materials.js";
import { mathValuesNotes } from "./math-values.js";
import { modifiersNotes } from "./modifiers.js";
import { otherNotes } from "./other.js";
import { outputNotes } from "./output.js";

export const DETAILS = {
  ...compositingNotes,
  ...filtersNotes,
  ...generatorsNotes,
  ...masksNotes,
  ...materialsNotes,
  ...mathValuesNotes,
  ...modifiersNotes,
  ...otherNotes,
  ...outputNotes,
};

for (const [type, notes] of Object.entries(workshopNotes)) {
  const previous = DETAILS[type] ?? {};
  DETAILS[type] = {...previous, ...notes, parameterNotes: {...previous.parameterNotes, ...notes.parameterNotes}};
}
