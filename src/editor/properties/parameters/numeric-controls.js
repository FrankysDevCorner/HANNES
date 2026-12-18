/** Hint text with the allowed range of a number parameter. */
export function renderRangeNote(p, wrap, spec) {
  const rangeNote = document.createElement("small");
  rangeNote.className = "parameter-range-note";
  const rangeText =
    spec.min !== undefined && spec.max !== undefined
      ? `${spec.min} – ${spec.max}`
      : spec.min !== undefined
        ? `≥ ${spec.min}`
        : spec.max !== undefined
          ? `≤ ${spec.max}`
          : "free numeric input";
  const kind =
    p.valueKind === "signed" || p.valueKind === "signed-multiplier"
      ? " · signed"
      : spec.min === 0 && spec.max === 1
        ? " · normalized"
        : p.type === "integer"
          ? " · integer"
          : " · parameter-specific";
  rangeNote.textContent = `Range: ${rangeText}${kind}`;
  rangeNote.title =
    "The slider may show a narrower recommended range than the numeric input allows.";
  rangeNote.id = "inspector-range-" + p.id;
  const field = wrap.querySelector('input[type="number"]');
  if (field) {
    field.setAttribute('aria-describedby', rangeNote.id);
    field.title = rangeNote.textContent;
  }
  wrap.append(rangeNote);
}

/** Range slider for a number parameter. */
export function renderParameterSlider(p, wrap, spec, input, commitParameter) {
  const slider = document.createElement("input");
  slider.type = "range";
  slider.setAttribute("aria-label", p.label);
  slider.min = spec.sliderMin;
  slider.max = spec.sliderMax;
  slider.step = spec.sliderStep;
  slider.value = Math.max(spec.sliderMin, Math.min(spec.sliderMax, Number(input.value)));
  slider.title = `${p.label}: ${spec.sliderMin} – ${spec.sliderMax}, step ${spec.sliderStep}`;
  slider.addEventListener("input", () => {
    input.value = slider.value;
    input.dispatchEvent(new Event("input"));
  });
  slider.addEventListener("change", () => {
    commitParameter();
  });
  input.addEventListener("input", () => {
    const v = Number(input.value);
    if (input.value.trim() !== "" && Number.isFinite(v))
      slider.value = Math.max(spec.sliderMin, Math.min(spec.sliderMax, v));
  });
  wrap.append(slider);
}
