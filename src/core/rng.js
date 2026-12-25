/**
 * TACTICAL WARFARE (v1.7-P1) — Deterministic Seeded PRNG (mulberry32 / sfc32)
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §4.10
 * Replaces Math.random() inside src/gameplay/ and gameplay-affecting world events.
 * Zero external dependencies. Bound closure methods allow passing rng.next directly.
 */

const DEFAULT_SEED = 1337;
const UINT32_SCALE = 4294967296; // 2^32

export function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.floor(seed) >>> 0) || 0;
  }
  if (typeof seed === 'string' && seed.length > 0) {
    // FNV-1a 32-bit hash for deterministic string seeds
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  return DEFAULT_SEED >>> 0;
}

function splitMix32Next(stateRef) {
  stateRef.x = (stateRef.x + 0x9e3779b9) >>> 0;
  let z = stateRef.x;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  return (z ^ (z >>> 16)) >>> 0;
}

export function createMulberry32(seed = DEFAULT_SEED) {
  let s = hashSeed(seed);

  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_SCALE;
  };

  next.getState = () => s >>> 0;
  next.setState = (nextState) => {
    s = (Number(nextState) >>> 0) || 0;
  };
  return next;
}

export function createSfc32(seed = DEFAULT_SEED) {
  const ref = { x: hashSeed(seed) };
  let a = splitMix32Next(ref);
  let b = splitMix32Next(ref);
  let c = splitMix32Next(ref);
  let d = splitMix32Next(ref);

  const stepRaw = () => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / UINT32_SCALE;
  };

  // Warm up 12 rounds to diffuse initial seed bits
  for (let i = 0; i < 12; i += 1) stepRaw();

  const next = () => stepRaw();
  next.getState = () => [a >>> 0, b >>> 0, c >>> 0, d >>> 0];
  next.setState = (arr) => {
    if (!Array.isArray(arr) || arr.length < 4) return;
    a = (Number(arr[0]) >>> 0) || 0;
    b = (Number(arr[1]) >>> 0) || 0;
    c = (Number(arr[2]) >>> 0) || 0;
    d = (Number(arr[3]) >>> 0) || 0;
  };
  return next;
}

function buildGenerator(seed, algorithm) {
  return algorithm === 'mulberry32' ? createMulberry32(seed) : createSfc32(seed);
}

export function createRng(seed = DEFAULT_SEED, { algorithm = 'sfc32' } = {}) {
  let activeAlgorithm = algorithm === 'mulberry32' ? 'mulberry32' : 'sfc32';
  let activeSeed = seed ?? DEFAULT_SEED;
  let gen = buildGenerator(activeSeed, activeAlgorithm);
  let callCount = 0;

  const next = () => {
    callCount += 1;
    return gen();
  };

  const range = (min, max) => min + next() * (max - min);

  const int = (min, maxInclusive) => {
    const lo = Math.floor(min);
    const hi = Math.floor(maxInclusive);
    if (hi <= lo) return lo;
    return lo + Math.floor(next() * (hi - lo + 1));
  };

  const chance = (p) => next() < p;

  const pick = (arr) => {
    if (!Array.isArray(arr) || arr.length === 0) return undefined;
    return arr[Math.floor(next() * arr.length)];
  };

  const shuffle = (arr) => {
    if (!Array.isArray(arr)) return [];
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const reseed = (newSeed = DEFAULT_SEED, nextAlgorithm = activeAlgorithm) => {
    activeAlgorithm = nextAlgorithm === 'mulberry32' ? 'mulberry32' : 'sfc32';
    activeSeed = newSeed ?? DEFAULT_SEED;
    gen = buildGenerator(activeSeed, activeAlgorithm);
    callCount = 0;
    return api;
  };

  const fork = (salt = 0) => {
    const curRaw = Math.floor(next() * UINT32_SCALE) >>> 0;
    const childSeed = (curRaw ^ Math.imul(hashSeed(salt), 0x9e3779b1)) >>> 0;
    return createRng(childSeed, { algorithm: activeAlgorithm });
  };

  const init = (ctx = {}) => {
    if (ctx && typeof ctx === 'object' && ctx.seed !== undefined) {
      reseed(ctx.seed, ctx.algorithm ?? activeAlgorithm);
    }
    return api;
  };

  const update = () => {};

  const exportState = () => ({
    seed: activeSeed,
    algorithm: activeAlgorithm,
    state: gen.getState(),
    callCount,
  });

  const importState = (saved) => {
    if (!saved || typeof saved !== 'object') return;
    if (saved.algorithm === 'mulberry32' || saved.algorithm === 'sfc32') {
      activeAlgorithm = saved.algorithm;
    }
    if (saved.seed !== undefined) activeSeed = saved.seed;
    gen = buildGenerator(activeSeed, activeAlgorithm);
    if (saved.state !== undefined) {
      gen.setState(saved.state);
    }
    callCount = Number.isFinite(Number(saved.callCount)) ? Math.max(0, Math.floor(Number(saved.callCount))) : 0;
  };

  const dispose = () => {
    reseed(DEFAULT_SEED, 'sfc32');
  };

  const api = {
    next,
    range,
    int,
    chance,
    pick,
    shuffle,
    fork,
    reseed,
    getSeed: () => activeSeed,
    getAlgorithm: () => activeAlgorithm,
    getCallCount: () => callCount,
    init,
    update,
    exportState,
    importState,
    dispose,
  };

  return api;
}

export const simRng = createRng(DEFAULT_SEED);
export const simRandom = () => simRng.next();
export const resetSimRng = (seed = DEFAULT_SEED) => simRng.reseed(seed);

export const init = (ctx) => simRng.init(ctx);
export const update = (dt, ctx) => simRng.update(dt, ctx);
export const exportState = () => simRng.exportState();
export const importState = (s) => simRng.importState(s);
export const dispose = () => simRng.dispose();

export default simRng;
