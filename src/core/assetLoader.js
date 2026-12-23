/**
 * TACTICAL WARFARE (v1.4-final) — Drop-In Asset Loader
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §12 & §13
 * Loads optional public/sounds/manifest.json, public/icons/*.svg overrides, and public/models/*.glb overrides.
 */

const SOUNDS_MANIFEST_URL = '/sounds/manifest.json';
const ICONS_MANIFEST_URL = '/icons/manifest.json';
const MODELS_MANIFEST_URL = '/models/manifest.json';
const CHIPS_SPRITE_URL = '/icons/chips-sprite.svg';

function hasFetch() {
  return typeof fetch === 'function';
}

async function fetchJsonSafe(url) {
  if (!hasFetch()) return {};
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return {};
    const data = await res.json();
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

export function createAssetLoader() {
  let soundsManifest = {};
  let iconsManifest = {};
  let modelsManifest = {};
  let progress = 0;
  let initialized = false;
  let lastLoadedAt = 0;
  let spriteAvailable = false;

  async function reloadSounds() {
    soundsManifest = await fetchJsonSafe(SOUNDS_MANIFEST_URL);
    lastLoadedAt = Date.now();
    return { ...soundsManifest };
  }

  async function loadAll(onProgress) {
    progress = 0;
    const report = (value) => {
      progress = value;
      if (typeof onProgress === 'function') onProgress(progress);
    };

    report(0.1);
    soundsManifest = await fetchJsonSafe(SOUNDS_MANIFEST_URL);
    report(0.45);
    iconsManifest = await fetchJsonSafe(ICONS_MANIFEST_URL);
    report(0.75);
    modelsManifest = await fetchJsonSafe(MODELS_MANIFEST_URL);
    spriteAvailable = true;
    lastLoadedAt = Date.now();
    report(1.0);

    return {
      soundsCount: Object.keys(soundsManifest).length,
      iconsCount: Object.keys(iconsManifest).length,
      modelsCount: Object.keys(modelsManifest).length,
    };
  }

  function getSoundEntry(audioKey) {
    if (!audioKey) return null;
    if (soundsManifest[audioKey]) return soundsManifest[audioKey];
    const lower = String(audioKey).toLowerCase();
    if (soundsManifest[lower]) return soundsManifest[lower];
    for (const [k, v] of Object.entries(soundsManifest)) {
      if (k.toLowerCase() === lower) return v;
    }
    return null;
  }

  function getSoundsManifest() {
    return { ...soundsManifest };
  }

  function resolveIcon(iconId) {
    if (iconId && iconsManifest[iconId]) {
      return { type: 'override', href: iconsManifest[iconId] };
    }
    return { type: 'sprite', href: `${CHIPS_SPRITE_URL}#${iconId || 'sensor'}` };
  }

  function resolveModel(chassisId) {
    if (chassisId && modelsManifest[chassisId]) {
      return { type: 'glb', url: modelsManifest[chassisId] };
    }
    return { type: 'procedural', url: null };
  }

  function init(ctx = {}) {
    initialized = true;
    if (ctx.soundsManifest && typeof ctx.soundsManifest === 'object') {
      soundsManifest = { ...ctx.soundsManifest };
    }
    if (ctx.iconsManifest && typeof ctx.iconsManifest === 'object') {
      iconsManifest = { ...ctx.iconsManifest };
    }
    if (ctx.modelsManifest && typeof ctx.modelsManifest === 'object') {
      modelsManifest = { ...ctx.modelsManifest };
    }
    return api;
  }

  function update() {
    // Loading is async/event-triggered.
  }

  function exportState() {
    return {
      initialized,
      progress,
      lastLoadedAt,
      spriteAvailable,
      soundsManifest: { ...soundsManifest },
      iconsManifest: { ...iconsManifest },
      modelsManifest: { ...modelsManifest },
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.initialized === 'boolean') initialized = saved.initialized;
    if (typeof saved.progress === 'number') progress = saved.progress;
    if (typeof saved.lastLoadedAt === 'number') lastLoadedAt = saved.lastLoadedAt;
    if (typeof saved.spriteAvailable === 'boolean') spriteAvailable = saved.spriteAvailable;
    if (saved.soundsManifest && typeof saved.soundsManifest === 'object') {
      soundsManifest = { ...saved.soundsManifest };
    }
    if (saved.iconsManifest && typeof saved.iconsManifest === 'object') {
      iconsManifest = { ...saved.iconsManifest };
    }
    if (saved.modelsManifest && typeof saved.modelsManifest === 'object') {
      modelsManifest = { ...saved.modelsManifest };
    }
  }

  function dispose() {
    soundsManifest = {};
    iconsManifest = {};
    modelsManifest = {};
    progress = 0;
    initialized = false;
    lastLoadedAt = 0;
    spriteAvailable = false;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    loadAll,
    reloadSounds,
    getSoundEntry,
    getSoundsManifest,
    resolveIcon,
    resolveModel,
    getProgress: () => progress,
  };

  return api;
}

export const assetLoader = createAssetLoader();

export const init = (ctx) => assetLoader.init(ctx);
export const update = (dt, ctx) => assetLoader.update(dt, ctx);
export const exportState = () => assetLoader.exportState();
export const importState = (s) => assetLoader.importState(s);
export const dispose = () => assetLoader.dispose();

export default assetLoader;
