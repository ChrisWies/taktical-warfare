/**
 * TACTICAL WARFARE (v1.4-final) — MOLE_SAPPER Underground Physics, C4 & 4 Seismic Counters (P2)
 * Source: docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md §7 & 01_SPEC_BALANCE_DATA.md
 */

import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { TILE } from '../world/arenaRegistry.js';

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

export function createSapperSystem({ bus = defaultEventBus } = {}) {
  let activeBus = bus;
  let arena = null;
  let defaultOnTileChanged = null;
  let burrowTrails = []; // { id, botId, x, z, remainingSec }
  let plantedC4s = []; // { id, ownerBotId, ownerTeam, targetId, x, z, timerSec, defuseProgress, beingDefusedBy }
  let activeThumpers = []; // { id, team, x, z, radius, remainingSec }
  let seq = 1;

  function canBurrowAt(gx, gz) {
    if (!arena?.grid) return true;
    if (gx <= 0 || gz <= 0 || gx >= arena.width - 1 || gz >= arena.height - 1) return false;
    const t = arena.grid[gz]?.[gx];
    // Blocked by WATER / acid trenches and CORE_WALL / perimeter WALL
    if (t === TILE.WATER || t === TILE.CORE_WALL || t === TILE.WALL) return false;
    return true;
  }

  function startBurrow(bot, { overclocked = false } = {}) {
    if (!bot || bot.chassisId !== 'mole_sapper' || bot.hp <= 0) return { ok: false, reason: 'invalid' };
    if ((bot.burrowCooldown ?? 0) > 0) return { ok: false, reason: 'cooldown' };
    if (bot.isBurrowed) return { ok: false, reason: 'already_burrowed' };

    bot.burrowCastTimer = 1.2;
    bot.burrowMaxDist = overclocked ? 26.0 : 18.0;
    bot.burrowDistTraveled = 0;
    bot.burrowLowProfile = Boolean(arena && (arena.width >= 160 || arena.height >= 160));
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'mole_dig_rumble', x: bot.x, z: bot.z });
    return { ok: true, castSec: 1.2, maxDist: bot.burrowMaxDist, lowProfile: bot.burrowLowProfile };
  }

  function forceSurface(bot, stunSec = 0) {
    if (!bot) return false;
    const wasBurrowed = Boolean(bot.isBurrowed || (bot.burrowCastTimer ?? 0) > 0);
    bot.isBurrowed = false;
    bot.burrowCastTimer = 0;
    bot.y = 0;
    bot.burrowCooldown = 18.0;
    if (stunSec > 0) {
      bot.stunTimer = Math.max(bot.stunTimer ?? 0, stunSec);
    }
    return wasBurrowed;
  }

  function stepBurrowMove(bot, dx, dz, dt, speed = 5.0) {
    if (!bot?.isBurrowed) return { moved: false };
    const len = Math.hypot(dx, dz);
    if (len < 1e-4) return { moved: false };
    const step = Math.min(len, speed * dt);
    const nx = bot.x + (dx / len) * step;
    const nz = bot.z + (dz / len) * step;
    const gx = Math.floor(nx);
    const gz = Math.floor(nz);

    if (!canBurrowAt(gx, gz)) {
      return { moved: false, blockedBy: 'WATER_OR_CORE_WALL' };
    }

    bot.x = nx;
    bot.z = nz;
    bot.y = -1.2;
    bot.burrowDistTraveled = (bot.burrowDistTraveled ?? 0) + step;
    burrowTrails.push({
      id: `trail_${seq++}`,
      botId: bot.id,
      x: nx,
      z: nz,
      remainingSec: 6.0,
    });

    if (bot.burrowDistTraveled >= (bot.burrowMaxDist ?? 18.0)) {
      forceSurface(bot, 0);
    }
    return { moved: true, distTraveled: bot.burrowDistTraveled };
  }

  function plantC4(bot, target = null) {
    if (!bot || bot.chassisId !== 'mole_sapper' || bot.hp <= 0) return { ok: false, reason: 'invalid' };
    if (bot.isBurrowed) forceSurface(bot, 0);
    const tx = target?.x ?? bot.x;
    const tz = target?.z ?? bot.z;
    if (dist2D(bot.x, bot.z, tx, tz) > 4.0) return { ok: false, reason: 'too_far' };

    const c4 = {
      id: `c4_${seq++}`,
      ownerBotId: bot.id,
      ownerTeam: bot.team,
      targetId: target?.id ?? null,
      x: tx,
      z: tz,
      timerSec: 5.0,
      defuseProgress: 0,
      defused: false,
      detonated: false,
    };
    plantedC4s.push(c4);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'c4_beep_fast', x: tx, z: tz });
    return { ok: true, c4 };
  }

  function defuseC4Step(c4Id, engiBot, dt) {
    if (!engiBot || engiBot.chassisId !== 'engi' || engiBot.hp <= 0) return { ok: false, reason: 'engi_only' };
    const c4 = plantedC4s.find((c) => c.id === c4Id && !c.defused && !c.detonated);
    if (!c4) return { ok: false, reason: 'not_found' };
    if (dist2D(engiBot.x, engiBot.z, c4.x, c4.z) > 4.0) return { ok: false, reason: 'too_far' };
    c4.defuseProgress += dt;
    if (c4.defuseProgress >= 2.5) {
      c4.defused = true;
      return { ok: true, defused: true };
    }
    return { ok: true, defused: false, progress: c4.defuseProgress / 2.5 };
  }

  function triggerMagPulseShield(bot) {
    if (!bot || bot.hp <= 0) return { ok: false, reason: 'invalid' };
    if ((bot.magPulseCooldown ?? 0) > 0) return { ok: false, reason: 'cooldown' };
    bot.magPulseCooldown = 20.0;
    let blasted = 0;
    for (const c4 of plantedC4s) {
      if (!c4.defused && !c4.detonated && (c4.targetId === bot.id || dist2D(bot.x, bot.z, c4.x, c4.z) <= 2.5)) {
        const dx = c4.x - bot.x || 1;
        const dz = c4.z - bot.z || 0;
        const len = Math.hypot(dx, dz) || 1;
        c4.x = bot.x + (dx / len) * 3.0;
        c4.z = bot.z + (dz / len) * 3.0;
        c4.targetId = null;
        blasted += 1;
      }
    }
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'mag_pulse_snap', x: bot.x, z: bot.z });
    return { ok: true, blasted };
  }

  // Seismic Counter 1: SEISMIC_THUMPER (15m, 25s)
  function deploySeismicThumper(x, z, team, bots = []) {
    const thumper = {
      id: `thumper_${seq++}`,
      team,
      x,
      z,
      radius: 15.0,
      remainingSec: 25.0,
    };
    activeThumpers.push(thumper);
    let surfaced = 0;
    for (const bot of bots) {
      if (bot.hp > 0 && bot.isBurrowed && dist2D(bot.x, bot.z, x, z) <= thumper.radius) {
        if (forceSurface(bot, 1.5)) surfaced += 1;
      }
    }
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'thumper_pulse', x, z });
    return { ok: true, thumper, surfaced };
  }

  // Seismic Counter 2: DEPTH_CHARGE_GRENADE (15 surface DMG, 110 underground seismic DMG + launch)
  function throwDepthCharge(x, z, bots = [], envSystem = null) {
    const radius = 5.0;
    const hits = [];
    for (const bot of bots) {
      if (bot.hp <= 0 || bot.godMode) continue;
      if (dist2D(bot.x, bot.z, x, z) <= radius) {
        const dmg = bot.isBurrowed ? 110 : 15;
        bot.hp = Math.max(0, bot.hp - dmg);
        bot.lastHitAt = bot.simTime ?? 0;
        if (bot.isBurrowed) {
          forceSurface(bot, 1.2);
        }
        hits.push({ botId: bot.id, dmg, wasBurrowed: dmg === 110 });
      }
    }
    envSystem?.stampExplosionScorch?.(x, z, 2.5);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'depth_charge_boom', x, z });
    return { ok: true, hits };
  }

  // Seismic Counter 3: A_GROUND_SLAM (juggernaut/siege_tank, 12s CD, 6m, 45 DMG, 4m knockback, cancels C4)
  function executeGroundSlam(bot, bots = []) {
    if (!bot || (bot.chassisId !== 'juggernaut' && bot.chassisId !== 'siege_tank') || bot.hp <= 0) {
      return { ok: false, reason: 'unsupported_chassis' };
    }
    if ((bot.groundSlamCooldown ?? 0) > 0) return { ok: false, reason: 'cooldown' };
    bot.groundSlamCooldown = 12.0;

    const radius = 6.0;
    const hitIds = [];
    for (const target of bots) {
      if (target.id === bot.id || target.team === bot.team || target.hp <= 0) continue;
      const d = dist2D(bot.x, bot.z, target.x, target.z);
      if (d <= radius) {
        if (!target.godMode) target.hp = Math.max(0, target.hp - 45);
        target.lastHitAt = target.simTime ?? 0;
        if (target.isBurrowed) forceSurface(target, 1.0);
        // 4m knockback
        const dx = target.x - bot.x || 1;
        const dz = target.z - bot.z || 0;
        const len = Math.hypot(dx, dz) || 1;
        target.x += (dx / len) * 4.0;
        target.z += (dz / len) * 4.0;
        target.c4PlantCancelled = true;
        hitIds.push(target.id);
      }
    }
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'ground_slam_thud', x: bot.x, z: bot.z });
    return { ok: true, hitIds };
  }

  // Seismic Counter 4: Detection radius for S_SOUND / SENSOR_PYLON (halved on >=160x160 XXL)
  function getUndergroundDetectionRadius(baseRadius = 15.0, sapperBot = null) {
    const lowProfile = sapperBot?.burrowLowProfile || Boolean(arena && (arena.width >= 160 || arena.height >= 160));
    return lowProfile ? baseRadius * 0.5 : baseRadius;
  }

  function detonateC4(c4, bots = [], envSystem = null, onTileChanged = null) {
    c4.detonated = true;
    for (const bot of bots) {
      if (bot.hp > 0 && !bot.godMode) {
        const d = dist2D(bot.x, bot.z, c4.x, c4.z);
        if (d <= 6.0) {
          const dmg = c4.targetId === bot.id ? 180 : 110;
          bot.hp = Math.max(0, bot.hp - dmg);
          bot.lastHitAt = bot.simTime ?? 0;
        }
      }
    }
    // Breach BREACH_WALL or LOW_WALL in 3m
    if (arena?.grid) {
      const gx = Math.floor(c4.x);
      const gz = Math.floor(c4.z);
      const tileCb = onTileChanged ?? defaultOnTileChanged;
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const tx = gx + dx;
          const tz = gz + dz;
          const t = arena.grid[tz]?.[tx];
          if (t === TILE.BREACH_WALL || t === TILE.LOW_WALL) {
            arena.grid[tz][tx] = TILE.FLOOR;
            tileCb?.(tx, tz, TILE.FLOOR);
          }
        }
      }
    }
    envSystem?.stampExplosionScorch?.(c4.x, c4.z, 3.2);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'c4_detonate', x: c4.x, z: c4.z });
  }

  function init(ctx = {}) {
    activeBus = ctx.bus ?? ctx.eventBus ?? defaultEventBus;
    arena = ctx.arena ?? null;
    defaultOnTileChanged = ctx.onTileChanged ?? null;
    burrowTrails = [];
    plantedC4s = [];
    activeThumpers = [];
  }

  function update(dt, ctx = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const bots = ctx.bots ?? [];
    const envSystem = ctx.environmentSystem ?? null;
    const onTileChanged = ctx.onTileChanged ?? defaultOnTileChanged;

    for (const bot of bots) {
      if ((bot.burrowCooldown ?? 0) > 0) bot.burrowCooldown = Math.max(0, bot.burrowCooldown - dt);
      if ((bot.magPulseCooldown ?? 0) > 0) bot.magPulseCooldown = Math.max(0, bot.magPulseCooldown - dt);
      if ((bot.groundSlamCooldown ?? 0) > 0) bot.groundSlamCooldown = Math.max(0, bot.groundSlamCooldown - dt);
      if ((bot.burrowCastTimer ?? 0) > 0) {
        bot.burrowCastTimer = Math.max(0, bot.burrowCastTimer - dt);
        if (bot.burrowCastTimer === 0 && bot.hp > 0) {
          bot.isBurrowed = true;
          bot.y = -1.2;
        }
      }
    }

    for (let i = burrowTrails.length - 1; i >= 0; i -= 1) {
      burrowTrails[i].remainingSec -= dt;
      if (burrowTrails[i].remainingSec <= 0) burrowTrails.splice(i, 1);
    }

    for (let i = activeThumpers.length - 1; i >= 0; i -= 1) {
      const th = activeThumpers[i];
      th.remainingSec -= dt;
      for (const bot of bots) {
        if (bot.hp > 0 && bot.isBurrowed && dist2D(bot.x, bot.z, th.x, th.z) <= th.radius) {
          forceSurface(bot, 1.5);
        }
      }
      if (th.remainingSec <= 0) activeThumpers.splice(i, 1);
    }

    for (let i = plantedC4s.length - 1; i >= 0; i -= 1) {
      const c4 = plantedC4s[i];
      if (c4.defused || c4.detonated) {
        plantedC4s.splice(i, 1);
        continue;
      }
      c4.timerSec -= dt;
      if (c4.timerSec <= 0) {
        detonateC4(c4, bots, envSystem, onTileChanged);
        plantedC4s.splice(i, 1);
      }
    }
  }

  function exportState() {
    return {
      burrowTrails: burrowTrails.map((t) => ({ ...t })),
      plantedC4s: plantedC4s.map((c) => ({ ...c })),
      activeThumpers: activeThumpers.map((t) => ({ ...t })),
    };
  }

  function importState(s) {
    if (!s || typeof s !== 'object') return;
    burrowTrails = Array.isArray(s.burrowTrails) ? s.burrowTrails.map((t) => ({ ...t })) : [];
    plantedC4s = Array.isArray(s.plantedC4s) ? s.plantedC4s.map((c) => ({ ...c })) : [];
    activeThumpers = Array.isArray(s.activeThumpers) ? s.activeThumpers.map((t) => ({ ...t })) : [];
  }

  function dispose() {
    burrowTrails = [];
    plantedC4s = [];
    activeThumpers = [];
    arena = null;
  }

  return {
    init,
    update,
    exportState,
    importState,
    dispose,
    canBurrowAt,
    startBurrow,
    forceSurface,
    stepBurrowMove,
    plantC4,
    defuseC4Step,
    triggerMagPulseShield,
    deploySeismicThumper,
    throwDepthCharge,
    executeGroundSlam,
    getUndergroundDetectionRadius,
    getBurrowTrails: () => burrowTrails.slice(),
    getPlantedC4s: () => plantedC4s.slice(),
    getActiveThumpers: () => activeThumpers.slice(),
  };
}

export const sapperSystem = createSapperSystem();
