/**
 * TACTICAL WARFARE (v1.4-final) — Environment, Day/Night Clock, Weather, windVec & Events (P2)
 * Source: docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md §3, §9 & 01_SPEC_BALANCE_DATA.md §8
 * Implements 24h clock + time-lapse presets, 4 seasons, 6 weather states (incl. 4 extreme),
 * 0.5s light-rig + FogExp2 interpolation, windVec physics, 5 Air Events, 4 Ground Events,
 * effectiveSightRange calculation, and dynamic scorch decal stamping.
 */

import {
  AIR_EVENTS_CONFIG,
  CHASSIS_STATS,
  EXTREME_WEATHER_CONFIG,
  GROUND_EVENTS_CONFIG,
  PERF_CONFIG,
  SEASONS_CONFIG,
  TIME_FLOW_PRESETS,
  TIME_OF_DAY_CONFIG,
} from '../config/balanceConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { simRng } from '../core/rng.js';
import { TILE } from './arenaRegistry.js';

export const WEATHER_STATES = Object.freeze([
  'CLEAR',
  'RAIN_LIGHT',
  'RAIN_HEAVY',
  'DENSE_FOG',
  'SANDSTORM',
  'BLIZZARD',
  'ION_STORM',
]);

export const AIR_EVENT_TYPES = Object.freeze(Object.keys(AIR_EVENTS_CONFIG.events));
export const GROUND_EVENT_TYPES = Object.freeze(Object.keys(GROUND_EVENTS_CONFIG.events));

const SKY_RIG_PRESETS = Object.freeze({
  MORNING: { sky: 0x9ec4db, ground: 0x3b444f, sun: 0xffe4c4, sunInt: 0.95, hemiInt: 0.72, fog: 0x8ea4b5, fogDens: 0.018 },
  DAY: { sky: 0x9ec9f2, ground: 0x5c6e84, sun: 0xfff8eb, sunInt: 1.75, hemiInt: 1.15, fog: 0x8ca6c2, fogDens: 0.005 },
  EVENING: { sky: 0xd9744c, ground: 0x2c2426, sun: 0xff9458, sunInt: 0.9, hemiInt: 0.58, fog: 0x704238, fogDens: 0.014 },
  NIGHT: { sky: 0x0f1828, ground: 0x0a0e14, sun: 0x6d8cc4, sunInt: 0.35, hemiInt: 0.3, fog: 0x0d1522, fogDens: 0.022 },
});

const WEATHER_FOG_OVERRIDES = Object.freeze({
  DENSE_FOG: { fog: 0x8f9aa3, fogDens: 0.055 },
  SANDSTORM: { fog: 0xc28b4e, fogDens: 0.048 },
  BLIZZARD: { fog: 0xc8d8e6, fogDens: 0.045 },
  ION_STORM: { fog: 0x22364d, fogDens: 0.032 },
  RAIN_HEAVY: { fog: 0x2c3a47, fogDens: 0.026 },
  RAIN_LIGHT: { fog: 0x455666, fogDens: 0.018 },
});

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function lerpNum(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgbHex(c1, c2, t) {
  const r1 = (c1 >> 16) & 0xff;
  const g1 = (c1 >> 8) & 0xff;
  const b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff;
  const g2 = (c2 >> 8) & 0xff;
  const b2 = c2 & 0xff;
  const r = Math.round(lerpNum(r1, r2, t));
  const g = Math.round(lerpNum(g1, g2, t));
  const b = Math.round(lerpNum(b1, b2, t));
  return (r << 16) | (g << 8) | b;
}

export function createEnvironmentSystem({ bus = defaultEventBus, rng = simRng } = {}) {
  let activeBus = bus;
  let activeRng = rng;
  let defaultOnTileChanged = null;
  let arena = null;
  let worldRenderer = null;
  let textureAtlas = null;

  let clockHour = 12.0; // 0.0 .. 24.0
  let timeFlowPreset = 'STATIC';
  let timeScale = TIME_FLOW_PRESETS.STATIC;
  let matchDurationSec = 600;
  let matchElapsedSec = 0;
  let season = 'INDUSTRIAL';
  let weather = 'CLEAR';

  let windVec = { x: 1.15, z: 0.38, speed: 1.21, angleRad: Math.atan2(0.38, 1.15), dynamic: true };
  let windDriftTimer = 0;

  let skyLerpAccum = 0;
  let rainHeavyTimer = 0;
  let mineDudTimer = 0;
  let blizzardIceTimer = 0;
  let originalIceTiles = new Set();
  let seasonalIceTiles = new Set();

  let eventSeq = 1;
  let pendingAirEvents = [];
  let pendingGroundEvents = [];
  let activeGroundZones = []; // THERMAL_VENT, SINKHOLE_MUD, GROUND_SURGE
  let activeLightZones = []; // FLARE_GRENADE, ILLUMINATION_MORTAR, FLARE_DROP

  let screenShakeTimer = 0;
  let screenShakeIntensity = 0;
  let currentFogState = { color: 0x0f1620, density: 0.014 };
  let currentSkyState = { ...SKY_RIG_PRESETS.DAY };

  function getTimePhase(hour = clockHour) {
    const h = ((hour % 24) + 24) % 24;
    if (h >= TIME_OF_DAY_CONFIG.MORNING.startHour && h < TIME_OF_DAY_CONFIG.MORNING.endHour) return 'MORNING';
    if (h >= TIME_OF_DAY_CONFIG.DAY.startHour && h < TIME_OF_DAY_CONFIG.DAY.endHour) return 'DAY';
    if (h >= TIME_OF_DAY_CONFIG.EVENING.startHour && h < TIME_OF_DAY_CONFIG.EVENING.endHour) return 'EVENING';
    return 'NIGHT';
  }

  function getClockFormatted() {
    const h = Math.floor(((clockHour % 24) + 24) % 24);
    const m = Math.floor((clockHour - Math.floor(clockHour)) * 60) % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function setTimeOfDay(hour, preset = null) {
    clockHour = ((Number(hour) % 24) + 24) % 24;
    if (preset && preset in TIME_FLOW_PRESETS) {
      timeFlowPreset = preset;
      timeScale = TIME_FLOW_PRESETS[preset];
    }
    syncSkyRig(1.0);
  }

  function setTimeFlowPreset(preset, { matchDuration = 600 } = {}) {
    matchDurationSec = Math.max(60, matchDuration);
    if (preset === 'TIMELAPSE_MATCH_CLOCK') {
      timeFlowPreset = 'TIMELAPSE_MATCH_CLOCK';
      // Scale from current hour to 06:00 sunrise over matchDurationSec
      const targetHour = clockHour <= 6 ? 6 : 30;
      const hoursToAdvance = targetHour - clockHour;
      timeScale = (hoursToAdvance * 3600) / matchDurationSec;
    } else if (preset in TIME_FLOW_PRESETS) {
      timeFlowPreset = preset;
      timeScale = TIME_FLOW_PRESETS[preset];
    }
  }

  function captureOriginalIceTiles() {
    originalIceTiles = new Set();
    seasonalIceTiles = new Set();
    if (!arena?.grid) return;
    for (let z = 0; z < arena.height; z += 1) {
      for (let x = 0; x < arena.width; x += 1) {
        if (arena.grid[z]?.[x] === TILE.ICE) {
          originalIceTiles.add(`${x},${z}`);
        }
      }
    }
  }

  function clearWinterIceOverlay() {
    if (!arena?.grid) return;
    let changed = false;
    for (let z = 1; z < arena.height - 1; z += 1) {
      for (let x = 1; x < arena.width - 1; x += 1) {
        const key = `${x},${z}`;
        if (arena.grid[z]?.[x] === TILE.ICE && !originalIceTiles.has(key)) {
          arena.grid[z][x] = TILE.FLOOR;
          worldRenderer?.markTileDirty?.(x, z);
          defaultOnTileChanged?.(x, z, TILE.FLOOR);
          changed = true;
        }
      }
    }
    seasonalIceTiles.clear();
    if (changed) {
      worldRenderer?.rebuildDirtyChunks?.();
    }
  }

  function setSeason(nextSeason) {
    if (SEASONS_CONFIG[nextSeason]) {
      season = nextSeason;
      if (textureAtlas?.setSeason) {
        textureAtlas.setSeason(season);
      } else if (textureAtlas?.rebuild) {
        textureAtlas.rebuild({ season });
      }
      if (season === 'WINTER' && arena?.grid) {
        applyWinterIceOverlay();
      } else if (arena?.grid) {
        clearWinterIceOverlay();
      }
      worldRenderer?.onSeasonChanged?.(season);
    }
  }

  function applyWinterIceOverlay() {
    if (!arena?.grid) return;
    const ratio = SEASONS_CONFIG.WINTER.iceCoverageRatio ?? 0.25;
    let seed = (arena.seed ?? 1337) + 91;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let z = 1; z < arena.height - 1; z += 1) {
      for (let x = 1; x < arena.width - 1; x += 1) {
        if (arena.grid[z][x] === TILE.FLOOR && rand() < ratio) {
          arena.grid[z][x] = TILE.ICE;
          seasonalIceTiles.add(`${x},${z}`);
          worldRenderer?.markTileDirty?.(x, z);
          defaultOnTileChanged?.(x, z, TILE.ICE);
        }
      }
    }
    worldRenderer?.rebuildDirtyChunks?.();
  }

  function thawIceAt(x, z, radius = 2.0) {
    if (!arena?.grid) return 0;
    const minX = Math.max(1, Math.floor(x - radius));
    const maxX = Math.min(arena.width - 2, Math.ceil(x + radius));
    const minZ = Math.max(1, Math.floor(z - radius));
    const maxZ = Math.min(arena.height - 2, Math.ceil(z + radius));
    let thawed = 0;
    for (let tz = minZ; tz <= maxZ; tz += 1) {
      for (let tx = minX; tx <= maxX; tx += 1) {
        if (arena.grid[tz]?.[tx] === TILE.ICE && dist2D(tx + 0.5, tz + 0.5, x, z) <= radius) {
          arena.grid[tz][tx] = TILE.FLOOR;
          worldRenderer?.markTileDirty?.(tx, tz);
          defaultOnTileChanged?.(tx, tz, TILE.FLOOR);
          thawed += 1;
        }
      }
    }
    if (thawed > 0) {
      worldRenderer?.rebuildDirtyChunks?.();
    }
    return thawed;
  }

  function setWeather(nextWeather) {
    if (!WEATHER_STATES.includes(nextWeather)) return;
    const prev = weather;
    weather = nextWeather;
    // Adjust windVec baseline on storm
    if (weather === 'SANDSTORM' || weather === 'BLIZZARD') {
      setWindVec(windVec.angleRad, Math.max(windVec.speed, 4.5), windVec.dynamic);
    } else if (weather === 'CLEAR' && windVec.speed > 3.0 && !windVec.dynamic) {
      setWindVec(windVec.angleRad, 1.5, windVec.dynamic);
    }
    worldRenderer?.setWeatherEffect?.(weather);
    syncSkyRig(1.0);
    if (prev !== weather) {
      activeBus?.emit(CORE_EVENTS.STATE_MATCH, { weather, season, clockHour });
    }
  }

  function setWindVec(angleRad, speed = 1.5, dynamic = windVec.dynamic) {
    const clampedSpeed = clamp(Number(speed) || 0, 0, 12);
    windVec = {
      x: Math.cos(angleRad) * clampedSpeed,
      z: Math.sin(angleRad) * clampedSpeed,
      speed: clampedSpeed,
      angleRad,
      dynamic: Boolean(dynamic),
    };
  }

  function setWindDynamic(dynamic) {
    windVec.dynamic = Boolean(dynamic);
    return windVec.dynamic;
  }

  function getWindVec() {
    return { ...windVec };
  }

  function getDroneWindMultiplier(droneYaw = 0) {
    if (windVec.speed < 0.2) return 1.0;
    const dx = -Math.sin(droneYaw);
    const dz = -Math.cos(droneYaw);
    const wx = windVec.x / windVec.speed;
    const wz = windVec.z / windVec.speed;
    const dot = dx * wx + dz * wz;
    // Headwind (dot < -0.3) -> -25%; Tailwind (dot > 0.3) -> +20%
    if (dot < -0.3) return 0.75;
    if (dot > 0.3) return 1.2;
    return 1.0;
  }

  function getParachuteDriftMeters() {
    // 1-2m light wind, 8-12m storm
    if (weather === 'SANDSTORM' || weather === 'BLIZZARD' || weather === 'ION_STORM' || windVec.speed >= 4.0) {
      return clamp(windVec.speed * 2.0, 8, 12);
    }
    return clamp(windVec.speed * 1.0, 1, 2);
  }

  function addLightZone({ x, z, radius = 18, durationSec = 15, clearsDarknessWeather = false }) {
    const zone = {
      id: `lz_${eventSeq++}`,
      x,
      z,
      radius,
      remainingSec: durationSec,
      clearsDarknessWeather,
    };
    activeLightZones.push(zone);
    return zone;
  }

  function computeEffectiveSightRange(unit, ctx = {}) {
    const chassis = CHASSIS_STATS[unit?.chassisId] ?? CHASSIS_STATS.hunter;
    const baseSight = unit?.sightRange ?? chassis.sightRange ?? 20;
    const phase = getTimePhase();

    let timeFactor = 1.0;
    if (phase === 'MORNING') timeFactor = 1.0 - TIME_OF_DAY_CONFIG.MORNING.sightPenalty;
    else if (phase === 'EVENING') timeFactor = 1.0 - TIME_OF_DAY_CONFIG.EVENING.againstSunPenalty;
    else if (phase === 'NIGHT') timeFactor = 1.0 - TIME_OF_DAY_CONFIG.NIGHT.sightPenalty;

    let weatherFactor = 1.0;
    if (weather === 'RAIN_LIGHT') weatherFactor = 1.0 - EXTREME_WEATHER_CONFIG.RAIN_LIGHT.sightPenalty;
    else if (weather === 'RAIN_HEAVY') weatherFactor = 0.8;

    let effective = baseSight * timeFactor * weatherFactor;

    // Night optics / headlights (0-point environmental reflex)
    if (phase === 'NIGHT') {
      const lightsOn = unit?.headlightsOn ?? (unit?.envReflex === 'AGGRESSIVE_LIGHTS' ||
        (unit?.envReflex !== 'STEALTH_DARK' && chassis.unitClass === 'Vehicle'));
      if (lightsOn) {
        effective = Math.max(effective, TIME_OF_DAY_CONFIG.NIGHT.headlightSight);
      } else if (unit?.envReflex === 'STEALTH_DARK') {
        effective = Math.min(effective, TIME_OF_DAY_CONFIG.NIGHT.stealthSight);
      }
    }

    // Extreme weather sight caps
    const inFlare = activeLightZones.some((lz) => dist2D(unit.x ?? 0, unit.z ?? 0, lz.x, lz.z) <= lz.radius);
    if (!inFlare) {
      if (weather === 'DENSE_FOG') {
        const cap = unit?.chassisId === 'spotter_drone' ? 24 : 20;
        effective = Math.min(effective, cap);
      } else if (weather === 'SANDSTORM') {
        effective = Math.min(effective, 15);
      } else if (weather === 'BLIZZARD') {
        effective = Math.min(effective, EXTREME_WEATHER_CONFIG.BLIZZARD.sightRange);
      }
    } else {
      // Flare / illumination overrides darkness/fog locally
      const bestFlare = activeLightZones.reduce(
        (m, lz) => (dist2D(unit.x ?? 0, unit.z ?? 0, lz.x, lz.z) <= lz.radius ? Math.max(m, lz.radius) : m),
        0,
      );
      effective = Math.max(effective, bestFlare);
    }

    // Smoke blocks sight to 0m when inside
    if (ctx.inSmoke) {
      effective = 0;
    }

    // JAMMER tile blocks drones within 10m
    if (ctx.nearJammer && (unit?.chassisId === 'spotter_drone' || unit?.chassisId === 'interceptor_drone')) {
      effective = Math.min(effective, 10);
    }

    return Math.max(0, effective);
  }

  function stampExplosionScorch(x, z, radius = 2.5) {
    if (!arena || !textureAtlas?.stampScorch) return;
    const gx = Math.floor(x);
    const gz = Math.floor(z);
    const isIceOrWinter =
      season === 'WINTER' ||
      (arena.grid?.[gz]?.[gx] === TILE.ICE);
    textureAtlas.stampScorch(x, z, radius, arena.width, arena.height, {
      color: isIceOrWinter ? 'rgba(22, 34, 46, 0.72)' : 'rgba(18, 16, 14, 0.78)',
    });
  }

  function triggerAirEvent(type, { x, z, dirX = 1, dirZ = 0, team = 'NEUTRAL_HOSTILE' } = {}) {
    if (!AIR_EVENTS_CONFIG.events[type]) return null;
    const evt = {
      id: `air_${eventSeq++}`,
      type,
      x: x ?? (arena ? arena.width * 0.5 : 20),
      z: z ?? (arena ? arena.height * 0.5 : 20),
      dirX,
      dirZ,
      team,
      timerSec: AIR_EVENTS_CONFIG.warningSoundSec,
      stage: 'WARNING_SOUND', // WARNING_SOUND (6s..2s) -> WARNING_CIRCLE (2s..0s) -> EXECUTED
    };
    pendingAirEvents.push(evt);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'air_event_warning', x: evt.x, z: evt.z });
    return evt;
  }

  function triggerGroundEvent(type, { x, z } = {}) {
    if (!GROUND_EVENTS_CONFIG.events[type]) return null;
    const evt = {
      id: `gnd_${eventSeq++}`,
      type,
      x: x ?? (arena ? arena.width * 0.5 : 20),
      z: z ?? (arena ? arena.height * 0.5 : 20),
      timerSec: GROUND_EVENTS_CONFIG.warningSec,
      stage: 'WARNING',
    };
    pendingGroundEvents.push(evt);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'ground_event_warning', x: evt.x, z: evt.z });
    return evt;
  }

  function executeAirEvent(evt, ctx) {
    const cfg = AIR_EVENTS_CONFIG.events[evt.type];
    const drift = getParachuteDriftMeters();
    const wx = windVec.speed > 0.01 ? (windVec.x / windVec.speed) * drift : 0;
    const wz = windVec.speed > 0.01 ? (windVec.z / windVec.speed) * drift : 0;
    const bots = ctx.bots ?? [];
    const itemsSystem = ctx.itemsSystem ?? null;

    if (evt.type === 'SUPPLY_DROP') {
      const lx = clamp(evt.x + wx, 1.5, (arena?.width ?? 40) - 1.5);
      const lz = clamp(evt.z + wz, 1.5, (arena?.height ?? 40) - 1.5);
      for (const itemId of cfg.drops) {
        itemsSystem?.spawnDrop?.(itemId, lx + (activeRng.next() - 0.5) * 1.2, lz + (activeRng.next() - 0.5) * 1.2, 1);
      }
      worldRenderer?.spawnSmoke?.(lx, 0.3, lz, { count: 6, color: '#a89f91', size: 0.9 });
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'supply_drop_land', x: lx, z: lz });
    } else if (evt.type === 'AIRSTRIKE_RUN') {
      const bombs = cfg.bombsRange[0] + Math.floor(activeRng.next() * (cfg.bombsRange[1] - cfg.bombsRange[0] + 1));
      const len = Math.hypot(evt.dirX, evt.dirZ) || 1;
      const ux = evt.dirX / len;
      const uz = evt.dirZ / len;
      for (let i = 0; i < bombs; i += 1) {
        const offset = (i - (bombs - 1) * 0.5) * 3.5;
        const bx = evt.x + ux * offset;
        const bz = evt.z + uz * offset;
        stampExplosionScorch(bx, bz, 3.0);
        worldRenderer?.spawnExplosionFlash?.(bx, 0.5, bz, 2.6, '#ff6d00');
        worldRenderer?.spawnSmoke?.(bx, 0.4, bz, { count: 5, color: '#2b2d30', size: 1.1 });
        worldRenderer?.spawnDebris?.(bx, 0.4, bz, { count: 6, color: '#4a4e54' });
        // Destroy LOW_WALL / BUSH in radius
        if (arena?.grid) {
          const gx = Math.floor(bx);
          const gz = Math.floor(bz);
          for (let dz = -1; dz <= 1; dz += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
              const tx = gx + dx;
              const tz = gz + dz;
              if (tx > 0 && tz > 0 && tx < arena.width - 1 && tz < arena.height - 1) {
                const t = arena.grid[tz][tx];
                if (t === TILE.LOW_WALL || t === TILE.BUSH) {
                  arena.grid[tz][tx] = TILE.FLOOR;
                  worldRenderer?.markTileDirty?.(tx, tz);
                  (ctx.onTileChanged ?? defaultOnTileChanged)?.(tx, tz, TILE.FLOOR);
                }
              }
            }
          }
        }
        for (const bot of bots) {
          if (bot.hp > 0 && dist2D(bot.x, bot.z, bx, bz) <= 3.5) {
            if (!bot.godMode) bot.hp = Math.max(0, bot.hp - cfg.damage);
            bot.lastHitAt = bot.simTime ?? 0;
          }
        }
      }
      worldRenderer?.triggerScreenShake?.(0.22, 0.35);
      worldRenderer?.rebuildDirtyChunks?.();
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'airstrike_boom', x: evt.x, z: evt.z });
    } else if (evt.type === 'EMP_BOMBING') {
      worldRenderer?.spawnExplosionFlash?.(evt.x, 0.6, evt.z, 3.2, '#00e5ff');
      worldRenderer?.triggerGroundSurge?.(evt.x, evt.z);
      for (const bot of bots) {
        if (bot.hp > 0 && dist2D(bot.x, bot.z, evt.x, evt.z) <= cfg.radius) {
          bot.stunTimer = Math.max(bot.stunTimer ?? 0, cfg.disableSec);
          bot.shieldHits = 0;
          bot.aegisShieldActive = false;
          worldRenderer?.spawnDebris?.(bot.x, 0.9, bot.z, { count: 4, color: '#00e5ff' });
        }
      }
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'emp_blast', x: evt.x, z: evt.z });
    } else if (evt.type === 'FLARE_DROP') {
      const lx = clamp(evt.x + wx, 1.5, (arena?.width ?? 40) - 1.5);
      const lz = clamp(evt.z + wz, 1.5, (arena?.height ?? 40) - 1.5);
      addLightZone({
        x: lx,
        z: lz,
        radius: cfg.radius,
        durationSec: cfg.durationSec,
        clearsDarknessWeather: cfg.clearsDarknessWeather,
      });
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'flare_hiss', x: lx, z: lz });
    } else if (evt.type === 'ROGUE_REINFORCEMENT') {
      worldRenderer?.spawnSmoke?.(evt.x, 0.3, evt.z, { count: 6, color: '#ff9100', size: 0.95 });
      activeBus?.emit('env:rogueReinforcement', { x: evt.x, z: evt.z, faction: cfg.faction });
    }
  }

  function executeGroundEvent(evt, ctx) {
    const cfg = GROUND_EVENTS_CONFIG.events[evt.type];
    const bots = ctx.bots ?? [];
    const itemsSystem = ctx.itemsSystem ?? null;

    if (evt.type === 'EARTHQUAKE') {
      screenShakeTimer = cfg.durationSec;
      screenShakeIntensity = 1.0;
      worldRenderer?.triggerScreenShake?.(0.32, cfg.durationSec);
      if (arena?.grid) {
        let breached = 0;
        const maxBreach = cfg.breachWallsOpenedRange[0] +
          Math.floor(activeRng.next() * (cfg.breachWallsOpenedRange[1] - cfg.breachWallsOpenedRange[0] + 1));
        for (let z = 1; z < arena.height - 1; z += 1) {
          for (let x = 1; x < arena.width - 1; x += 1) {
            const t = arena.grid[z][x];
            if (t === TILE.BREACH_WALL && breached < maxBreach) {
              arena.grid[z][x] = TILE.FLOOR;
              worldRenderer?.markTileDirty?.(x, z);
              (ctx.onTileChanged ?? defaultOnTileChanged)?.(x, z, TILE.FLOOR);
              worldRenderer?.spawnSmoke?.(x + 0.5, 0.5, z + 0.5, { count: 4, color: '#8a8275', size: 1.0 });
              breached += 1;
            } else if (t === TILE.LOW_WALL && activeRng.next() < cfg.damagedLowWallDestroyRatio) {
              arena.grid[z][x] = TILE.FLOOR;
              worldRenderer?.markTileDirty?.(x, z);
              (ctx.onTileChanged ?? defaultOnTileChanged)?.(x, z, TILE.FLOOR);
              worldRenderer?.spawnSmoke?.(x + 0.5, 0.4, z + 0.5, { count: 3, color: '#8a8275', size: 0.8 });
            }
          }
        }
        worldRenderer?.rebuildDirtyChunks?.();
      }
      // Stamp earthquake crack decals & rising dust
      for (let i = 0; i < 6; i += 1) {
        const cx = clamp(evt.x + (activeRng.next() - 0.5) * 18, 2, (arena?.width ?? 40) - 2);
        const cz = clamp(evt.z + (activeRng.next() - 0.5) * 18, 2, (arena?.height ?? 40) - 2);
        stampExplosionScorch(cx, cz, 1.4);
        worldRenderer?.spawnSmoke?.(cx, 0.2, cz, { count: 3, color: '#7d7468', size: 0.9 });
      }
      if (cfg.triggersMineProx && itemsSystem?.triggerProximityMinesByQuake) {
        itemsSystem.triggerProximityMinesByQuake();
      }
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'earthquake_rumble' });
    } else if (evt.type === 'THERMAL_VENT') {
      const count = cfg.ventsRange[0] + Math.floor(activeRng.next() * (cfg.ventsRange[1] - cfg.ventsRange[0] + 1));
      for (let i = 0; i < count; i += 1) {
        const vx = clamp(evt.x + (activeRng.next() - 0.5) * 14, 2, (arena?.width ?? 40) - 2);
        const vz = clamp(evt.z + (activeRng.next() - 0.5) * 14, 2, (arena?.height ?? 40) - 2);
        activeGroundZones.push({
          id: `gzone_${eventSeq++}`,
          type: 'THERMAL_VENT',
          x: vx,
          z: vz,
          radius: cfg.radius,
          coreRadius: cfg.coreRadius,
          coreDps: cfg.coreDps,
          remainingSec: cfg.durationSec,
        });
      }
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'thermal_vent_hiss', x: evt.x, z: evt.z });
    } else if (evt.type === 'GROUND_SURGE') {
      worldRenderer?.triggerGroundSurge?.(evt.x, evt.z);
      activeGroundZones.push({
        id: `gzone_${eventSeq++}`,
        type: 'GROUND_SURGE',
        x: evt.x,
        z: evt.z,
        radius: 0,
        radiusEnd: cfg.radiusEnd,
        durationSec: cfg.durationSec,
        remainingSec: cfg.durationSec,
        turretDisableSec: cfg.turretDisableSec,
        hitBotIds: new Set(),
      });
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'emp_ground_surge', x: evt.x, z: evt.z });
    } else if (evt.type === 'SINKHOLE_MUD') {
      activeGroundZones.push({
        id: `gzone_${eventSeq++}`,
        type: 'SINKHOLE_MUD',
        x: evt.x,
        z: evt.z,
        radius: cfg.radius,
        speedMultiplier: cfg.speedMultiplier,
        remainingSec: cfg.durationSec,
      });
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'sinkhole_collapse', x: evt.x, z: evt.z });
    }
  }

  function syncSkyRig(alpha = 0.25) {
    const phase = getTimePhase();
    const base = SKY_RIG_PRESETS[phase] ?? SKY_RIG_PRESETS.DAY;
    const weatherOv = WEATHER_FOG_OVERRIDES[weather] ?? null;
    const targetFogColor = weatherOv ? weatherOv.fog : base.fog;
    const targetFogDens = weatherOv ? weatherOv.fogDens : base.fogDens;

    currentSkyState.sky = lerpRgbHex(currentSkyState.sky, base.sky, alpha);
    currentSkyState.ground = lerpRgbHex(currentSkyState.ground ?? base.ground, base.ground, alpha);
    currentSkyState.sun = lerpRgbHex(currentSkyState.sun, base.sun, alpha);
    currentSkyState.sunInt = lerpNum(currentSkyState.sunInt, base.sunInt, alpha);
    currentSkyState.hemiInt = lerpNum(currentSkyState.hemiInt, base.hemiInt, alpha);
    currentFogState.color = lerpRgbHex(currentFogState.color, targetFogColor, alpha);
    currentFogState.density = lerpNum(currentFogState.density, targetFogDens, alpha);

    // Apply to Three.js scene via worldRenderer.setLighting when available
    if (typeof worldRenderer?.setLighting === 'function') {
      worldRenderer.setLighting({
        sky: currentSkyState.sky,
        ground: currentSkyState.ground,
        sun: currentSkyState.sun,
        sunInt: currentSkyState.sunInt,
        hemiInt: currentSkyState.hemiInt,
        fogColor: currentFogState.color,
        fogDensity: currentFogState.density,
      });
    } else {
      const scene = worldRenderer?.getScene?.();
      if (scene) {
        if (scene.fog) {
          scene.fog.color?.setHex?.(currentFogState.color);
          if (!worldRenderer?.isTopDownMode?.()) {
            scene.fog.density = currentFogState.density;
          }
        }
        if (scene.background?.setHex) {
          scene.background.setHex(currentSkyState.sky);
        }
      }
    }
  }

  function getSpeedMultiplierAt(x, z) {
    let mult = 1.0;
    const gx = Math.floor(x);
    const gz = Math.floor(z);
    const tile = arena?.grid?.[gz]?.[gx];
    if (tile === TILE.MUD) {
      mult *= EXTREME_WEATHER_CONFIG.RAIN_HEAVY.mudSpeedMultiplier;
    } else if (tile === TILE.BUSH) {
      mult *= 0.8;
    }
    for (const gzZone of activeGroundZones) {
      if (gzZone.type === 'SINKHOLE_MUD' && dist2D(x, z, gzZone.x, gzZone.z) <= gzZone.radius) {
        mult = Math.min(mult, gzZone.speedMultiplier);
      }
    }
    return mult;
  }

  function isOnIce(x, z) {
    const gx = Math.floor(x);
    const gz = Math.floor(z);
    return arena?.grid?.[gz]?.[gx] === TILE.ICE;
  }

  function getFireRateMultiplier() {
    if (weather === 'BLIZZARD') {
      return 1.0 - EXTREME_WEATHER_CONFIG.BLIZZARD.fireRatePenalty;
    }
    return 1.0;
  }

  function getCommandEnergyCostMultiplier() {
    if (weather === 'ION_STORM') {
      return 1.0 + EXTREME_WEATHER_CONFIG.ION_STORM.commandEnergyCostPenalty;
    }
    return 1.0;
  }

  function init(ctx = {}) {
    activeBus = ctx.bus ?? ctx.eventBus ?? defaultEventBus;
    arena = ctx.arena ?? null;
    worldRenderer = ctx.worldRenderer ?? null;
    textureAtlas = ctx.textureAtlas ?? null;
    if (ctx.rng) activeRng = ctx.rng;
    defaultOnTileChanged = ctx.onTileChanged ?? null;
    clockHour = Number.isFinite(ctx.clockHour) ? ctx.clockHour : 12.0;
    season = ctx.season ?? 'INDUSTRIAL';
    weather = ctx.weather ?? 'CLEAR';
    captureOriginalIceTiles();
    if (ctx.timeFlowPreset) setTimeFlowPreset(ctx.timeFlowPreset, { matchDuration: ctx.matchDurationSec ?? 600 });
    if (ctx.windVec) setWindVec(ctx.windVec.angleRad ?? 0.3, ctx.windVec.speed ?? 1.2, ctx.windVec.dynamic ?? true);
    pendingAirEvents = [];
    pendingGroundEvents = [];
    activeGroundZones = [];
    activeLightZones = [];
    worldRenderer?.setWeatherEffect?.(weather);
    syncSkyRig(1.0);
  }

  function update(dt, ctx = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    matchElapsedSec += dt;

    // 1. Advance 24h Clock
    if (timeScale > 0) {
      clockHour = (clockHour + (dt * timeScale) / 3600) % 24;
    }

    // 2. Organic dynamic wind simulation (wave-like direction + natural gusts 0.1..2.0, stronger in storms)
    if (windVec.dynamic) {
      const nextAngle = windVec.angleRad + (Math.sin(matchElapsedSec * 0.23) * 0.14 + 0.035) * dt;
      const gustWave = 0.1 + 1.9 * (0.5 + 0.35 * Math.sin(matchElapsedSec * 0.52) + 0.15 * Math.cos(matchElapsedSec * 1.17));
      let targetSpeed = clamp(gustWave, 0.1, 2.0);
      if (weather === 'SANDSTORM' || weather === 'BLIZZARD') {
        targetSpeed = 4.5 + gustWave * 2.2;
      } else if (weather === 'RAIN_HEAVY' || weather === 'ION_STORM') {
        targetSpeed = 0.8 + gustWave * 1.1;
      }
      const nextSpeed = lerpNum(windVec.speed, targetSpeed, Math.min(1, dt * 2.0));
      setWindVec(nextAngle, nextSpeed, true);
    }

    // 3. 0.5s Light-Rig & FogExp2 interpolation
    skyLerpAccum += dt;
    if (skyLerpAccum >= PERF_CONFIG.skyLerpSec) {
      skyLerpAccum = 0;
      syncSkyRig(0.25);
    }

    // 4. Heavy Rain & Blizzard effects
    if (weather === 'RAIN_HEAVY') {
      rainHeavyTimer += dt;
      if (rainHeavyTimer >= 4.0 && arena?.grid) {
        rainHeavyTimer = 0;
        // Gradual FLOOR -> MUD transition on random exposed tile
        const rx = 1 + Math.floor(activeRng.next() * Math.max(1, arena.width - 2));
        const rz = 1 + Math.floor(activeRng.next() * Math.max(1, arena.height - 2));
        if (arena.grid[rz]?.[rx] === TILE.FLOOR) {
          arena.grid[rz][rx] = TILE.MUD;
          worldRenderer?.markTileDirty?.(rx, rz);
          (ctx.onTileChanged ?? defaultOnTileChanged)?.(rx, rz, TILE.MUD);
          worldRenderer?.rebuildDirtyChunks?.();
        }
      }
      mineDudTimer += dt;
      if (mineDudTimer >= EXTREME_WEATHER_CONFIG.RAIN_HEAVY.mineDudCheckIntervalSec) {
        mineDudTimer = 0;
        ctx.itemsSystem?.applyHeavyRainMineDudCheck?.(EXTREME_WEATHER_CONFIG.RAIN_HEAVY.mineDudChance);
      }
    }

    if (weather === 'BLIZZARD' && season !== 'SUMMER' && arena?.grid) {
      blizzardIceTimer += dt;
      if (blizzardIceTimer >= 3.0) {
        blizzardIceTimer = 0;
        const rx = 1 + Math.floor(activeRng.next() * Math.max(1, arena.width - 2));
        const rz = 1 + Math.floor(activeRng.next() * Math.max(1, arena.height - 2));
        if (arena.grid[rz]?.[rx] === TILE.FLOOR) {
          arena.grid[rz][rx] = TILE.ICE;
          seasonalIceTiles.add(`${rx},${rz}`);
          worldRenderer?.markTileDirty?.(rx, rz);
          (ctx.onTileChanged ?? defaultOnTileChanged)?.(rx, rz, TILE.ICE);
          worldRenderer?.rebuildDirtyChunks?.();
        }
        // CHARGE_PADs thaw nearby BLIZZARD ice
        const hazards = ctx.itemsSystem?.getHazards?.() ?? arena.hazards ?? [];
        for (const hz of hazards) {
          if (hz?.type === 'CHARGE_PAD' || hz?.id === 'CHARGE_PAD') {
            thawIceAt(hz.x ?? 0, hz.z ?? 0, 3.0);
          }
        }
      }
    }

    // 5. Light zones countdown
    for (let i = activeLightZones.length - 1; i >= 0; i -= 1) {
      activeLightZones[i].remainingSec -= dt;
      if (activeLightZones[i].remainingSec <= 0) {
        activeLightZones.splice(i, 1);
      }
    }

    // 6. Pending Air Events
    for (let i = pendingAirEvents.length - 1; i >= 0; i -= 1) {
      const evt = pendingAirEvents[i];
      evt.timerSec -= dt;
      if (evt.timerSec <= AIR_EVENTS_CONFIG.warningCircleSec && evt.stage === 'WARNING_SOUND') {
        evt.stage = 'WARNING_CIRCLE';
      }
      if (evt.timerSec <= 0) {
        evt.stage = 'EXECUTED';
        executeAirEvent(evt, ctx);
        pendingAirEvents.splice(i, 1);
      }
    }

    // 7. Pending Ground Events
    for (let i = pendingGroundEvents.length - 1; i >= 0; i -= 1) {
      const evt = pendingGroundEvents[i];
      evt.timerSec -= dt;
      if (evt.timerSec <= 0) {
        evt.stage = 'EXECUTED';
        executeGroundEvent(evt, ctx);
        pendingGroundEvents.splice(i, 1);
      }
    }

    // 8. Active Ground Zones
    const bots = ctx.bots ?? [];
    for (let i = activeGroundZones.length - 1; i >= 0; i -= 1) {
      const gz = activeGroundZones[i];
      gz.remainingSec -= dt;
      if (gz.type === 'THERMAL_VENT') {
        for (const bot of bots) {
          if (bot.hp > 0 && dist2D(bot.x, bot.z, gz.x, gz.z) <= gz.coreRadius && !bot.godMode) {
            bot.hp = Math.max(0, bot.hp - gz.coreDps * dt);
          }
        }
      } else if (gz.type === 'GROUND_SURGE') {
        const progress = 1 - Math.max(0, gz.remainingSec) / gz.durationSec;
        gz.radius = progress * gz.radiusEnd;
        for (const bot of bots) {
          if (bot.hp > 0 && !gz.hitBotIds.has(bot.id)) {
            const d = dist2D(bot.x, bot.z, gz.x, gz.z);
            if (Math.abs(d - gz.radius) <= 2.5) {
              gz.hitBotIds.add(bot.id);
              bot.shieldHits = 0;
              bot.aegisShieldActive = false;
              bot.stunTimer = Math.max(bot.stunTimer ?? 0, 1.5);
            }
          }
        }
      }
      if (gz.remainingSec <= 0) {
        activeGroundZones.splice(i, 1);
      }
    }

    if (screenShakeTimer > 0) {
      screenShakeTimer = Math.max(0, screenShakeTimer - dt);
      if (screenShakeTimer === 0) screenShakeIntensity = 0;
    }
  }

  function exportState() {
    return {
      clockHour,
      timeFlowPreset,
      timeScale,
      season,
      weather,
      windVec: { ...windVec },
      pendingAirEvents: pendingAirEvents.map((e) => ({ ...e })),
      pendingGroundEvents: pendingGroundEvents.map((e) => ({ ...e })),
      activeLightZones: activeLightZones.map((z) => ({ ...z })),
    };
  }

  function importState(s) {
    if (!s || typeof s !== 'object') return;
    if (Number.isFinite(s.clockHour)) clockHour = s.clockHour;
    if (s.timeFlowPreset) timeFlowPreset = s.timeFlowPreset;
    if (Number.isFinite(s.timeScale)) timeScale = s.timeScale;
    if (s.season) season = s.season;
    if (s.weather) weather = s.weather;
    if (s.windVec) windVec = { ...s.windVec };
    pendingAirEvents = Array.isArray(s.pendingAirEvents) ? s.pendingAirEvents.map((e) => ({ ...e })) : [];
    pendingGroundEvents = Array.isArray(s.pendingGroundEvents) ? s.pendingGroundEvents.map((e) => ({ ...e })) : [];
    activeLightZones = Array.isArray(s.activeLightZones) ? s.activeLightZones.map((z) => ({ ...z })) : [];
    syncSkyRig(1.0);
  }

  function dispose() {
    pendingAirEvents = [];
    pendingGroundEvents = [];
    activeGroundZones = [];
    activeLightZones = [];
    arena = null;
    worldRenderer = null;
    textureAtlas = null;
  }

  return {
    init,
    update,
    exportState,
    importState,
    dispose,
    setTimeOfDay,
    setTimeFlowPreset,
    getTimePhase,
    getClockHour: () => clockHour,
    getClockFormatted,
    setSeason,
    getSeason: () => season,
    setWeather,
    getWeather: () => weather,
    setWindVec,
    setWindDynamic,
    getWindVec,
    thawIceAt,
    getDroneWindMultiplier,
    getParachuteDriftMeters,
    addLightZone,
    computeEffectiveSightRange,
    stampExplosionScorch,
    triggerAirEvent,
    triggerGroundEvent,
    getSpeedMultiplierAt,
    isOnIce,
    getFireRateMultiplier,
    getCommandEnergyCostMultiplier,
    getFogState: () => ({ ...currentFogState }),
    getScreenShake: () => ({ timer: screenShakeTimer, intensity: screenShakeIntensity }),
    getPendingAirEvents: () => pendingAirEvents.slice(),
    getPendingGroundEvents: () => pendingGroundEvents.slice(),
    getActiveGroundZones: () => activeGroundZones.slice(),
    getActiveLightZones: () => activeLightZones.slice(),
  };
}

export const environmentSystem = createEnvironmentSystem();
