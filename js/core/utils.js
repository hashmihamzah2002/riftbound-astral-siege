/* ============================================================
   utils.js — math helpers, RNG, object pool, spatial hash grid.
   Loaded first; everything else depends on these globals.
   ============================================================ */

const TAU = Math.PI * 2;

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
function choice(arr) { return arr[(Math.random() * arr.length) | 0]; }
function dist2(x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; }
function angleTo(x1, y1, x2, y2) { return Math.atan2(y2 - y1, x2 - x1); }

/** Format seconds as M:SS */
function fmtTime(s) {
  s = Math.max(0, Math.floor(s));
  const m = Math.floor(s / 60), sec = s % 60;
  return m + ":" + (sec < 10 ? "0" : "") + sec;
}

/** Weighted random pick. entries: [{item, w}] */
function weightedPick(entries) {
  let total = 0;
  for (let i = 0; i < entries.length; i++) total += entries[i].w;
  let roll = Math.random() * total;
  for (let i = 0; i < entries.length; i++) {
    roll -= entries[i].w;
    if (roll <= 0) return entries[i].item;
  }
  return entries.length ? entries[entries.length - 1].item : null;
}

/** Shortest distance from point (px,py) to segment (x1,y1)-(x2,y2). */
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.sqrt(dist2(px, py, x1, y1));
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = clamp(t, 0, 1);
  return Math.sqrt(dist2(px, py, x1 + dx * t, y1 + dy * t));
}

/** Deterministic pseudo-random in [0,1) from two integers (used for the starfield). */
function hash2(ix, iy) {
  let h = ix * 374761393 + iy * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  h = h ^ (h >> 16);
  return ((h >>> 0) % 100000) / 100000;
}

/* ------------------------------------------------------------
   Pool — recycles plain objects so the game never allocates
   memory in hot loops (prevents stutter with 300+ enemies).
   Usage: const p = new Pool(() => ({...})); const o = p.get(); ... p.put(o);
   ------------------------------------------------------------ */
class Pool {
  constructor(factory) {
    this.factory = factory;
    this.free = [];
  }
  get() { return this.free.length ? this.free.pop() : this.factory(); }
  put(obj) { this.free.push(obj); }
}

/** Swap-remove index i from array (O(1), order not preserved). Returns removed item. */
function swapRemove(arr, i) {
  const item = arr[i];
  arr[i] = arr[arr.length - 1];
  arr.pop();
  return item;
}

/* ------------------------------------------------------------
   SpatialGrid — spatial hash used for all enemy collision
   queries. Rebuilt each frame from live enemies; weapons and
   projectiles query circles/segments instead of scanning
   every enemy (keeps collisions ~O(1) per query).
   ------------------------------------------------------------ */
class SpatialGrid {
  constructor(cellSize) {
    this.cell = cellSize;
    this.map = new Map();   // key -> array of entities (arrays are reused between frames)
  }
  key(ix, iy) { return ix * 65536 + iy; } // fine for our arena size (indexes stay small)
  clear() {
    for (const arr of this.map.values()) arr.length = 0;
  }
  insert(e) {
    const ix = Math.floor(e.x / this.cell), iy = Math.floor(e.y / this.cell);
    const k = this.key(ix, iy);
    let arr = this.map.get(k);
    if (!arr) { arr = []; this.map.set(k, arr); }
    arr.push(e);
  }
  /** Calls cb(entity) for every entity in cells overlapping the circle.
      cb should do its own precise distance check. Return true from cb to stop early. */
  queryCircle(x, y, r, cb) {
    const c = this.cell;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iy = y0; iy <= y1; iy++) {
        const arr = this.map.get(this.key(ix, iy));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          if (cb(arr[i])) return;
        }
      }
    }
  }
  /** Query cells along a segment (coarse — cb must do the precise check). */
  querySegment(x1, y1, x2, y2, pad, cb) {
    const midX = (x1 + x2) / 2, midY = (y1 + y2) / 2;
    const halfLen = Math.sqrt(dist2(x1, y1, x2, y2)) / 2;
    this.queryCircle(midX, midY, halfLen + pad, cb);
  }
}
