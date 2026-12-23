/**
 * TACTICAL WARFARE (v1.4-final) — 3-Stage Procedural Adaptive Synth Score (0 KB)
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §5 & §12
 */

import {
  ADAPTIVE_SCORE_THRESHOLDS,
  ADAPTIVE_SYNTH_SCORE_STAGES,
  AUDIO_DEFAULTS,
} from '../config/balanceConfig.js';

export const SCORE_STAGE_IDS = Object.freeze(Object.keys(ADAPTIVE_SYNTH_SCORE_STAGES));

export function createAdaptiveSynthScore() {
  let audioCtx = null;
  let outputGain = null;
  let droneOsc = null;
  let droneFilter = null;
  let chordOscs = [];
  let enabled = AUDIO_DEFAULTS.adaptiveScore;
  let musicVolume = AUDIO_DEFAULTS.music;
  let muted = AUDIO_DEFAULTS.muted;
  let threat = 0;
  let overdrive = false;
  let stageId = 'STAGE_1_RECON';
  let pulsePhase = 0;
  let active = false;

  function computeStageFromThreat(nextThreat, isOverdrive) {
    if (isOverdrive || nextThreat >= ADAPTIVE_SCORE_THRESHOLDS.overdriveThreat) {
      return 'STAGE_3_OVERDRIVE';
    }
    if (nextThreat >= ADAPTIVE_SCORE_THRESHOLDS.contactThreat) {
      return 'STAGE_2_CONTACT';
    }
    return 'STAGE_1_RECON';
  }

  function applyAudioParams() {
    if (!audioCtx || !outputGain) return;
    const spec = ADAPTIVE_SYNTH_SCORE_STAGES[stageId];
    const now = audioCtx.currentTime;
    const targetGain = enabled && !muted ? spec.gain * musicVolume : 0;
    outputGain.gain.setTargetAtTime(targetGain, now, 0.2);

    if (droneOsc) droneOsc.frequency.setTargetAtTime(spec.droneFreqHz, now, 0.25);
    if (droneFilter) droneFilter.frequency.setTargetAtTime(spec.filterHz, now, 0.25);

    for (let i = 0; i < chordOscs.length; i += 1) {
      const node = chordOscs[i];
      const freq = spec.chordHz[i];
      if (freq) {
        node.osc.frequency.setTargetAtTime(freq, now, 0.2);
        node.gain.gain.setTargetAtTime(0.35, now, 0.2);
      } else {
        node.gain.gain.setTargetAtTime(0, now, 0.2);
      }
    }
  }

  function ensureNodes() {
    if (!audioCtx || droneOsc) return;
    try {
      outputGain = audioCtx.createGain();
      outputGain.gain.value = 0;
      outputGain.connect(audioCtx.destination);

      droneFilter = audioCtx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = ADAPTIVE_SYNTH_SCORE_STAGES[stageId].filterHz;
      droneFilter.connect(outputGain);

      droneOsc = audioCtx.createOscillator();
      droneOsc.type = 'sawtooth';
      droneOsc.frequency.value = ADAPTIVE_SYNTH_SCORE_STAGES[stageId].droneFreqHz;
      droneOsc.connect(droneFilter);
      droneOsc.start();

      chordOscs = [0, 1, 2].map(() => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        gain.gain.value = 0;
        osc.connect(gain);
        gain.connect(droneFilter);
        osc.start();
        return { osc, gain };
      });
      active = true;
      applyAudioParams();
    } catch {
      active = false;
    }
  }

  function setStage(nextStageId) {
    if (!ADAPTIVE_SYNTH_SCORE_STAGES[nextStageId]) return stageId;
    stageId = nextStageId;
    applyAudioParams();
    return stageId;
  }

  function setThreat(value, isOverdrive = overdrive) {
    threat = Math.max(0, Math.min(1, Number(value) || 0));
    overdrive = Boolean(isOverdrive);
    stageId = computeStageFromThreat(threat, overdrive);
    applyAudioParams();
    return stageId;
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
    applyAudioParams();
  }

  function setMix({ volume = musicVolume, isMuted = muted } = {}) {
    musicVolume = Math.max(0, Math.min(1, volume));
    muted = Boolean(isMuted);
    applyAudioParams();
  }

  function init(ctx = {}) {
    if (ctx.audioContext) {
      audioCtx = ctx.audioContext;
      ensureNodes();
    }
    if (typeof ctx.enabled === 'boolean') enabled = ctx.enabled;
    if (typeof ctx.musicVolume === 'number') musicVolume = ctx.musicVolume;
    if (typeof ctx.muted === 'boolean') muted = ctx.muted;
    return api;
  }

  function update(dt = 0, ctx = {}) {
    if (typeof ctx.threat === 'number') setThreat(ctx.threat, ctx.overdrive ?? overdrive);
    const spec = ADAPTIVE_SYNTH_SCORE_STAGES[stageId];
    if (spec.pulseHz > 0 && enabled && !muted) {
      pulsePhase = (pulsePhase + dt * spec.pulseHz) % 1;
      if (droneFilter && audioCtx) {
        const mod = spec.filterHz * (1 + Math.sin(pulsePhase * Math.PI * 2) * 0.25);
        droneFilter.frequency.setTargetAtTime(mod, audioCtx.currentTime, 0.05);
      }
    }
  }

  function exportState() {
    return {
      enabled,
      musicVolume,
      muted,
      threat,
      overdrive,
      stageId,
      active,
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.enabled === 'boolean') enabled = saved.enabled;
    if (typeof saved.musicVolume === 'number') musicVolume = saved.musicVolume;
    if (typeof saved.muted === 'boolean') muted = saved.muted;
    if (typeof saved.threat === 'number') threat = saved.threat;
    if (typeof saved.overdrive === 'boolean') overdrive = saved.overdrive;
    if (saved.stageId && ADAPTIVE_SYNTH_SCORE_STAGES[saved.stageId]) stageId = saved.stageId;
    applyAudioParams();
  }

  function dispose() {
    try {
      droneOsc?.stop();
      droneOsc?.disconnect();
      for (const node of chordOscs) {
        node.osc.stop();
        node.osc.disconnect();
        node.gain.disconnect();
      }
      droneFilter?.disconnect();
      outputGain?.disconnect();
    } catch {
      // Safe cleanup in restricted audio contexts.
    }
    droneOsc = null;
    droneFilter = null;
    chordOscs = [];
    outputGain = null;
    audioCtx = null;
    active = false;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    setStage,
    setThreat,
    setEnabled,
    setMix,
    getStage: () => stageId,
    getStages: () => SCORE_STAGE_IDS,
  };

  return api;
}

export const adaptiveSynthScore = createAdaptiveSynthScore();

export const init = (ctx) => adaptiveSynthScore.init(ctx);
export const update = (dt, ctx) => adaptiveSynthScore.update(dt, ctx);
export const exportState = () => adaptiveSynthScore.exportState();
export const importState = (s) => adaptiveSynthScore.importState(s);
export const dispose = () => adaptiveSynthScore.dispose();

export default adaptiveSynthScore;
