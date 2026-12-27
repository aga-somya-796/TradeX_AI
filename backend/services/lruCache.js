/**
 * Simple LRU Cache with per-entry TTL expiry.
 * Zero external dependencies – uses plain JavaScript Map.
 */
class LRUCache {
  constructor(maxSize = 200) {
    this.maxSize = maxSize;
    this._store = new Map(); // key → { value, expiresAt }
  }

  get(key) {
    const entry = this._store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this._store.delete(key);
      return null;
    }
    // LRU: refresh position
    this._store.delete(key);
    this._store.set(key, entry);
    return entry.value;
  }

  set(key, value, ttlMs = 60_000) {
    if (this._store.has(key)) this._store.delete(key);
    if (this._store.size >= this.maxSize) {
      // Evict oldest entry
      this._store.delete(this._store.keys().next().value);
    }
    this._store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key) {
    this._store.delete(key);
  }

  clear() {
    this._store.clear();
  }

  get size() {
    return this._store.size;
  }
}

module.exports = { LRUCache };

