/**
 * TACTICAL WARFARE (v1.7-P4) — Web Audio Engine (129 Keys + Audio v2.1)
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §5, §12 & 01C_SPEC_WORLD_META_UI_AUDIO.md §6
 * Fallback chain: specific drop-in file -> category drop-in file -> procedural Web Audio synth.
 */

import {
  AUDIO_DEFAULTS,
  AUDIO_KEYS,
  AUDIO_REGISTRY,
  PERF_CONFIG,
  STORAGE_KEYS,
} from '../config/balanceConfig.js';
import { assetLoader as defaultAssetLoader } from '../core/assetLoader.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { state as defaultState } from '../core/state.js';
import { adaptiveSynthScore as defaultAdaptiveScore } from './adaptiveSynthScore.js';

const AUDIO_KEY_ALIASES = Object.freeze({
  c4_detonate: 'breach_blast',
  air_event_warning: 'flyover_jet',
  ground_event_warning: 'earthquake_rumble',
  supply_drop_land: 'crate_land_thud',
  airstrike_boom: 'breach_blast',
  emp_blast: 'emp',
  thermal_vent_hiss: 'thermal_hiss',
  emp_ground_surge: 'ground_surge',
  sinkhole_collapse: 'earthquake_rumble',
  radio_chirp: 'quick_chat_ping',
  ammo_rack_boom: 'ammo_cookoff_boom',
  core_recovered: 'pickup_item',
  core_delivered: 'relay_capture',
  mine_trigger: 'mine_beep',
  cargo_drone_inbound: 'cargo_drone_flyby',
  go_code_horn: 'overdrive_siren',
});

function getLocalStorageSafe() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function trimLeadingSilence(samples, sampleRate, threshold = PERF_CONFIG.audioTrimThreshold) {
  if (!samples || samples.length === 0 || !sampleRate) {
    return { offsetSamples: 0, offsetSec: 0 };
  }
  for (let i = 0; i < samples.length; i += 1) {
    if (Math.abs(samples[i]) > threshold) {
      return { offsetSamples: i, offsetSec: i / sampleRate };
    }
  }
  return { offsetSamples: samples.length, offsetSec: samples.length / sampleRate };
}

function createNoiseBuffer(audioCtx, durationSec = 0.5) {
  const sampleCount = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, sampleCount, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createReverbImpulse(audioCtx, durationSec, decay) {
  const len = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const impulse = audioCtx.createBuffer(2, len, audioCtx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const channel = impulse.getChannelData(ch);
    for (let i = 0; i < len; i += 1) {
      const env = Math.pow(1 - i / len, decay);
      channel[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

function setAudioParamSmooth(param, value, now, tau = 0.05) {
  if (!param) return;
  if (typeof param.setTargetAtTime === 'function') {
    param.setTargetAtTime(value, now, tau);
  } else {
    param.value = value;
  }
}

export function createAudioEngine({
  loader = defaultAssetLoader,
  bus = defaultEventBus,
  stateStore = defaultState,
  score = defaultAdaptiveScore,
} = {}) {
  let activeLoader = loader;
  let activeBus = bus;
  let activeState = stateStore;
  let activeScore = score;

  let audioCtx = null;
  let masterGain = null;
  let channelGains = {};
  let musicLayerGains = {};
  let reverbNode = null;
  let reverbSendGain = null;
  let noiseBuffer = null;

  let volumes = {
    master: AUDIO_DEFAULTS.master,
    sfx: AUDIO_DEFAULTS.sfx,
    music: AUDIO_DEFAULTS.music,
    voiceSynth: AUDIO_DEFAULTS.voiceSynth,
  };
  let muted = AUDIO_DEFAULTS.muted;
  let adaptiveScoreEnabled = AUDIO_DEFAULTS.adaptiveScore;
  let bunkerReverbMix = AUDIO_DEFAULTS.bunkerReverbDefaultMix;

  let threatLevel = 0;
  let overdrive = false;
  let musicMix = { ambientGain: 1, combatGain: 0 };
  let musicContext = 'menu'; // 'menu' | 'combat' | 'silent'
  let dropInMusicActive = false;
  const activeMusicHandles = {
    menu_music: null,
    ambient_music: null,
    combat_music: null,
  };

  const rawBufferCache = new Map();
  const decodedBuffers = new Map();
  const fetchInFlight = new Map();
  const decodeInFlight = new Map();
  const activeVoicesByKey = new Map();
  const unsubscribers = [];
  let gestureUnlocked = false;
  let onGestureBound = null;
  let playCount = 0;
  let lastPlayedKey = null;
  let musicSyncToken = 0;

  function resolveKey(rawKey) {
    if (!rawKey) return '';
    if (AUDIO_REGISTRY[rawKey]) return rawKey;
    const lower = String(rawKey).toLowerCase();
    if (AUDIO_REGISTRY[lower]) return lower;
    if (AUDIO_KEY_ALIASES[lower]) return AUDIO_KEY_ALIASES[lower];
    if (AUDIO_KEY_ALIASES[rawKey]) return AUDIO_KEY_ALIASES[rawKey];
    return rawKey;
  }

  function persistAudioSettings() {
    const payload = {
      ...volumes,
      muted,
      adaptiveScore: adaptiveScoreEnabled,
    };
    const ls = getLocalStorageSafe();
    if (ls) {
      try {
        ls.setItem(STORAGE_KEYS.AUDIO_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage errors.
      }
    }
    const meta = activeState?.getSlice('meta');
    if (meta?.userSettings?.audio) {
      activeState.updateSlice(
        'meta',
        {
          ...meta,
          userSettings: {
            ...meta.userSettings,
            audio: { ...meta.userSettings.audio, ...payload },
          },
        },
        'audio',
      );
    }
  }

  function loadAudioSettings() {
    const metaAudio = activeState?.getSlice('meta')?.userSettings?.audio;
    let saved = metaAudio ? { ...metaAudio } : {};
    const ls = getLocalStorageSafe();
    if (ls) {
      try {
        const raw = ls.getItem(STORAGE_KEYS.AUDIO_KEY);
        if (raw) saved = { ...saved, ...JSON.parse(raw) };
      } catch {
        // Ignore malformed cache.
      }
    }
    for (const ch of ['master', 'sfx', 'music', 'voiceSynth']) {
      if (typeof saved[ch] === 'number') {
        volumes[ch] = Math.max(0, Math.min(1, saved[ch]));
      }
    }
    if (typeof saved.muted === 'boolean') muted = saved.muted;
    if (typeof saved.adaptiveScore === 'boolean') adaptiveScoreEnabled = saved.adaptiveScore;
  }

  function applyMusicCrossfade() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime ?? 0;
    const hasMenu = Boolean(activeLoader?.getSoundEntry?.('menu_music')?.file);
    const hasAmbient = Boolean(activeLoader?.getSoundEntry?.('ambient_music')?.file);
    const hasCombat = Boolean(activeLoader?.getSoundEntry?.('combat_music')?.file);

    if (musicContext === 'menu') {
      setAudioParamSmooth(musicLayerGains.menu_music?.gain, hasMenu ? 1.0 : 0, now, 0.18);
      setAudioParamSmooth(musicLayerGains.ambient_music?.gain, 0, now, 0.18);
      setAudioParamSmooth(musicLayerGains.combat_music?.gain, 0, now, 0.18);
      return;
    }

    if (musicContext === 'combat') {
      setAudioParamSmooth(musicLayerGains.menu_music?.gain, 0, now, 0.18);
      if (hasAmbient && hasCombat) {
        setAudioParamSmooth(musicLayerGains.ambient_music?.gain, Math.max(0, 1 - threatLevel), now, 0.25);
        setAudioParamSmooth(musicLayerGains.combat_music?.gain, Math.min(1, threatLevel), now, 0.25);
      } else if (hasCombat) {
        setAudioParamSmooth(musicLayerGains.ambient_music?.gain, 0, now, 0.18);
        setAudioParamSmooth(musicLayerGains.combat_music?.gain, 0.75 + 0.25 * threatLevel, now, 0.25);
      } else if (hasAmbient) {
        setAudioParamSmooth(musicLayerGains.ambient_music?.gain, 1.0, now, 0.25);
        setAudioParamSmooth(musicLayerGains.combat_music?.gain, 0, now, 0.18);
      }
      return;
    }

    setAudioParamSmooth(musicLayerGains.menu_music?.gain, 0, now, 0.15);
    setAudioParamSmooth(musicLayerGains.ambient_music?.gain, 0, now, 0.15);
    setAudioParamSmooth(musicLayerGains.combat_music?.gain, 0, now, 0.15);
  }

  function applyGainGraph() {
    if (audioCtx && masterGain) {
      const now = audioCtx.currentTime ?? 0;
      setAudioParamSmooth(masterGain.gain, muted ? 0 : volumes.master, now, 0.02);
      for (const ch of ['sfx', 'music', 'voiceSynth']) {
        const node = channelGains[ch];
        if (node) setAudioParamSmooth(node.gain, volumes[ch], now, 0.02);
      }
      if (reverbSendGain) {
        setAudioParamSmooth(reverbSendGain.gain, bunkerReverbMix, now, 0.05);
      }
      applyMusicCrossfade();
    }
    activeScore?.setMix({ volume: volumes.music, isMuted: muted || dropInMusicActive });
    activeScore?.setEnabled(adaptiveScoreEnabled);
  }

  function ensureAudioContext() {
    if (audioCtx) return audioCtx;
    const Ctx =
      typeof window !== 'undefined'
        ? window.AudioContext || window.webkitAudioContext
        : null;
    if (!Ctx) return null;

    try {
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.connect(audioCtx.destination);

      channelGains = {
        sfx: audioCtx.createGain(),
        music: audioCtx.createGain(),
        voiceSynth: audioCtx.createGain(),
      };
      for (const node of Object.values(channelGains)) {
        node.connect(masterGain);
      }

      musicLayerGains = {
        menu_music: audioCtx.createGain(),
        ambient_music: audioCtx.createGain(),
        combat_music: audioCtx.createGain(),
      };
      for (const node of Object.values(musicLayerGains)) {
        node.gain.value = 0;
        node.connect(channelGains.music);
      }

      if (typeof audioCtx.createConvolver === 'function') {
        reverbNode = audioCtx.createConvolver();
        reverbNode.buffer = createReverbImpulse(
          audioCtx,
          AUDIO_DEFAULTS.reverbDurationSec,
          AUDIO_DEFAULTS.reverbDecay,
        );
        reverbSendGain = audioCtx.createGain();
        reverbSendGain.gain.value = bunkerReverbMix;
        reverbSendGain.connect(reverbNode);
        reverbNode.connect(masterGain);
      }

      noiseBuffer = createNoiseBuffer(audioCtx);
      applyGainGraph();
      activeScore?.init({
        audioContext: audioCtx,
        enabled: adaptiveScoreEnabled,
        musicVolume: volumes.music,
        muted: muted || dropInMusicActive,
      });
    } catch {
      audioCtx = null;
    }
    return audioCtx;
  }

  function hasLiveMusicHandle() {
    return Object.values(activeMusicHandles).some((h) => h && !h.stopped);
  }

  function resumeIfSuspended() {
    if (audioCtx && audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      try {
        const res = audioCtx.resume();
        if (res && typeof res.then === 'function') {
          res.then(() => {
            applyGainGraph();
            if (musicContext !== 'silent' && !hasLiveMusicHandle()) {
              syncMusicLayers();
            }
          }).catch(() => {});
        }
      } catch {
        // Ignore resume errors in restricted contexts.
      }
    }
  }

  function hasSynthFallback(key) {
    const resolved = resolveKey(key);
    return Boolean(AUDIO_REGISTRY[resolved]?.synth);
  }

  function resolveFallbackChain(rawKey) {
    const canonicalKey = resolveKey(rawKey);
    const entry = AUDIO_REGISTRY[canonicalKey];
    if (!entry) return { mode: 'unknown', source: null, key: canonicalKey };

    const specificRaw = activeLoader?.getSoundEntry?.(rawKey);
    if (specificRaw?.file) return { mode: 'specific', source: specificRaw, key: canonicalKey };

    if (canonicalKey !== rawKey) {
      const specificCanonical = activeLoader?.getSoundEntry?.(canonicalKey);
      if (specificCanonical?.file) return { mode: 'specific', source: specificCanonical, key: canonicalKey };
    }

    const categoryGeneric = activeLoader?.getSoundEntry?.(`category_${entry.category}`);
    if (categoryGeneric?.file) return { mode: 'category', source: categoryGeneric, key: canonicalKey };

    return { mode: 'synth', source: entry.synth, key: canonicalKey };
  }

  async function fetchRawSound(fileUrl) {
    if (!fileUrl || typeof fetch !== 'function') return null;
    if (rawBufferCache.has(fileUrl)) return rawBufferCache.get(fileUrl);
    if (fetchInFlight.has(fileUrl)) return fetchInFlight.get(fileUrl);

    const p = (async () => {
      try {
        const res = await fetch(fileUrl, { cache: 'no-store' });
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        rawBufferCache.set(fileUrl, arr);
        return arr;
      } catch {
        return null;
      } finally {
        fetchInFlight.delete(fileUrl);
      }
    })();
    fetchInFlight.set(fileUrl, p);
    return p;
  }

  async function decodeSoundFile(fileUrl) {
    if (!fileUrl || !audioCtx || typeof audioCtx.decodeAudioData !== 'function') return null;
    if (decodedBuffers.has(fileUrl)) return decodedBuffers.get(fileUrl);
    if (decodeInFlight.has(fileUrl)) return decodeInFlight.get(fileUrl);

    const p = (async () => {
      try {
        const raw = await fetchRawSound(fileUrl);
        if (!raw) return null;
        // Clone buffer so decodeAudioData detaching does not corrupt rawBufferCache.
        const decoded = await audioCtx.decodeAudioData(raw.slice(0));
        if (!decoded) return null;
        let trimOffsetSec = 0;
        if (typeof decoded.getChannelData === 'function' && decoded.numberOfChannels > 0) {
          const trim = trimLeadingSilence(decoded.getChannelData(0), decoded.sampleRate);
          trimOffsetSec = trim.offsetSec;
        }
        const info = { buffer: decoded, trimOffsetSec };
        decodedBuffers.set(fileUrl, info);
        return info;
      } catch {
        return null;
      } finally {
        decodeInFlight.delete(fileUrl);
      }
    })();
    decodeInFlight.set(fileUrl, p);
    return p;
  }

  async function preloadSounds() {
    const manifest = activeLoader?.getSoundsManifest?.() ?? {};
    const urls = [...new Set(
      Object.values(manifest)
        .map((e) => e?.file)
        .filter((f) => typeof f === 'string' && f.length > 0),
    )];
    if (urls.length === 0) return { fetched: 0, decoded: decodedBuffers.size };

    await Promise.all(urls.map((url) => fetchRawSound(url)));
    if (audioCtx) {
      await Promise.all(urls.map((url) => decodeSoundFile(url)));
    }
    if (gestureUnlocked && musicContext !== 'silent') {
      syncMusicLayers();
    }
    return { fetched: rawBufferCache.size, decoded: decodedBuffers.size };
  }

  function removeVoiceHandle(key, handle) {
    const bucket = activeVoicesByKey.get(key);
    if (!bucket) return;
    const idx = bucket.indexOf(handle);
    if (idx !== -1) bucket.splice(idx, 1);
  }

  function enforceVoiceCap(key, cap) {
    if (!cap) return;
    let bucket = activeVoicesByKey.get(key);
    if (!bucket) {
      bucket = [];
      activeVoicesByKey.set(key, bucket);
    }
    while (bucket.length >= cap) {
      const oldest = bucket.shift();
      try {
        oldest?.stop?.();
      } catch {
        // Ignore already-stopped nodes.
      }
    }
  }

  function registerActiveVoice(key, handle) {
    let bucket = activeVoicesByKey.get(key);
    if (!bucket) {
      bucket = [];
      activeVoicesByKey.set(key, bucket);
    }
    bucket.push(handle);
    const cap = AUDIO_REGISTRY[key]?.voiceCap;
    if (cap && bucket.length > cap) {
      const oldest = bucket.shift();
      try {
        oldest?.stop?.();
      } catch {
        // Ignore already-stopped nodes.
      }
    }
    return bucket;
  }

  function playDecodedBuffer(key, entry, manifestEntry, decodedInfo, opts = {}) {
    if (!audioCtx || !decodedInfo?.buffer) return null;
    resumeIfSuspended();

    const buffer = decodedInfo.buffer;
    const isLoop = Boolean(opts.loop ?? manifestEntry?.loop ?? entry?.loop);
    const now = audioCtx.currentTime ?? 0;

    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.loop = isLoop;

    const gainNode = audioCtx.createGain();
    const targetVol = (opts.volume ?? 1.0) * (manifestEntry?.volume ?? 1.0);
    gainNode.gain.value = targetVol;

    const dest = opts.destNode || channelGains[entry?.channel] || channelGains.sfx || masterGain;
    source.connect(gainNode);
    gainNode.connect(dest);
    if (!opts.destNode && entry?.channel === 'sfx' && reverbSendGain && bunkerReverbMix > 0) {
      gainNode.connect(reverbSendGain);
    }

    const baseStart = typeof manifestEntry?.start === 'number' && manifestEntry.start > 0 ? manifestEntry.start : 0;
    const maxOffset = Math.max(0, (buffer.duration ?? 0) - 0.02);
    const startOffset = !isLoop && baseStart === 0 && !opts.noTrim
      ? Math.min(maxOffset, decodedInfo.trimOffsetSec || 0)
      : Math.min(maxOffset, baseStart);

    const requestedDur = opts.duration ?? manifestEntry?.duration;
    if (!isLoop && typeof requestedDur === 'number' && requestedDur > 0) {
      source.start(now, startOffset, requestedDur);
    } else {
      source.start(now, startOffset);
    }

    const voiceId = `${key}_${playCount}`;
    const handle = {
      id: voiceId,
      key,
      playback: 'buffer',
      stopped: false,
      stop() {
        if (this.stopped) return;
        this.stopped = true;
        try {
          source.stop();
          source.disconnect?.();
          gainNode.disconnect?.();
        } catch {
          // Ignore stop race.
        }
        removeVoiceHandle(key, handle);
      },
    };

    if (!opts.skipVoiceRegistry) registerActiveVoice(key, handle);
    source.onended = () => {
      handle.stopped = true;
      removeVoiceHandle(key, handle);
    };
    return handle;
  }

  function triggerProceduralSynth(key, entry, opts = {}) {
    const ctx = ensureAudioContext();
    const spec = entry.synth;
    const voiceId = `${key}_${playCount}`;

    if (!ctx) {
      const virtualHandle = {
        id: voiceId,
        key,
        playback: 'virtual',
        stopped: false,
        stop() {
          if (this.stopped) return;
          this.stopped = true;
          removeVoiceHandle(key, virtualHandle);
        },
      };
      registerActiveVoice(key, virtualHandle);
      return virtualHandle;
    }

    resumeIfSuspended();
    const now = ctx.currentTime ?? 0;
    const duration = Math.max(0.02, opts.duration ?? spec.duration);
    const gainNode = ctx.createGain();
    const targetVol = (opts.volume ?? 1.0) * spec.gain;
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.linearRampToValueAtTime(targetVol, now + 0.008);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const dest = channelGains[entry.channel] || channelGains.sfx || masterGain;
    gainNode.connect(dest);
    if (reverbSendGain && bunkerReverbMix > 0) {
      gainNode.connect(reverbSendGain);
    }

    const osc = ctx.createOscillator();
    osc.type = spec.wave;
    osc.frequency.setValueAtTime(spec.freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, spec.freqEnd), now + duration);
    if (spec.detune) osc.detune.value = spec.detune;

    let finalNode = osc;
    if (spec.filterFreq && typeof ctx.createBiquadFilter === 'function') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = spec.filterFreq;
      osc.connect(filter);
      finalNode = filter;
    }
    finalNode.connect(gainNode);
    osc.start(now);
    osc.stop(now + duration + 0.02);

    let noiseSrc = null;
    if (spec.noise && noiseBuffer) {
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuffer;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(targetVol * 0.4, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      noiseSrc.connect(nGain);
      nGain.connect(dest);
      noiseSrc.start(now);
      noiseSrc.stop(now + duration + 0.02);
    }

    const handle = {
      id: voiceId,
      key,
      playback: 'synth',
      stopped: false,
      stop() {
        if (this.stopped) return;
        this.stopped = true;
        try {
          gainNode.gain.cancelScheduledValues(ctx.currentTime ?? 0);
          setAudioParamSmooth(gainNode.gain, 0.0001, ctx.currentTime ?? 0, 0.015);
          osc.stop((ctx.currentTime ?? 0) + 0.04);
          noiseSrc?.stop((ctx.currentTime ?? 0) + 0.04);
        } catch {
          // Ignore stop race.
        }
        removeVoiceHandle(key, handle);
      },
    };

    registerActiveVoice(key, handle);
    osc.onended = () => {
      handle.stopped = true;
      removeVoiceHandle(key, handle);
    };
    return handle;
  }

  function stopMusicLoop(trackKey) {
    const h = activeMusicHandles[trackKey];
    if (h) {
      activeMusicHandles[trackKey] = null;
      h.stop?.();
    }
  }

  function stopAllMusicLoops() {
    for (const k of Object.keys(activeMusicHandles)) {
      stopMusicLoop(k);
    }
    dropInMusicActive = false;
  }

  function startMusicLoopIfNeeded(trackKey) {
    const manifestEntry = activeLoader?.getSoundEntry?.(trackKey);
    const entry = AUDIO_REGISTRY[trackKey];
    if (!manifestEntry?.file || !entry) return false;
    const existing = activeMusicHandles[trackKey];
    if (existing && !existing.stopped) {
      if (existing.isPlaceholder) {
        existing.token = musicSyncToken;
      }
      return true;
    }

    const ctx = ensureAudioContext();
    if (!ctx) return false;
    const destNode = musicLayerGains[trackKey] || channelGains.music || masterGain;
    const cached = decodedBuffers.get(manifestEntry.file);
    if (cached) {
      activeMusicHandles[trackKey] = playDecodedBuffer(trackKey, entry, manifestEntry, cached, {
        loop: true,
        noTrim: true,
        destNode,
        skipVoiceRegistry: true,
      });
      return true;
    }

    const placeholder = {
      isPlaceholder: true,
      token: musicSyncToken,
      stopped: false,
      stop() { this.stopped = true; },
    };
    activeMusicHandles[trackKey] = placeholder;
    void decodeSoundFile(manifestEntry.file).then((decoded) => {
      if (placeholder.token !== musicSyncToken || placeholder.stopped || !decoded) {
        if (activeMusicHandles[trackKey] === placeholder) activeMusicHandles[trackKey] = null;
        return;
      }
      activeMusicHandles[trackKey] = playDecodedBuffer(trackKey, entry, manifestEntry, decoded, {
        loop: true,
        noTrim: true,
        destNode,
        skipVoiceRegistry: true,
      });
      applyMusicCrossfade();
    });
    return true;
  }

  function stopFlowMusicVoices() {
    for (const [k, bucket] of [...activeVoicesByKey.entries()]) {
      const reg = AUDIO_REGISTRY[k];
      if (reg?.channel === 'music' || k === 'victory' || k === 'defeat_death' || k === 'level_start') {
        for (const handle of [...bucket]) {
          handle?.stop?.();
        }
        activeVoicesByKey.delete(k);
      }
    }
  }

  function syncMusicLayers() {
    musicSyncToken += 1;
    const hasMenu = Boolean(activeLoader?.getSoundEntry?.('menu_music')?.file);
    const hasAmbient = Boolean(activeLoader?.getSoundEntry?.('ambient_music')?.file);
    const hasCombat = Boolean(activeLoader?.getSoundEntry?.('combat_music')?.file);

    if (musicContext === 'menu') {
      stopFlowMusicVoices();
      stopMusicLoop('ambient_music');
      stopMusicLoop('combat_music');
      if (hasMenu) {
        dropInMusicActive = startMusicLoopIfNeeded('menu_music');
      } else {
        stopMusicLoop('menu_music');
        dropInMusicActive = false;
      }
    } else if (musicContext === 'combat') {
      stopFlowMusicVoices();
      stopMusicLoop('menu_music');
      const ambStarted = hasAmbient ? startMusicLoopIfNeeded('ambient_music') : (stopMusicLoop('ambient_music'), false);
      const cmbStarted = hasCombat ? startMusicLoopIfNeeded('combat_music') : (stopMusicLoop('combat_music'), false);
      dropInMusicActive = ambStarted || cmbStarted;
    } else {
      stopFlowMusicVoices();
      stopAllMusicLoops();
      dropInMusicActive = false;
    }
    applyGainGraph();
    return dropInMusicActive;
  }

  function setMusicContext(nextContext = 'menu') {
    const normalized = nextContext === 'combat' || nextContext === 'silent' ? nextContext : 'menu';
    musicContext = normalized;
    stopFlowMusicVoices();
    syncMusicLayers();
    return musicContext;
  }

  function play(rawKey, opts = {}) {
    const chain = resolveFallbackChain(rawKey);
    const resolvedKey = chain.key;
    const entry = AUDIO_REGISTRY[resolvedKey];
    if (!entry) return { played: false, reason: 'UNKNOWN_KEY', key: rawKey };

    if (entry.voiceCap) {
      enforceVoiceCap(resolvedKey, entry.voiceCap);
    }

    playCount += 1;
    lastPlayedKey = resolvedKey;

    if ((chain.mode === 'specific' || chain.mode === 'category') && chain.source?.file) {
      const ctx = ensureAudioContext();
      if (!ctx) {
        const handle = triggerProceduralSynth(resolvedKey, entry, opts);
        return {
          played: true,
          key: resolvedKey,
          mode: chain.mode,
          playback: 'virtual',
          file: chain.source.file,
          channel: entry.channel,
          voiceId: handle.id,
          activeVoices: activeVoicesByKey.get(resolvedKey)?.length ?? 0,
        };
      }

      resumeIfSuspended();
      const cached = decodedBuffers.get(chain.source.file);
      if (cached) {
        const handle = playDecodedBuffer(resolvedKey, entry, chain.source, cached, opts);
        return {
          played: true,
          key: resolvedKey,
          mode: chain.mode,
          playback: 'buffer',
          file: chain.source.file,
          channel: entry.channel,
          voiceId: handle?.id ?? `${resolvedKey}_${playCount}`,
          activeVoices: activeVoicesByKey.get(resolvedKey)?.length ?? 0,
        };
      }

      const pendingHandle = {
        id: `${resolvedKey}_${playCount}`,
        key: resolvedKey,
        playback: 'buffer_loading',
        stopped: false,
        inner: null,
        stop() {
          if (this.stopped) return;
          this.stopped = true;
          this.inner?.stop?.();
          removeVoiceHandle(resolvedKey, pendingHandle);
        },
      };
      registerActiveVoice(resolvedKey, pendingHandle);
      void decodeSoundFile(chain.source.file).then((decoded) => {
        if (pendingHandle.stopped) return;
        removeVoiceHandle(resolvedKey, pendingHandle);
        if (decoded) {
          pendingHandle.inner = playDecodedBuffer(resolvedKey, entry, chain.source, decoded, opts);
        } else {
          pendingHandle.inner = triggerProceduralSynth(resolvedKey, entry, opts);
        }
      });

      return {
        played: true,
        key: resolvedKey,
        mode: chain.mode,
        playback: 'buffer_loading',
        file: chain.source.file,
        channel: entry.channel,
        voiceId: pendingHandle.id,
        activeVoices: activeVoicesByKey.get(resolvedKey)?.length ?? 0,
      };
    }

    const handle = triggerProceduralSynth(resolvedKey, entry, opts);
    return {
      played: true,
      key: resolvedKey,
      mode: chain.mode,
      playback: handle.playback ?? 'synth',
      channel: entry.channel,
      voiceId: handle.id,
      activeVoices: activeVoicesByKey.get(resolvedKey)?.length ?? 0,
    };
  }

  function setThreatLevel(value, isOverdrive = overdrive) {
    threatLevel = Math.max(0, Math.min(1, Number(value) || 0));
    overdrive = Boolean(isOverdrive);
    musicMix = {
      ambientGain: Math.round((1 - threatLevel) * 1000) / 1000,
      combatGain: Math.round(threatLevel * 1000) / 1000,
    };
    activeScore?.setThreat(threatLevel, overdrive);
    applyMusicCrossfade();
    return { threatLevel, ...musicMix };
  }

  function setVolume(channel, value) {
    if (!(channel in volumes)) return false;
    volumes[channel] = Math.max(0, Math.min(1, Number(value) || 0));
    applyGainGraph();
    persistAudioSettings();
    return true;
  }

  function toggleMute() {
    muted = !muted;
    applyGainGraph();
    persistAudioSettings();
    return muted;
  }

  function setBunkerReverb(mix) {
    bunkerReverbMix = Math.max(0, Math.min(1, Number(mix) || 0));
    applyGainGraph();
    return bunkerReverbMix;
  }

  function setAdaptiveScoreEnabled(flag) {
    adaptiveScoreEnabled = Boolean(flag);
    applyGainGraph();
    persistAudioSettings();
    return adaptiveScoreEnabled;
  }

  async function reloadSounds() {
    stopAllMusicLoops();
    rawBufferCache.clear();
    decodedBuffers.clear();
    fetchInFlight.clear();
    decodeInFlight.clear();
    const manifest = await activeLoader?.reloadSounds?.();
    await preloadSounds();
    syncMusicLayers();
    const keys = Object.keys(manifest || {});
    const unknownKeys = keys.filter(
      (k) => !AUDIO_REGISTRY[k] && !AUDIO_KEY_ALIASES[k] && !k.startsWith('category_'),
    );
    return {
      reloaded: true,
      count: keys.length,
      keys,
      decodedCount: decodedBuffers.size,
      unknownKeys,
    };
  }

  function stopAll() {
    stopAllMusicLoops();
    for (const bucket of activeVoicesByKey.values()) {
      for (const handle of [...bucket]) {
        handle?.stop?.();
      }
    }
    activeVoicesByKey.clear();
  }

  function stopVoice(voiceId) {
    if (!voiceId) return false;
    for (const [k, bucket] of activeVoicesByKey.entries()) {
      const idx = bucket.findIndex((h) => h && h.id === voiceId);
      if (idx !== -1) {
        const handle = bucket[idx];
        handle?.stop?.();
        if (bucket.length === 0) activeVoicesByKey.delete(k);
        return true;
      }
    }
    return false;
  }

  function stopKey(rawKey) {
    if (!rawKey) return 0;
    const key = resolveKey(rawKey);
    const bucket = activeVoicesByKey.get(key);
    if (!bucket || bucket.length === 0) return 0;
    const handles = [...bucket];
    let stopped = 0;
    for (const h of handles) {
      h?.stop?.();
      stopped += 1;
    }
    activeVoicesByKey.delete(key);
    return stopped;
  }

  let onFullscreenRecover = null;

  function bindGestureUnlock() {
    if (typeof window === 'undefined') return;
    if (!onFullscreenRecover) {
      onFullscreenRecover = () => {
        if (!gestureUnlocked && !audioCtx) return;
        const ctx = ensureAudioContext();
        if (ctx && ctx.state === 'suspended') {
          resumeIfSuspended();
        }
        if (musicContext !== 'silent' && !dropInMusicActive) {
          syncMusicLayers();
        }
      };
      window.addEventListener('resize', onFullscreenRecover, { passive: true });
      if (typeof document !== 'undefined') {
        document.addEventListener('fullscreenchange', onFullscreenRecover);
        document.addEventListener('visibilitychange', onFullscreenRecover);
      }
    }
    if (onGestureBound) return;
    onGestureBound = () => {
      if (gestureUnlocked) return;
      gestureUnlocked = true;
      ensureAudioContext();
      resumeIfSuspended();
      const manifest = activeLoader?.getSoundsManifest?.() ?? {};
      for (const entry of Object.values(manifest)) {
        if (entry?.file && rawBufferCache.has(entry.file) && !decodedBuffers.has(entry.file)) {
          void decodeSoundFile(entry.file);
        }
      }
      syncMusicLayers();
      window.removeEventListener('pointerdown', onGestureBound);
      window.removeEventListener('keydown', onGestureBound);
      onGestureBound = null;
    };
    window.addEventListener('pointerdown', onGestureBound, { passive: true });
    window.addEventListener('keydown', onGestureBound, { passive: true });
  }

  function init(ctx = {}) {
    if (ctx.assetLoader) activeLoader = ctx.assetLoader;
    if (ctx.eventBus) activeBus = ctx.eventBus;
    if (ctx.state) activeState = ctx.state;
    if (ctx.adaptiveSynthScore) activeScore = ctx.adaptiveSynthScore;

    loadAudioSettings();

    if (activeBus) {
      unsubscribers.push(
        activeBus.on(CORE_EVENTS.AUDIO_PLAY, (payload) => {
          if (payload?.key) play(payload.key, payload);
        }),
      );
      unsubscribers.push(
        activeBus.on(CORE_EVENTS.AUDIO_MUSIC_THREAT, (payload) => {
          if (typeof payload === 'number') {
            setThreatLevel(payload);
          } else if (payload && typeof payload.threat === 'number') {
            setThreatLevel(payload.threat, payload.overdrive);
          }
        }),
      );
    }

    bindGestureUnlock();
    return api;
  }

  function update(dt = 0) {
    if (threatLevel > 0 && dt > 0) {
      const decay = dt / PERF_CONFIG.threatDecaySec;
      setThreatLevel(Math.max(0, threatLevel - decay), overdrive);
    }
    activeScore?.update(dt, { threat: threatLevel, overdrive });
  }

  function exportState() {
    const manifest = activeLoader?.getSoundsManifest?.() ?? {};
    return {
      keyCount: AUDIO_KEYS.length,
      dropInLoadedCount: Object.keys(manifest).length,
      decodedBufferCount: decodedBuffers.size,
      musicContext,
      dropInMusicActive,
      volumes: { ...volumes },
      muted,
      adaptiveScoreEnabled,
      bunkerReverbMix,
      threatLevel,
      overdrive,
      musicMix: { ...musicMix },
      playCount,
      lastPlayedKey,
      mgActiveVoices: activeVoicesByKey.get('mg')?.length ?? 0,
      scoreState: activeScore?.exportState?.() ?? null,
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (saved.volumes && typeof saved.volumes === 'object') {
      for (const ch of ['master', 'sfx', 'music', 'voiceSynth']) {
        if (typeof saved.volumes[ch] === 'number') volumes[ch] = saved.volumes[ch];
      }
    }
    if (typeof saved.muted === 'boolean') muted = saved.muted;
    if (typeof saved.adaptiveScoreEnabled === 'boolean') adaptiveScoreEnabled = saved.adaptiveScoreEnabled;
    if (typeof saved.bunkerReverbMix === 'number') bunkerReverbMix = saved.bunkerReverbMix;
    if (typeof saved.threatLevel === 'number') setThreatLevel(saved.threatLevel, saved.overdrive);
    if (typeof saved.musicContext === 'string') musicContext = saved.musicContext;
    if (saved.scoreState) activeScore?.importState?.(saved.scoreState);
    applyGainGraph();
  }

  function dispose() {
    if (typeof window !== 'undefined' && onGestureBound) {
      window.removeEventListener('pointerdown', onGestureBound);
      window.removeEventListener('keydown', onGestureBound);
      onGestureBound = null;
    }
    if (onFullscreenRecover) {
      if (typeof window !== 'undefined') window.removeEventListener('resize', onFullscreenRecover);
      if (typeof document !== 'undefined') {
        document.removeEventListener('fullscreenchange', onFullscreenRecover);
        document.removeEventListener('visibilitychange', onFullscreenRecover);
      }
      onFullscreenRecover = null;
    }
    gestureUnlocked = false;
    stopAll();
    while (unsubscribers.length > 0) {
      const unsub = unsubscribers.pop();
      unsub?.();
    }
    rawBufferCache.clear();
    decodedBuffers.clear();
    fetchInFlight.clear();
    decodeInFlight.clear();
    activeScore?.dispose?.();
    try {
      audioCtx?.close?.();
    } catch {
      // Ignore close errors.
    }
    audioCtx = null;
    masterGain = null;
    channelGains = {};
    musicLayerGains = {};
    reverbNode = null;
    reverbSendGain = null;
    noiseBuffer = null;
    dropInMusicActive = false;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    play,
    stopAll,
    stopVoice,
    stopKey,
    reloadSounds,
    preloadSounds,
    setMusicContext,
    setThreatLevel,
    setVolume,
    toggleMute,
    setBunkerReverb,
    setAdaptiveScoreEnabled,
    hasSynthFallback,
    resolveFallbackChain,
    getActiveVoiceCount: (key) => activeVoicesByKey.get(resolveKey(key))?.length ?? 0,
    getKeyCount: () => AUDIO_KEYS.length,
    getAllKeys: () => AUDIO_KEYS,
    isMuted: () => muted,
  };

  return api;
}

export const audioEngine = createAudioEngine();

export const init = (ctx) => audioEngine.init(ctx);
export const update = (dt, ctx) => audioEngine.update(dt, ctx);
export const exportState = () => audioEngine.exportState();
export const importState = (s) => audioEngine.importState(s);
export const dispose = () => audioEngine.dispose();

export default audioEngine;
