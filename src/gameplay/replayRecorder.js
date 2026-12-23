/**
 * TACTICAL WARFARE (v1.4-final) — Replay Recorder, Playback, X-Ray Inspector & 4-Axis Radar Analysis
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §3
 * - 0.25s-Keyframe Ring Buffer (max 10 saved replays, .replay.json export)
 * - Highlight Pins: RED (Erster Kontakt/Verlust), YELLOW (Go-Code), ORANGE (Breach/Tank Kill), BLUE (Supply Drop)
 * - Playback Controls: Play/Pause, Frame-Step (-1f / +1f), Speed (0.25x..4x)
 * - Pause-Mode X-Ray Inspector: HP, armor, ammo, stance, target, fired chip + wireframe flag
 * - 4-Axis Radar Analysis: Wirkung, Robustheit, Effizienz, Zuverlässigkeit (RADAR_WEIGHTS)
 */

import {
  PERF_CONFIG,
  RADAR_WEIGHTS,
  STORAGE_KEYS,
} from '../config/balanceConfig.js';

export const HIGHLIGHT_PINS = Object.freeze({
  RED: Object.freeze({ id: 'RED', color: '#ff5252', label: 'Erster Kontakt / Verlust' }),
  YELLOW: Object.freeze({ id: 'YELLOW', color: '#ffd600', label: 'Go-Code Zündung' }),
  ORANGE: Object.freeze({ id: 'ORANGE', color: '#ff9100', label: 'Breach / Tank-Kill' }),
  BLUE: Object.freeze({ id: 'BLUE', color: '#00d8ff', label: 'Supply Drop' }),
});

export const REPLAY_SPEEDS = Object.freeze([0.25, 0.5, 1, 2, 4]);

function formatTimestampTag(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}`;
}

function clamp100(val) {
  return Math.max(0, Math.min(100, Math.round(val)));
}

/**
 * Computes 4-axis tactical performance metrics (0–100) for Labor & Analyse Radar Chart.
 */
export function computeRadarMetrics(stats = {}) {
  const damageDealt = Number(stats.damageDealt ?? 0);
  const damageTaken = Number(stats.damageTaken ?? 1);
  const kills = Number(stats.kills ?? 0);
  const healingDone = Number(stats.healingDone ?? 0);
  const survivalRatio = Number(stats.survivalRatio ?? 0.75);
  const ammoEfficiency = Number(stats.ammoEfficiency ?? 0.65);
  const energyUsed = Number(stats.energyUsed ?? 50);
  const missionSuccess = stats.victory ? 1 : 0.45;
  const chipSuccessRate = Number(stats.chipSuccessRate ?? 0.72);

  const impact = clamp100(Math.min(100, damageDealt / 22 + kills * 14 + missionSuccess * 18));
  const robustness = clamp100(
    survivalRatio * 62 + Math.min(28, healingDone / 18) + Math.max(0, 10 - damageTaken / 250),
  );
  const efficiency = clamp100(ammoEfficiency * 68 + Math.max(0, 32 - energyUsed * 0.2));
  const reliability = clamp100(chipSuccessRate * 75 + missionSuccess * 25);

  const weightedScore = clamp100(
    impact * RADAR_WEIGHTS.impact
    + robustness * RADAR_WEIGHTS.robustness
    + efficiency * RADAR_WEIGHTS.efficiency
    + reliability * RADAR_WEIGHTS.reliability,
  );

  return {
    impact,
    robustness,
    efficiency,
    reliability,
    weightedScore,
    axes: [
      { key: 'impact', label: 'Wirkung', value: impact, weight: RADAR_WEIGHTS.impact },
      { key: 'robustness', label: 'Robustheit', value: robustness, weight: RADAR_WEIGHTS.robustness },
      { key: 'efficiency', label: 'Effizienz', value: efficiency, weight: RADAR_WEIGHTS.efficiency },
      { key: 'reliability', label: 'Zuverlässigkeit', value: reliability, weight: RADAR_WEIGHTS.reliability },
    ],
  };
}

/**
 * Computes A/B comparison deltas for Labor & Analyse.
 */
export function computeRadarDelta(statsA = {}, statsB = {}) {
  const a = computeRadarMetrics(statsA);
  const b = computeRadarMetrics(statsB);
  return {
    a,
    b,
    rows: [
      { key: 'impact', label: 'Wirkung', a: a.impact, b: b.impact, delta: b.impact - a.impact },
      { key: 'robustness', label: 'Robustheit', a: a.robustness, b: b.robustness, delta: b.robustness - a.robustness },
      { key: 'efficiency', label: 'Effizienz', a: a.efficiency, b: b.efficiency, delta: b.efficiency - a.efficiency },
      { key: 'reliability', label: 'Zuverlässigkeit', a: a.reliability, b: b.reliability, delta: b.reliability - a.reliability },
      { key: 'weightedScore', label: 'Gesamt-Score', a: a.weightedScore, b: b.weightedScore, delta: b.weightedScore - a.weightedScore },
    ],
  };
}

function createSampleDefaultReplay() {
  const sampleSec = PERF_CONFIG.replaySampleSec ?? 0.25;
  const frames = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = +(i * sampleSec).toFixed(2);
    frames.push({
      frameIndex: i,
      timeSec: t,
      units: [
        {
          id: 'p_1',
          name: 'SCOUT',
          chassisId: 'SCOUT',
          team: 'ALLY',
          hp: Math.max(20, 140 - i * 2),
          maxHp: 140,
          armor: 18,
          ammo: Math.max(4, 24 - Math.floor(i / 2)),
          maxAmmo: 24,
          stance: i >= 8 ? 'FLANK' : 'ADVANCE',
          targetId: 'e_1',
          activeChip: i >= 8 ? 'C_NO_LOS -> A_FLANK' : 'C_TARGET_MARKED -> A_FIRE',
          x: -10 + i * 0.7,
          z: 8 - i * 0.25,
        },
        {
          id: 'p_2',
          name: 'HUNTER',
          chassisId: 'HUNTER',
          team: 'ALLY',
          hp: Math.max(45, 210 - i * 3),
          maxHp: 210,
          armor: 34,
          ammo: Math.max(2, 16 - Math.floor(i / 3)),
          maxAmmo: 16,
          stance: 'ENGAGE',
          targetId: 'e_1',
          activeChip: 'C_TARGET_MARKED -> A_FIRE',
          x: -12 + i * 0.45,
          z: 4,
        },
        {
          id: 'e_1',
          name: 'HEAVY_BOT',
          chassisId: 'HEAVY',
          team: 'ENEMY',
          hp: Math.max(0, 320 - i * 13),
          maxHp: 320,
          armor: 60,
          ammo: 18,
          maxAmmo: 30,
          stance: 'HOLD',
          targetId: 'p_2',
          activeChip: 'C_IN_RANGE -> A_FIRE',
          x: 10 - i * 0.15,
          z: -4,
        },
      ],
    });
  }
  return {
    id: 'replay_demo_01',
    title: 'Bunker-Hof Gefechtsmitschnitt',
    arenaId: 'bunker_hof',
    modeId: 'SKIRMISH',
    createdAt: '2026-12-22T20:00:00.000Z',
    durationSec: +(24 * sampleSec).toFixed(2),
    sampleIntervalSec: sampleSec,
    outcome: 'VICTORY',
    stats: {
      damageDealt: 1680,
      damageTaken: 420,
      kills: 4,
      healingDone: 140,
      survivalRatio: 1,
      ammoEfficiency: 0.78,
      energyUsed: 60,
      chipSuccessRate: 0.84,
      victory: true,
    },
    frames,
    events: [
      { timeSec: 0.75, frameIndex: 3, pin: 'RED', type: 'FIRST_CONTACT', label: 'Erster Sichtkontakt Sektor B', unitId: 'p_1' },
      { timeSec: 2.0, frameIndex: 8, pin: 'YELLOW', type: 'GO_CODE', label: 'GO_A Zündung: Flanken-Vorstoß', unitId: 'p_1' },
      { timeSec: 3.5, frameIndex: 14, pin: 'BLUE', type: 'SUPPLY_DROP', label: 'Nachschub-Kapsel abgeworfen', unitId: 'p_2' },
      { timeSec: 5.5, frameIndex: 22, pin: 'ORANGE', type: 'TANK_KILL', label: 'HEAVY_BOT ausgeschaltet', unitId: 'e_1' },
    ],
  };
}

export function createReplayRecorder() {
  const maxSaved = PERF_CONFIG.maxSavedReplays ?? 10;
  const sampleIntervalSec = PERF_CONFIG.replaySampleSec ?? 0.25;
  let replays = [createSampleDefaultReplay()];
  let activeRecording = null;
  let lastSampleTime = -Infinity;
  let activeReplayId = replays[0].id;
  let currentFrameIdx = 0;
  let playing = false;
  let playbackSpeed = 1;
  let playbackAccumSec = 0;
  let xRayEnabled = true;
  let selectedUnitId = 'p_1';
  let initialized = false;

  function getActiveReplay() {
    return replays.find((r) => r.id === activeReplayId) ?? replays[0] ?? null;
  }

  function trimBuffer() {
    while (replays.length > maxSaved) {
      replays.pop();
    }
  }

  function snapshotUnits(units = []) {
    return (Array.isArray(units) ? units : []).map((u) => ({
      id: u.id ?? 'u',
      name: u.name ?? u.chassisId ?? 'BOT',
      chassisId: u.chassisId ?? 'SCOUT',
      team: u.team ?? 'ALLY',
      hp: Math.round(u.hp ?? 100),
      maxHp: Math.round(u.maxHp ?? 100),
      armor: Math.round(u.armor ?? u.frontArmor ?? 20),
      ammo: Math.round(u.ammo ?? u.magAmmo ?? 12),
      maxAmmo: Math.round(u.maxAmmo ?? 24),
      stance: u.stance ?? 'ADVANCE',
      targetId: u.targetId ?? null,
      activeChip: u.activeChip ?? 'C_IN_RANGE -> A_FIRE',
      x: Number((u.x ?? 0).toFixed(2)),
      z: Number((u.z ?? 0).toFixed(2)),
    }));
  }

  return {
    init(initialState = {}) {
      if (Array.isArray(initialState?.replays) && initialState.replays.length > 0) {
        replays = initialState.replays.slice(0, maxSaved);
        activeReplayId = replays[0].id;
      }
      initialized = true;
    },

    startRecording(meta = {}) {
      activeRecording = {
        id: meta.id ?? `replay_${Date.now()}`,
        title: meta.title ?? `${meta.arenaId ?? 'Arena'} Mitschnitt`,
        arenaId: meta.arenaId ?? 'bunker_hof',
        modeId: meta.modeId ?? 'SKIRMISH',
        createdAt: new Date().toISOString(),
        durationSec: 0,
        sampleIntervalSec,
        outcome: 'IN_PROGRESS',
        stats: {},
        frames: [],
        events: [],
      };
      lastSampleTime = -Infinity;
      return activeRecording.id;
    },

    recordFrame(simTimeSec, units = []) {
      if (!activeRecording) return false;
      if (simTimeSec - lastSampleTime < sampleIntervalSec) return false;
      lastSampleTime = simTimeSec;
      const frameIndex = activeRecording.frames.length;
      activeRecording.frames.push({
        frameIndex,
        timeSec: +Number(simTimeSec).toFixed(2),
        units: snapshotUnits(units),
      });
      activeRecording.durationSec = +Number(simTimeSec).toFixed(2);
      return true;
    },

    recordEvent(type, label, pin = 'RED', meta = {}) {
      if (!activeRecording) return null;
      const frameIndex = Math.max(0, activeRecording.frames.length - 1);
      const timeSec = activeRecording.frames[frameIndex]?.timeSec ?? activeRecording.durationSec;
      const pinKey = HIGHLIGHT_PINS[pin] ? pin : 'RED';
      const entry = {
        timeSec,
        frameIndex,
        pin: pinKey,
        type,
        label,
        unitId: meta.unitId ?? null,
      };
      activeRecording.events.push(entry);
      return entry;
    },

    stopRecording(outcome = 'VICTORY', stats = {}) {
      if (!activeRecording) return null;
      activeRecording.outcome = outcome;
      activeRecording.stats = { ...stats, victory: outcome === 'VICTORY' };
      replays.unshift(activeRecording);
      trimBuffer();
      const finished = activeRecording;
      activeReplayId = finished.id;
      currentFrameIdx = 0;
      activeRecording = null;
      return finished;
    },

    listReplays() {
      return replays.map((r) => ({
        id: r.id,
        title: r.title,
        arenaId: r.arenaId,
        modeId: r.modeId,
        outcome: r.outcome,
        durationSec: r.durationSec,
        frameCount: r.frames.length,
        eventCount: r.events.length,
        createdAt: r.createdAt,
      }));
    },

    getReplay(id = activeReplayId) {
      return replays.find((r) => r.id === id) ?? getActiveReplay();
    },

    loadReplay(id) {
      const target = replays.find((r) => r.id === id);
      if (!target) return false;
      activeReplayId = target.id;
      currentFrameIdx = 0;
      playing = false;
      playbackAccumSec = 0;
      selectedUnitId = target.frames[0]?.units[0]?.id ?? null;
      return true;
    },

    play() {
      playing = true;
    },

    pause() {
      playing = false;
    },

    togglePlay() {
      playing = !playing;
      return playing;
    },

    setSpeed(speed) {
      if (REPLAY_SPEEDS.includes(speed)) {
        playbackSpeed = speed;
      }
      return playbackSpeed;
    },

    stepFrame(delta = 1) {
      const rep = getActiveReplay();
      if (!rep || rep.frames.length === 0) return 0;
      playing = false;
      currentFrameIdx = Math.max(0, Math.min(rep.frames.length - 1, currentFrameIdx + delta));
      return currentFrameIdx;
    },

    seekFrame(idx) {
      const rep = getActiveReplay();
      if (!rep || rep.frames.length === 0) return 0;
      currentFrameIdx = Math.max(0, Math.min(rep.frames.length - 1, Math.round(idx)));
      return currentFrameIdx;
    },

    seekTime(timeSec) {
      const rep = getActiveReplay();
      if (!rep || rep.frames.length === 0) return 0;
      let bestIdx = 0;
      let bestDiff = Infinity;
      rep.frames.forEach((f, idx) => {
        const diff = Math.abs(f.timeSec - timeSec);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = idx;
        }
      });
      currentFrameIdx = bestIdx;
      return bestIdx;
    },

    getCurrentFrame() {
      const rep = getActiveReplay();
      if (!rep || rep.frames.length === 0) return null;
      return rep.frames[Math.min(currentFrameIdx, rep.frames.length - 1)];
    },

    toggleXRay(force) {
      xRayEnabled = typeof force === 'boolean' ? force : !xRayEnabled;
      return xRayEnabled;
    },

    selectUnit(unitId) {
      selectedUnitId = unitId;
      return selectedUnitId;
    },

    /**
     * Returns X-Ray Inspector telemetry for a unit at the current (or given) frame.
     */
    inspectUnitAtFrame(unitId = selectedUnitId, frameIdx = currentFrameIdx) {
      const rep = getActiveReplay();
      const frame = rep?.frames?.[Math.max(0, Math.min((rep?.frames?.length ?? 1) - 1, frameIdx))];
      if (!frame) return null;
      const unit = frame.units.find((u) => u.id === unitId) ?? frame.units[0] ?? null;
      if (!unit) return null;
      return {
        ...unit,
        frameIndex: frame.frameIndex,
        timeSec: frame.timeSec,
        xRayActive: xRayEnabled && !playing,
        wireframeHighlight: xRayEnabled,
        chipBanner: `AKTIVER CHIP: ${unit.activeChip}`,
      };
    },

    exportReplayJson(id = activeReplayId) {
      const rep = this.getReplay(id);
      if (!rep) return null;
      const filename = `TW_REPLAY_${formatTimestampTag()}${STORAGE_KEYS.EXPORT_EXTENSIONS.replay}`;
      return {
        filename,
        json: JSON.stringify({
          schemaVersion: '1.4-final',
          type: 'TACTICAL_WARFARE_REPLAY',
          replay: rep,
        }, null, 2),
      };
    },

    importReplayJson(rawJson) {
      const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      const rep = parsed?.replay ?? parsed;
      if (!rep || !Array.isArray(rep.frames)) {
        throw new Error('Ungültige Replay-Datei.');
      }
      const normalized = {
        ...rep,
        id: rep.id ?? `replay_imp_${Date.now()}`,
      };
      replays.unshift(normalized);
      trimBuffer();
      activeReplayId = normalized.id;
      currentFrameIdx = 0;
      return normalized;
    },

    update(dt = 0) {
      if (!playing) return;
      const rep = getActiveReplay();
      if (!rep || rep.frames.length <= 1) {
        playing = false;
        return;
      }
      playbackAccumSec += dt * playbackSpeed;
      const stepSec = rep.sampleIntervalSec || sampleIntervalSec;
      while (playbackAccumSec >= stepSec) {
        playbackAccumSec -= stepSec;
        if (currentFrameIdx < rep.frames.length - 1) {
          currentFrameIdx += 1;
        } else {
          playing = false;
          playbackAccumSec = 0;
          break;
        }
      }
    },

    exportState() {
      return {
        initialized,
        replayCount: replays.length,
        activeReplayId,
        currentFrameIdx,
        playing,
        playbackSpeed,
        xRayEnabled,
        selectedUnitId,
        recordingActive: Boolean(activeRecording),
      };
    },

    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.activeReplayId) activeReplayId = snapshot.activeReplayId;
      if (typeof snapshot.currentFrameIdx === 'number') currentFrameIdx = snapshot.currentFrameIdx;
      if (typeof snapshot.playbackSpeed === 'number') this.setSpeed(snapshot.playbackSpeed);
      if (typeof snapshot.xRayEnabled === 'boolean') xRayEnabled = snapshot.xRayEnabled;
      if (snapshot.selectedUnitId) selectedUnitId = snapshot.selectedUnitId;
    },

    dispose() {
      playing = false;
      activeRecording = null;
      initialized = false;
    },
  };
}

export const replayRecorder = createReplayRecorder();
export const init = (s) => replayRecorder.init(s);
export const update = (dt) => replayRecorder.update(dt);
export const exportState = () => replayRecorder.exportState();
export const importState = (s) => replayRecorder.importState(s);
export const dispose = () => replayRecorder.dispose();
