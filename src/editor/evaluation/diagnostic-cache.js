import { worldTileStoreStats, clearWorldTileStore } from "../../engine/nodes/compositing/world/tile-evaluation.js";
/** Bounded evaluation cache with lightweight, payload-only diagnostics.
 * Bytes count unique ArrayBuffers per entry, not JavaScript object overhead.
 */
export function payloadBytes(value) {
  const seen = new WeakSet();
  const buffers = new Set();
  function walk(item) {
    if (!item || typeof item !== 'object' || seen.has(item)) return;
    seen.add(item);
    if (ArrayBuffer.isView(item)) { buffers.add(item.buffer); return; }
    if (item instanceof ArrayBuffer) { buffers.add(item); return; }
    if (item instanceof Map) { for (const [k,v] of item) { walk(k); walk(v); } return; }
    if (item instanceof Set) { for (const v of item) walk(v); return; }
    for (const v of Object.values(item)) walk(v);
  }
  walk(value);
  return [...buffers].reduce((sum, buffer) => sum + buffer.byteLength, 0);
}

export class DiagnosticCache extends Map {
  constructor({ maxEntries = 160, maxBytes = 256 * 1048576 } = {}) {
    super();
    this.maxEntries = maxEntries;
    this.maxBytes = maxBytes;
    this.oversizedSkips = 0;
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
    this.bytes = 0;
    this.entryCosts = new Map();
  }
  has(key) {
    const found = super.has(key);
    if (found) this.hits++;
    else this.misses++;
    return found;
  }
  get(key) {
    if (!super.has(key)) return undefined;
    const value = super.get(key); super.delete(key); super.set(key, value); return value;
  }
  setBudget(maxBytes) {
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new RangeError("Invalid cache budget");
    this.maxBytes = maxBytes; this.trim();
  }
  set(key, value) {
    if (super.has(key)) this.delete(key);
    const cost = payloadBytes(value);
    if (cost > this.maxBytes) { this.oversizedSkips++; return this; }
    super.set(key, value);
    this.entryCosts.set(key, cost);
    this.bytes += cost;
    this.trim();
    return this;
  }
  delete(key) {
    if (!super.has(key)) return false;
    this.bytes -= this.entryCosts.get(key);
    this.entryCosts.delete(key);
    return super.delete(key);
  }
  clear() { super.clear(); this.entryCosts.clear(); this.bytes = 0; clearWorldTileStore(this); }
  trim() {
    while (this.size > this.maxEntries || this.bytes > this.maxBytes) {
      this.delete(this.keys().next().value);
      this.evictions++;
    }
  }
  stats() {
    return { hits: this.hits, misses: this.misses, payloadBytes: this.bytes,
      entries: this.size, evictions: this.evictions, maxEntries: this.maxEntries, maxBytes: this.maxBytes, oversizedSkips: this.oversizedSkips, worldTiles: worldTileStoreStats(this) };
  }
}
