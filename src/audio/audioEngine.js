/**
 * TACTICAL WARFARE (v1.4-final) — Web Audio Engine (114 Keys + Audio v2.1)
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §5, §12 & 01_SPEC_BALANCE_DATA.md §11.7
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

  const decodedBuffers = new Map();
  const activeVoicesByKey = new Map();
  const unsubscribers = [];
  let playCount = 0;
  let lastPlayedKey = null;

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

  function applyGainGraph() {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    masterGain.gain.setTargetAtTime(muted ? 0 : volumes.master, now, 0.02);
    for (const ch of ['sfx', 'music', 'voiceSynth']) {
      const node = channelGains[ch];
      if (node) node.gain.setTargetAtTime(volumes[ch], now, 0.02);
    }
    if (reverbSendGain) {
      reverbSendGain.gain.setTargetAtTime(bunkerReverbMix, now, 0.05);
    }
    activeScore?.setMix({ volume: volumes.music, isMuted: muted });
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

      noiseBuffer = createNoiseBuffer(audioCtx);
      applyGainGraph();
      activeScore?.init({
        audioContext: audioCtx,
        enabled: adaptiveScoreEnabled,
        musicVolume: volumes.music,
        muted,
      });
    } catch {
      audioCtx = null;
    }
    return audioCtx;
  }

  function hasSynthFallback(key) {
    return Boolean(AUDIO_REGISTRY[key]?.synth);
  }

  function resolveFallbackChain(key) {
    const entry = AUDIO_REGISTRY[key];
    if (!entry) return { mode: 'unknown', source: null };

    const specific = activeLoader?.getSoundEntry(key);
    if (specific?.file) return { mode: 'specific', source: specific };

    const categoryGeneric = activeLoader?.getSoundEntry(`category_${entry.category}`);
    if (categoryGeneric?.file) return { mode: 'category', source: categoryGeneric };

    return { mode: 'synth', source: entry.synth };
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

  function triggerProceduralSynth(key, entry, opts = {}) {
    const ctx = ensureAudioContext();
    const spec = entry.synth;
    const voiceId = `${key}_${playCount}`;

    if (!ctx) {
      const virtualHandle = {
        id: voiceId,
        key,
        stopped: false,
        stop() {
          this.stopped = true;
        },
      };
      registerActiveVoice(key, virtualHandle);
      return virtualHandle;
    }

    const now = ctx.currentTime;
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
    if (spec.filterFreq) {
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
      stopped: false,
      stop() {
        if (this.stopped) return;
        this.stopped = true;
        try {
          gainNode.gain.cancelScheduledValues(ctx.currentTime);
          gainNode.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.015);
          osc.stop(ctx.currentTime + 0.04);
          noiseSrc?.stop(ctx.currentTime + 0.04);
        } catch {
          // Ignore stop race.
        }
      },
    };

    registerActiveVoice(key, handle);
    osc.onended = () => {
      const bucket = activeVoicesByKey.get(key);
      if (!bucket) return;
      const idx = bucket.indexOf(handle);
      if (idx !== -1) bucket.splice(idx, 1);
    };
    return handle;
  }

  function play(key, opts = {}) {
    const entry = AUDIO_REGISTRY[key];
    if (!entry) return { played: false, reason: 'UNKNOWN_KEY', key };

    if (entry.voiceCap) {
      enforceVoiceCap(key, entry.voiceCap);
    }

    const chain = resolveFallbackChain(key);
    playCount += 1;
    lastPlayedKey = key;

    // In P0 drop-in playback falls back cleanly to synth until buffers are decoded.
    const handle = triggerProceduralSynth(key, entry, opts);
    return {
      played: true,
      key,
      mode: chain.mode,
      channel: entry.channel,
      voiceId: handle.id,
      activeVoices: activeVoicesByKey.get(key)?.length ?? 0,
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
    decodedBuffers.clear();
    const manifest = await activeLoader?.reloadSounds?.();
    return { reloaded: true, count: Object.keys(manifest || {}).length };
  }

  function stopAll() {
    for (const bucket of activeVoicesByKey.values()) {
      for (const handle of bucket) {
        handle?.stop?.();
      }
    }
    activeVoicesByKey.clear();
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
    return {
      keyCount: AUDIO_KEYS.length,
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
    if (saved.scoreState) activeScore?.importState?.(saved.scoreState);
    applyGainGraph();
  }

  function dispose() {
    stopAll();
    while (unsubscribers.length > 0) {
      const unsub = unsubscribers.pop();
      unsub?.();
    }
    decodedBuffers.clear();
    activeScore?.dispose?.();
    try {
      audioCtx?.close?.();
    } catch {
      // Ignore close errors.
    }
    audioCtx = null;
    masterGain = null;
    channelGains = {};
    reverbNode = null;
    reverbSendGain = null;
    noiseBuffer = null;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    play,
    stopAll,
    reloadSounds,
    setThreatLevel,
    setVolume,
    toggleMute,
    setBunkerReverb,
    setAdaptiveScoreEnabled,
    hasSynthFallback,
    resolveFallbackChain,
    getActiveVoiceCount: (key) => activeVoicesByKey.get(key)?.length ?? 0,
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
