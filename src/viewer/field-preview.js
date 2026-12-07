/** Field outputs represent scalar data, not terrain elevation. */
export function isPaintedScalarField(result) {
  return ["mask", "material-weight"].includes(result?.metadata?.fieldPainter?.mode);
}

/** A scalar field should be displayed as a flat grayscale surface. */
export function previewElevation(sample, amplitude, result) {
  return isPaintedScalarField(result) ? 0 : (sample - 0.5) * amplitude * 0.8;
}

export function previewMaterialMode(requestedMode, result) {
  return isPaintedScalarField(result) ? "grayscale" : requestedMode;
}
