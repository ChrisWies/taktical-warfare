/**
 * TACTICAL WARFARE (P5a) — Autonomous Bot Chip Runtime Executors (`P5A-CHIP-EXEC`)
 * Source: docs/specs/04_SPEC_CHIPS_AI_WORKER.md §2 & 00_SPEC_CORE_ARCHITECTURE.md §5
 * Lean focused module outside botManager.js implementing runtime execution for all
 * 20 specialized AKTION / FUNK chips by delegating to itemsSystem, sapperSystem, wreckSystem.
 * Strictly deterministic (zero unseeded randomness; uses simRng), zero Three.js/DOM imports, strict Module Contract.
 */

import {
  CHASSIS_STATS,
  DOME_SHIELD_CONFIG,
  PEEK_CONFIG,
  SMOKE_CONFIG,
} from '../config/balanceConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { simRng } from '../core/rng.js';
import { TILE, TILE_PROPERTIES } from '../world/arenaRegistry.js';

export const EXECUTOR_CHIP_IDS = Object.freeze([
  'A_COVER',
  'A_PEEK',
  'A_INTERACT',
  'A_FLANK',
  'A_MINE',
  'A_GRENADE',
  'A_TAUNT',
  'A_SMOKE_COVER',
  'A_PLACE_MINE',
  'A_TOW_OR_ESCORT',
  'A_DOME_SHIELD',
  'A_BURROW',
  'A_PLANT_C4',
  'A_BURROW_MINE',
  'A_SAPPER_DETONATE',
  'A_GROUND_SLAM',
  'A_RECOVER_CORE',
  'A_TOW_ALLY',
  'F_REPORT',
  'F_REQUEST',
  'F_SYNC',
  'F_DISTRESS_BEACON',
  'F_REQUEST_SUPPLY',
]);

const VEHICLE_ESCORT_IDS = new Set([
  'siege_tank',
  'light_apc',
  'heavy_mortar_walker',
  'awacs_rover',
]);

const DOME_ALLOWED_IDS = new Set(['aegis', 'engi', 'mule']);
const TOW_ALLOWED_IDS = new Set(['light_apc', 'siege_tank', 'mule']);
const SLAM_ALLOWED_IDS = new Set(['juggernaut', 'siege_tank']);
const CORE_ALLOWED_IDS = new Set(['engi', 'mule']);

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function findAdjacentCoverCell(bot, arena) {
  if (!arena?.grid?.length) return null;
  const tx = Math.floor(bot.x);
  const tz = Math.floor(bot.z);
  const h = arena.grid.length;
  const w = arena.grid[0]?.length ?? 0;
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dz === 0) continue;
      const gx = tx + dx;
      const gz = tz + dz;
      if (gx < 0 || gz < 0 || gx >= w || gz >= h) continue;
      const t = arena.grid[gz][gx];
      if (t === TILE.LOW_WALL || t === TILE.SILL || t === TILE.WALL || t === TILE.BREACH_WALL) {
        return { gx, gz, tile: t };
      }
    }
  }
  return null;
}

function findNearestTile(bot, arena, tileSet, maxDist = 18.0) {
  if (!arena?.grid?.length) return null;
  const h = arena.grid.length;
  const w = arena.grid[0]?.length ?? 0;
  const tx = Math.floor(bot.x);
  const tz = Math.floor(bot.z);
  const rad = Math.ceil(maxDist);
  let best = null;
  let bestD = maxDist;
  for (let gz = Math.max(1, tz - rad); gz <= Math.min(h - 2, tz + rad); gz += 1) {
    for (let gx = Math.max(1, tx - rad); gx <= Math.min(w - 2, tx + rad); gx += 1) {
      if (!tileSet.has(arena.grid[gz][gx])) continue;
      const d = dist2D(bot.x, bot.z, gx + 0.5, gz + 0.5);
      if (d < bestD) {
        bestD = d;
        best = { x: gx + 0.5, z: gz + 0.5, gx, gz, tile: arena.grid[gz][gx], dist: d };
      }
    }
  }
  return best;
}

export function createBotChipExecutors({ bus = defaultEventBus, rng = simRng } = {}) {
  let activeBus = bus;
  let activeRng = rng;
  let simTime = 0;
  let executedCounts = new Map();
  let lastRadioEmitAt = new Map();

  function recordExec(chipId) {
    executedCounts.set(chipId, (executedCounts.get(chipId) ?? 0) + 1);
  }

  function isReady(bot, key) {
    const map = bot._execCooldowns;
    if (!map) return true;
    return (map[key] ?? 0) <= simTime;
  }

  function setCooldown(bot, key, cdSec) {
    if (!bot._execCooldowns) bot._execCooldowns = {};
    bot._execCooldowns[key] = simTime + cdSec;
  }

  function emitRadio(bot, chipId, target, possession, cdSec = 6.0, extra = {}) {
    const key = `${bot.id}:${chipId}`;
    if ((lastRadioEmitAt.get(key) ?? -99) + cdSec > simTime) return false;
    lastRadioEmitAt.set(key, simTime);
    activeBus?.emit(CORE_EVENTS.COMMAND_QUICK_CHAT, {
      chipId,
      botId: bot.id,
      team: bot.team,
      x: target?.x ?? bot.x,
      z: target?.z ?? bot.z,
      ...extra,
    });
    if (chipId === 'F_DISTRESS_BEACON' || chipId === 'F_REQUEST') {
      possession?.triggerAlarmOffer?.(bot.ownerSlot ?? 0, bot, chipId);
    }
    recordExec(chipId);
    return true;
  }

  function execute(bot, intent, dt = 0, ctx = {}) {
    const res = {
      handledMove: false,
      moveGoal: null,
      speedMult: intent?.speedMult ?? 1.0,
      holdPosition: false,
      holdFire: false,
      allowFireOverride: false,
      radioEmitted: false,
      effectApplied: false,
    };
    if (!bot || !intent || bot.hp <= 0) return res;

    const cmd = intent.actionCmd;
    const allBots = ctx.bots ?? [];
    const arena = ctx.arena ?? null;
    const target = ctx.target ?? null;
    const itemsSystem = ctx.itemsSystem ?? null;
    const sapperSystem = ctx.sapperSystem ?? null;
    const wreckSystem = ctx.wreckSystem ?? null;
    const envSystem = ctx.environmentSystem ?? null;
    const possession = ctx.possessionController ?? null;
    const homeZone = ctx.homeZone ?? null;
    const onTileChanged = ctx.onTileChanged ?? null;

    // Reset transient cover state only when not actively running A_COVER / A_PEEK
    if (cmd !== 'A_COVER' && cmd !== 'A_PEEK') {
      if (bot._peekState) bot._peekState = null;
      bot.inCover = Boolean(findAdjacentCoverCell(bot, arena));
      bot.isCrouching = false;
    }

    switch (cmd) {
      case 'A_COVER': {
        const adj = findAdjacentCoverCell(bot, arena);
        if (adj) {
          bot.inCover = true;
          bot.isCrouching = true;
          res.holdPosition = true;
          res.handledMove = true;
          res.effectApplied = true;
          recordExec('A_COVER');
        } else if (intent.resolvedGoal) {
          bot.inCover = false;
          res.moveGoal = intent.resolvedGoal;
          res.handledMove = true;
          res.speedMult = 1.05;
        }
        return res;
      }

      case 'A_PEEK': {
        const adj = findAdjacentCoverCell(bot, arena);
        if (!adj) {
          if (intent.resolvedGoal) {
            res.moveGoal = intent.resolvedGoal;
            res.handledMove = true;
          }
          return res;
        }
        if (!bot._peekState) {
          bot._peekState = { phase: 'HIDE', timer: PEEK_CONFIG.cooldownSec * 0.4, side: activeRng.next() > 0.5 ? 1 : -1 };
        }
        const ps = bot._peekState;
        ps.timer -= dt;
        if (ps.timer <= 0) {
          if (ps.phase === 'HIDE') {
            ps.phase = 'PEEK';
            ps.timer = PEEK_CONFIG.durationSec;
          } else {
            ps.phase = 'HIDE';
            ps.timer = PEEK_CONFIG.cooldownSec;
            ps.side = -ps.side;
          }
        }
        if (ps.phase === 'HIDE') {
          bot.inCover = true;
          bot.isCrouching = true;
          res.holdPosition = true;
          res.holdFire = true;
          res.handledMove = true;
        } else {
          bot.inCover = false;
          bot.isCrouching = false;
          res.holdFire = false;
          res.allowFireOverride = true;
          if (target) {
            const dx = target.x - bot.x;
            const dz = target.z - bot.z;
            const d = Math.hypot(dx, dz) || 1;
            res.moveGoal = { x: bot.x + (-dz / d) * ps.side * 0.9, z: bot.z + (dx / d) * ps.side * 0.9 };
            res.handledMove = true;
            res.speedMult = 0.85;
          }
        }
        res.effectApplied = true;
        recordExec('A_PEEK');
        return res;
      }

      case 'A_INTERACT': {
        const pad = findNearestTile(bot, arena, new Set([TILE.PEDESTAL, TILE.SWITCH]), 22.0);
        if (!pad) return res;
        if (pad.dist > 2.2) {
          res.moveGoal = { x: pad.x, z: pad.z };
          res.handledMove = true;
          return res;
        }
        res.holdPosition = true;
        res.handledMove = true;
        const reqSec = TILE_PROPERTIES[pad.tile]?.interactSec ?? 2.0;
        bot._interactTimer = (bot._interactTimer ?? 0) + dt;
        if (bot._interactTimer >= reqSec) {
          bot._interactTimer = 0;
          activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'command_ack', x: pad.x, z: pad.z });
          res.effectApplied = true;
          recordExec('A_INTERACT');
        }
        return res;
      }

      case 'A_FLANK': {
        const goal = intent.resolvedGoal;
        if (!goal || !target) return res;
        const dGoal = dist2D(bot.x, bot.z, goal.x, goal.z);
        const tFwdX = -Math.sin(target.yaw ?? 0);
        const tFwdZ = -Math.cos(target.yaw ?? 0);
        const toBotX = bot.x - target.x;
        const toBotZ = bot.z - target.z;
        const tbLen = Math.hypot(toBotX, toBotZ) || 1;
        const dot = (toBotX * tFwdX + toBotZ * tFwdZ) / tbLen;
        const arrivedFlank = dGoal < 1.6 || dot <= Math.cos((45 * Math.PI) / 180);
        if (arrivedFlank) {
          bot._flankDone = true;
          res.holdPosition = true;
          res.allowFireOverride = true;
          res.handledMove = true;
          res.effectApplied = true;
          recordExec('A_FLANK');
        } else {
          bot._flankDone = false;
          res.moveGoal = goal;
          res.speedMult = 1.12;
          res.handledMove = true;
        }
        return res;
      }

      case 'A_MINE': {
        if (bot.chassisId === 'mine_dog' || !itemsSystem?.deployMine) return res;
        if (isReady(bot, 'A_MINE')) {
          const mineType = intent.params?.mineType ?? 'MINE_PROX';
          itemsSystem.deployMine(mineType, bot.x, bot.z, bot.team);
          setCooldown(bot, 'A_MINE', 12.0);
          res.effectApplied = true;
          recordExec('A_MINE');
        }
        return res;
      }

      case 'A_GRENADE': {
        if (!itemsSystem?.throwFragGrenade || !target) return res;
        const td = dist2D(bot.x, bot.z, target.x, target.z);
        if (td >= 4.0 && td <= 16.0 && isReady(bot, 'A_GRENADE')) {
          const dx = target.x - bot.x;
          const dz = target.z - bot.z;
          const len = Math.hypot(dx, dz) || 1;
          const prevFrag = bot.fragCount;
          bot.fragCount = Math.max(1, prevFrag ?? 1);
          itemsSystem.throwFragGrenade(bot, { x: dx / len, y: 0.32, z: dz / len }, Math.min(16, Math.max(8, td * 1.15)));
          bot.fragCount = prevFrag > 0 ? prevFrag - 1 : 0;
          setCooldown(bot, 'A_GRENADE', 10.0);
          res.effectApplied = true;
          recordExec('A_GRENADE');
        }
        return res;
      }

      case 'A_TAUNT': {
        if (isReady(bot, 'A_TAUNT')) {
          if (bot.chassisId === 'aegis' && !bot.aegisShieldBroken) {
            bot.aegisShieldActive = true;
          }
          for (const enemy of allBots) {
            if (!enemy || enemy.hp <= 0 || enemy.team === bot.team) continue;
            if (dist2D(bot.x, bot.z, enemy.x, enemy.z) <= 14.0) {
              enemy.tauntedById = bot.id;
              enemy.tauntTimer = 3.5;
            }
          }
          setCooldown(bot, 'A_TAUNT', 8.0);
          activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'command_ack', x: bot.x, z: bot.z });
          res.effectApplied = true;
          recordExec('A_TAUNT');
        }
        return res;
      }

      case 'A_SMOKE_COVER': {
        if (!itemsSystem?.spawnSmokeCloud) return res;
        if (isReady(bot, 'A_SMOKE_COVER')) {
          let sx = bot.x;
          let sz = bot.z;
          if (target) {
            const dx = target.x - bot.x;
            const dz = target.z - bot.z;
            const d = Math.hypot(dx, dz) || 1;
            const push = Math.min(5.0, d * 0.45);
            sx = bot.x + (dx / d) * push;
            sz = bot.z + (dz / d) * push;
          }
          itemsSystem.spawnSmokeCloud(sx, sz, SMOKE_CONFIG.radius, SMOKE_CONFIG.losBlockDurationSec);
          setCooldown(bot, 'A_SMOKE_COVER', 14.0);
          activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'smoke_deploy', x: sx, z: sz });
          res.effectApplied = true;
          recordExec('A_SMOKE_COVER');
        }
        return res;
      }

      case 'A_PLACE_MINE': {
        if (bot.chassisId !== 'mine_dog' || !itemsSystem?.deployMine) return res;
        const cap = CHASSIS_STATS.mine_dog?.bellyMineCapacity ?? 3;
        if (typeof bot.bellyMinesLeft !== 'number') bot.bellyMinesLeft = cap;
        if (bot._needsMineResupply || bot.bellyMinesLeft <= 0) {
          bot._needsMineResupply = true;
          const supplyPad = findNearestTile(bot, arena, new Set([TILE.RESUPPLY]), 30.0);
          const goalPos = supplyPad ?? (homeZone ? { x: homeZone.cx, z: homeZone.cz } : null);
          if (goalPos) {
            if (dist2D(bot.x, bot.z, goalPos.x, goalPos.z) <= 2.2) {
              bot.bellyMinesLeft = cap;
              bot._needsMineResupply = false;
              res.holdPosition = true;
              res.effectApplied = true;
              recordExec('A_PLACE_MINE');
            } else {
              res.moveGoal = { x: goalPos.x, z: goalPos.z };
              res.speedMult = 1.15;
            }
            res.handledMove = true;
          }
          return res;
        }
        if (isReady(bot, 'A_PLACE_MINE')) {
          const mineType = intent.params?.mineType ?? 'MINE_PROX';
          itemsSystem.deployMine(mineType, bot.x, bot.z, bot.team);
          bot.bellyMinesLeft -= 1;
          if (bot.bellyMinesLeft <= 0) bot._needsMineResupply = true;
          setCooldown(bot, 'A_PLACE_MINE', 3.5);
          res.effectApplied = true;
          recordExec('A_PLACE_MINE');
        }
        return res;
      }

      case 'A_TOW_OR_ESCORT': {
        let escort = null;
        let bestD = Infinity;
        for (const ally of allBots) {
          if (!ally || ally.id === bot.id || ally.team !== bot.team || ally.hp <= 0) continue;
          if (!VEHICLE_ESCORT_IDS.has(ally.chassisId)) continue;
          const d = dist2D(bot.x, bot.z, ally.x, ally.z);
          if (d < bestD) {
            bestD = d;
            escort = ally;
          }
        }
        if (!escort) return res;
        if (bestD > 3.2) {
          res.moveGoal = { x: escort.x, z: escort.z };
          res.speedMult = 1.1;
          res.handledMove = true;
        } else {
          res.holdPosition = true;
          res.handledMove = true;
        }
        if (bestD <= 4.5 && escort.maxHp > 0 && escort.hp / escort.maxHp < 0.80) {
          escort.hp = Math.min(escort.maxHp, escort.hp + 14 * dt);
          res.effectApplied = true;
          recordExec('A_TOW_OR_ESCORT');
        }
        return res;
      }

      case 'A_DOME_SHIELD': {
        if (!DOME_ALLOWED_IDS.has(bot.chassisId) || !itemsSystem?.deployDomeShield) return res;
        const activeDomes = itemsSystem.getActiveDomes?.() ?? [];
        const alreadyHasOwn = activeDomes.some((d) => d.ownerBotId === bot.id && d.active !== false && (d.remainingSec ?? 0) > 0);
        if (!alreadyHasOwn && isReady(bot, 'A_DOME_SHIELD')) {
          const w = envSystem?.getWeather?.() ?? 'CLEAR';
          itemsSystem.deployDomeShield(bot, bot.x, bot.z, {
            rainHeavy: w === 'RAIN_HEAVY',
            ionStorm: w === 'ION_STORM',
          });
          setCooldown(bot, 'A_DOME_SHIELD', 20.0);
          res.effectApplied = true;
          recordExec('A_DOME_SHIELD');
        }
        return res;
      }

      case 'A_BURROW': {
        if (bot.chassisId !== 'mole_sapper' || !sapperSystem?.startBurrow) return res;
        if (!bot.isBurrowed && (bot.burrowCastTimer ?? 0) <= 0) {
          const r = sapperSystem.startBurrow(bot, { overclocked: Boolean(intent.overclockBonus) });
          if (r?.ok) {
            res.effectApplied = true;
            recordExec('A_BURROW');
          }
        } else if (bot.isBurrowed && target && sapperSystem.stepBurrowMove) {
          const dx = target.x - bot.x;
          const dz = target.z - bot.z;
          sapperSystem.stepBurrowMove(bot, dx, dz, dt, 5.0);
          res.handledMove = true;
          res.effectApplied = true;
        }
        return res;
      }

      case 'A_PLANT_C4': {
        if (bot.chassisId !== 'mole_sapper' || !sapperSystem?.plantC4) return res;
        if (!target) return res;
        const d = dist2D(bot.x, bot.z, target.x, target.z);
        if (d > 3.6) {
          res.moveGoal = { x: target.x, z: target.z };
          res.speedMult = 1.15;
          res.handledMove = true;
          return res;
        }
        if (isReady(bot, 'A_PLANT_C4')) {
          const r = sapperSystem.plantC4(bot, target);
          if (r?.ok) {
            setCooldown(bot, 'A_PLANT_C4', 6.0);
            res.effectApplied = true;
            recordExec('A_PLANT_C4');
          }
        }
        return res;
      }

      case 'A_BURROW_MINE': {
        if (bot.chassisId !== 'mole_sapper' || !itemsSystem?.deployMine) return res;
        if (isReady(bot, 'A_BURROW_MINE')) {
          itemsSystem.deployMine('MINE_PROX', bot.x, bot.z, bot.team, { buried: true });
          setCooldown(bot, 'A_BURROW_MINE', 7.0);
          res.effectApplied = true;
          recordExec('A_BURROW_MINE');
        }
        return res;
      }

      case 'A_SAPPER_DETONATE': {
        if (bot.chassisId !== 'mole_sapper' || !sapperSystem?.getPlantedC4s) return res;
        const ownC4s = sapperSystem.getPlantedC4s().filter((c) => c.ownerBotId === bot.id && !c.defused && !c.detonated);
        for (const c4 of ownC4s) {
          const enemyNear = allBots.some((e) => e && e.hp > 0 && e.team !== bot.team && dist2D(e.x, e.z, c4.x, c4.z) <= 5.5);
          if (enemyNear) {
            c4.timerSec = Math.min(c4.timerSec, 0.01);
            res.effectApplied = true;
            recordExec('A_SAPPER_DETONATE');
          }
        }
        return res;
      }

      case 'A_GROUND_SLAM': {
        if (!SLAM_ALLOWED_IDS.has(bot.chassisId)) return res;
        if (isReady(bot, 'A_GROUND_SLAM')) {
          if (sapperSystem?.executeGroundSlam) {
            sapperSystem.executeGroundSlam(bot, allBots);
          } else {
            // Fallback when sapperSystem is not wired (matches executeGroundSlam 45 DMG & surfacing)
            for (const other of allBots) {
              if (!other || other.hp <= 0 || other.id === bot.id || other.team === bot.team) continue;
              const d = dist2D(bot.x, bot.z, other.x, other.z);
              if (d <= 6.0 && other.isBurrowed) {
                other.isBurrowed = false;
                other.stunTimer = Math.max(other.stunTimer ?? 0, 1.0);
              }
              if (d <= 5.0 && !other.godMode && !other.isBurrowed) {
                other.hp = Math.max(0, other.hp - 45);
                other.stunTimer = Math.max(other.stunTimer ?? 0, 1.2);
              }
            }
          }
          itemsSystem?.triggerProximityMinesByQuake?.();
          activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'breach_blast', x: bot.x, z: bot.z });
          setCooldown(bot, 'A_GROUND_SLAM', 12.0);
          res.effectApplied = true;
          recordExec('A_GROUND_SLAM');
        }
        return res;
      }

      case 'A_RECOVER_CORE': {
        if (!CORE_ALLOWED_IDS.has(bot.chassisId) || !wreckSystem?.getWrecks) return res;
        const wrecks = wreckSystem.getWrecks();
        let bestW = null;
        let bestD = 25.0;
        for (const w of wrecks) {
          if (!w || w.sunk || (w.coreRecovered && w.salvaged)) continue;
          const d = dist2D(bot.x, bot.z, w.x, w.z);
          if (d < bestD) {
            bestD = d;
            bestW = w;
          }
        }
        if (!bestW) return res;
        if (bestD > 3.8) {
          res.moveGoal = { x: bestW.x, z: bestW.z };
          res.handledMove = true;
          return res;
        }
        // Drop smoke if recently hit while recovering core
        const underFire = Number.isFinite(bot.lastHitAt) && (simTime - bot.lastHitAt) <= 2.0;
        if (underFire && itemsSystem?.spawnSmokeCloud && isReady(bot, 'A_RECOVER_SMOKE')) {
          itemsSystem.spawnSmokeCloud(bot.x, bot.z, SMOKE_CONFIG.radius, SMOKE_CONFIG.losBlockDurationSec);
          setCooldown(bot, 'A_RECOVER_SMOKE', 15.0);
        }
        res.holdPosition = true;
        res.handledMove = true;
        bot._coreRecoverAccum = (bot._coreRecoverAccum ?? 0) + dt;
        if (bot._coreRecoverAccum >= 3.0) {
          bot._coreRecoverAccum = 0;
          if (bestW.coreAvailable && !bestW.coreRecovered) {
            wreckSystem.recoverCore?.(bestW.id, bot);
          } else {
            wreckSystem.salvageWreck?.(bestW.id, bot, { mode: 'supply', bots: allBots, envSystem });
          }
          res.effectApplied = true;
          recordExec('A_RECOVER_CORE');
        }
        return res;
      }

      case 'A_TOW_ALLY': {
        if (!TOW_ALLOWED_IDS.has(bot.chassisId) || !wreckSystem?.attachTowCable) return res;
        let towed = null;
        let bestD = 25.0;
        for (const ally of allBots) {
          if (!ally || ally.id === bot.id || ally.team !== bot.team || ally.hp <= 0) continue;
          if (ally.maxHp > 0 && ally.hp / ally.maxHp < 0.15) {
            const d = dist2D(bot.x, bot.z, ally.x, ally.z);
            if (d < bestD) {
              bestD = d;
              towed = ally;
            }
          }
        }
        if (!towed) return res;
        if (bestD > 4.8) {
          res.moveGoal = { x: towed.x, z: towed.z };
          res.speedMult = 1.15;
          res.handledMove = true;
        } else {
          if (!bot.towCableActive) {
            wreckSystem.attachTowCable(bot, towed, 'bot');
          }
          if (homeZone) {
            res.moveGoal = { x: homeZone.cx, z: homeZone.cz };
            res.speedMult = 0.78;
            res.handledMove = true;
          }
          res.effectApplied = true;
          recordExec('A_TOW_ALLY');
        }
        return res;
      }

      case 'F_REPORT': {
        if (target && target.hp > 0) {
          target.markedTimer = Math.max(target.markedTimer ?? 0, 4.0);
        }
        res.radioEmitted = emitRadio(bot, 'F_REPORT', target, possession, 5.0, { targetId: target?.id ?? null });
        res.effectApplied = res.radioEmitted;
        return res;
      }

      case 'F_REQUEST': {
        res.radioEmitted = emitRadio(bot, 'F_REQUEST', bot, possession, 8.0);
        res.effectApplied = res.radioEmitted;
        return res;
      }

      case 'F_SYNC': {
        if (target && target.hp > 0) {
          for (const ally of allBots) {
            if (!ally || ally.id === bot.id || ally.team !== bot.team || ally.hp <= 0) continue;
            if (dist2D(bot.x, bot.z, ally.x, ally.z) <= 24.0) {
              ally.syncFocusTargetId = target.id;
            }
          }
        }
        res.radioEmitted = emitRadio(bot, 'F_SYNC', target, possession, 6.0, { targetId: target?.id ?? null });
        res.effectApplied = res.radioEmitted;
        return res;
      }

      case 'F_DISTRESS_BEACON': {
        res.radioEmitted = emitRadio(bot, 'F_DISTRESS_BEACON', bot, possession, 10.0, { hpRatio: bot.maxHp > 0 ? bot.hp / bot.maxHp : 0 });
        res.effectApplied = res.radioEmitted;
        return res;
      }

      case 'F_REQUEST_SUPPLY': {
        res.radioEmitted = emitRadio(bot, 'F_REQUEST_SUPPLY', bot, possession, 8.0, { ammoRatio: bot.ammoRatio ?? 0 });
        res.effectApplied = res.radioEmitted;
        return res;
      }

      default:
        return res;
    }
  }

  function init(ctx = {}) {
    if (ctx.eventBus) activeBus = ctx.eventBus;
    if (ctx.rng) activeRng = ctx.rng;
    simTime = 0;
    executedCounts.clear();
    lastRadioEmitAt.clear();
    return api;
  }

  function update(dt = 0) {
    if (Number.isFinite(dt) && dt > 0) simTime += dt;
  }

  function exportState() {
    return {
      simTime,
      executedCounts: Array.from(executedCounts.entries()),
      lastRadioEmitAt: Array.from(lastRadioEmitAt.entries()),
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (Number.isFinite(saved.simTime)) simTime = saved.simTime;
    executedCounts = new Map(Array.isArray(saved.executedCounts) ? saved.executedCounts : []);
    lastRadioEmitAt = new Map(Array.isArray(saved.lastRadioEmitAt) ? saved.lastRadioEmitAt : []);
  }

  function dispose() {
    executedCounts.clear();
    lastRadioEmitAt.clear();
    simTime = 0;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    execute,
    getExecutionCount: (chipId) => executedCounts.get(chipId) ?? 0,
    getAllCounts: () => Object.fromEntries(executedCounts.entries()),
    EXECUTOR_CHIP_IDS,
    DOME_SHIELD_CONFIG,
  };
  return api;
}

export const botChipExecutors = createBotChipExecutors();

export const init = (ctx) => botChipExecutors.init(ctx);
export const update = (dt, ctx) => botChipExecutors.update(dt, ctx);
export const exportState = () => botChipExecutors.exportState();
export const importState = (s) => botChipExecutors.importState(s);
export const dispose = () => botChipExecutors.dispose();

export default botChipExecutors;
