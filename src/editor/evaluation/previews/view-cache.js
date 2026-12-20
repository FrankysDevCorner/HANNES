import { previewPixels } from "./preview.js";

/** Bounded, presentation-only cache. No full-size terrain rasters are stored here.
 * Scope keys include the occurrence path, not just the group template ID.
 */
export class ViewCache {
  constructor(limit = 6) {
    this.limit = limit;
    this.scopes = new Map();
  }
  get(path, scope) {
    const key = JSON.stringify(path);
    let entry = this.scopes.get(key);
    if (!entry || entry.scope !== scope)
      entry = {scope, previews:new Map(), comparison:null, choice:null};
    this.scopes.delete(key);
    this.scopes.set(key, entry);
    while (this.scopes.size > this.limit)
      this.scopes.delete(this.scopes.keys().next().value);
    return entry;
  }
  invalidate(path, scope) {
    // Preserve current ordinary preview signatures across actual edits, as in R2.
    // Other scopes and all comparisons must be revalidated after data changes.
    const current = this.get(path, scope);
    current.comparison = null;
    for (const [id,preview] of current.previews) if (preview.signature === null) current.previews.delete(id);
    this.scopes.clear();
    this.scopes.set(JSON.stringify(path), current);
    return current;
  }
}

/** Compact pixel payload with original dimensions, identical to the comparison
 * canvas rendering. Permit errors to remain errors, without caching raster data.
 */
export function compactComparison(value) {
  if (!value?.result) return {error:value?.error ?? "Select a node"};
  const {width,height} = value.result;
  return {pixels:previewPixels(value.result,256),width,height};
}

/** Main result (including a settled failure or no-output state) belongs to the
 * selected root output, irrespective of the currently displayed group.
 */
export function retainedMainRecord(record, outputId, snapshot) {
  return record && record.outputId === outputId && record.result === snapshot ? record : null;
}

/** View-only events must not supersede an in-flight main graph request.
 * External dispatches (exports etc.) own a different request ID.
 */
export function deferViewRefresh(pending, requestId, reason) {
  if (!pending || pending.requestId !== requestId) return false;
  pending.refresh = reason;
  return true;
}
