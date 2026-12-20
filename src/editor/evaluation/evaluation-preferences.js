/** Private, device-local opt-in. No project data or migration is involved. */
export const CANCEL_SUPERSEDED_KEY = "hannes-cancel-superseded-evaluations-v1";

let sessionPreference = null;
export function cancelSupersededEvaluations() {
  if (sessionPreference !== null) return sessionPreference;
  try {
    return localStorage.getItem(CANCEL_SUPERSEDED_KEY) === "true";
  } catch {
    return false;
  }
}

export function setCancelSupersededEvaluations(enabled) {
  sessionPreference = enabled === true;
  try {
    localStorage.setItem(CANCEL_SUPERSEDED_KEY, String(sessionPreference));
  } catch {
    // Keep the choice for this session even if persistence is unavailable.
  }
}
