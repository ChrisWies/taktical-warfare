/**
 * TACTICAL WARFARE (v1.4-final) — 3-Phase Wrecks, Cook-Off, Booby-Trap, Bulldozer & 3-Way Recovery (P2)
 * Source: docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md §6 & 01_SPEC_BALANCE_DATA.md §7
 */

import { CHASSIS_STATS, WRECK_DECAY_CONFIG } from '../config/balanceConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { simRandom } from '../core/rng.js';
import { TILE } from '../world/arenaRegistry.js';

const HEAVY_CHASSIS = new Set(['juggernaut', 'heavy_mortar_walker', 'light_apc', 'siege_tank', 'awacs_rover']);

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

export function createWreckSystem({ bus = defaultEventBus } = {}) {
  let activeBus = bus;
  let wrecks = [];
  let towLinks = new Map(); // tugBotId -> { targetId, targetType: 'wreck'|'bot', length: 2.5 }
  let wreckSeq = 1;

  function isHeavyUnit(bot) {
    const ch = CHASSIS_STATS[bot?.chassisId];
    return HEAVY_CHASSIS.has(bot?.chassisId) || ch?.unitClass === 'Vehicle' || ch?.unitClass === 'Heavy';
  }

  function createWreckFromBot(bot, { ammoRatio = 0, rng = simRandom } = {}) {
    if (!bot) return null;
    const heavy = isHeavyUnit(bot);
    const willCookOff =
      heavy &&
      ammoRatio >= WRECK_DECAY_CONFIG.heavy.highAmmoThreshold &&
      rng() < WRECK_DECAY_CONFIG.heavy.highAmmoBonus;

    const wreck = {
      id: `wreck_${wreckSeq++}`,
      sourceBotId: bot.id,
      chassisId: bot.chassisId,
      team: bot.team,
      x: bot.x,
      y: 0,
      z: bot.z,
      yaw: bot.yaw ?? 0,
      radius: bot.radius ?? 0.7,
      heavy,
      age: 0,
      phase: heavy ? 'COOK_OFF' : 'DEBRIS', // COOK_OFF -> BURNING -> SUNK (or DEBRIS -> SUNK)
      willCookOff,
      cookOffTriggered: false,
      fireRemainingSec: heavy ? WRECK_DECAY_CONFIG.heavy.fireDurationSec : 0,
      sinkAtSec: heavy ? WRECK_DECAY_CONFIG.heavy.sinkAfterSec : WRECK_DECAY_CONFIG.small.sinkAfterSec,
      boobyTrappedByTeam: null,
      boobyTrapTriggered: false,
      coreAvailable: true,
      coreRecovered: false,
      salvaged: false,
      sunk: false,
    };
    wrecks.push(wreck);
    return wreck;
  }

  function armBoobyTrap(wreckId, team) {
    const w = wrecks.find((item) => item.id === wreckId && !item.sunk);
    if (!w) return false;
    w.boobyTrappedByTeam = team;
    return true;
  }

  function triggerExplosion(x, z, radius, damage, bots, envSystem) {
    for (const bot of bots) {
      if (bot.hp > 0 && dist2D(bot.x, bot.z, x, z) <= radius && !bot.godMode) {
        const d = dist2D(bot.x, bot.z, x, z);
        const falloff = 1 - (d / radius) * 0.5;
        bot.hp = Math.max(0, bot.hp - Math.round(damage * falloff));
        bot.lastHitAt = bot.simTime ?? 0;
      }
    }
    envSystem?.stampExplosionScorch?.(x, z, radius * 0.6);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'ammo_rack_boom', x, z });
  }

  function salvageWreck(wreckId, bot, { mode = 'supply', hasMagnetMod = false, bots = [], envSystem = null } = {}) {
    const w = wrecks.find((item) => item.id === wreckId && !item.sunk);
    if (!w || !bot || bot.hp <= 0) return { ok: false, reason: 'invalid' };
    if (dist2D(bot.x, bot.z, w.x, w.z) > 6.0) return { ok: false, reason: 'too_far' };
    if (w.salvaged) return { ok: false, reason: 'already_salvaged' };

    const channelSec = hasMagnetMod ? 1.5 : 3.0;

    // Booby-trap check
    if (w.boobyTrappedByTeam && w.boobyTrappedByTeam !== bot.team && !w.boobyTrapTriggered) {
      w.boobyTrapTriggered = true;
      w.salvaged = true;
      triggerExplosion(w.x, w.z, 6.0, 120, bots, envSystem);
      return { ok: true, boobyTrapTriggered: true, damage: 120, channelSec };
    }

    w.salvaged = true;
    if (mode === 'scrap') {
      const scrap = hasMagnetMod ? 25 : 15;
      return { ok: true, mode: 'scrap', scrap, channelSec };
    }
    // Default: +50% Ammo & +25% HP
    const heal = Math.round(bot.maxHp * 0.25);
    bot.hp = Math.min(bot.maxHp, bot.hp + heal);
    return { ok: true, mode: 'supply', heal, ammoRatio: 0.5, channelSec };
  }

  function recoverCore(wreckId, carrierBot, { hasMagnetMod = false } = {}) {
    const w = wrecks.find((item) => item.id === wreckId && !item.sunk);
    if (!w || !carrierBot || carrierBot.hp <= 0) return { ok: false, reason: 'invalid' };
    if (!w.coreAvailable || w.coreRecovered) return { ok: false, reason: 'no_core' };
    if (dist2D(carrierBot.x, carrierBot.z, w.x, w.z) > 5.5) return { ok: false, reason: 'too_far' };

    w.coreAvailable = false;
    w.coreRecovered = true;
    carrierBot.carryingCoreWreckId = w.id;
    const channelSec = hasMagnetMod ? 1.5 : 3.0;
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'core_recovered', x: w.x, z: w.z });
    return { ok: true, wreckId: w.id, channelSec };
  }

  function deliverCore(carrierBot) {
    if (!carrierBot?.carryingCoreWreckId) return { ok: false };
    const wreckId = carrierBot.carryingCoreWreckId;
    carrierBot.carryingCoreWreckId = null;
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'core_delivered', x: carrierBot.x, z: carrierBot.z });
    return { ok: true, wreckId };
  }

  function attachTowCable(tugBot, target, targetType = 'wreck') {
    if (!tugBot || !target || tugBot.hp <= 0) return { ok: false, reason: 'invalid' };
    const allowedTugs = new Set(['light_apc', 'siege_tank', 'mule']);
    if (!allowedTugs.has(tugBot.chassisId)) return { ok: false, reason: 'unsupported_chassis' };
    if (dist2D(tugBot.x, tugBot.z, target.x, target.z) > 5.5) return { ok: false, reason: 'too_far' };

    towLinks.set(tugBot.id, { targetId: target.id, targetType, length: 2.2 });
    tugBot.isTowing = true;
    tugBot.sprintLocked = true;
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'tow_cable_latch', x: tugBot.x, z: tugBot.z });
    return { ok: true, tugId: tugBot.id, targetId: target.id };
  }

  function detachTowCable(tugBot) {
    if (!tugBot) return false;
    const existed = towLinks.delete(tugBot.id);
    tugBot.isTowing = false;
    tugBot.sprintLocked = false;
    return existed;
  }

  function pushWreckBulldozer(wreckId, dirX, dirZ, pusherBot, arena, stepDist = 0.6) {
    if (pusherBot?.chassisId !== 'siege_tank' && pusherBot?.chassisId !== 'juggernaut') return false;
    const w = wrecks.find((item) => item.id === wreckId && !item.sunk);
    if (!w) return false;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = w.x + (dirX / len) * stepDist;
    const nz = w.z + (dirZ / len) * stepDist;
    const gx = Math.floor(nx);
    const gz = Math.floor(nz);
    const tile = arena?.grid?.[gz]?.[gx];
    if (tile === TILE.WALL || tile === TILE.HIGH_WALL || tile === TILE.CORE_WALL) return false;
    w.x = nx;
    w.z = nz;
    return true;
  }

  function init(ctx = {}) {
    activeBus = ctx.bus ?? ctx.eventBus ?? defaultEventBus;
    wrecks = [];
    towLinks.clear();
  }

  function update(dt, ctx = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const bots = ctx.bots ?? [];
    const envSystem = ctx.environmentSystem ?? null;

    for (let i = wrecks.length - 1; i >= 0; i -= 1) {
      const w = wrecks[i];
      w.age += dt;

      if (w.heavy) {
        if (w.phase === 'COOK_OFF') {
          if (w.willCookOff && !w.cookOffTriggered && w.age >= 1.2) {
            w.cookOffTriggered = true;
            triggerExplosion(w.x, w.z, 6.0, 100, bots, envSystem);
          }
          if (w.age >= WRECK_DECAY_CONFIG.heavy.cookOffEndSec) {
            w.phase = 'BURNING';
          }
        }
        if (w.fireRemainingSec > 0) {
          w.fireRemainingSec = Math.max(0, w.fireRemainingSec - dt);
        }
      }

      if (w.age >= w.sinkAtSec) {
        w.phase = 'SUNK';
        w.sunk = true;
        wrecks.splice(i, 1);
      }
    }

    // Update active tow cables
    for (const [tugId, link] of towLinks.entries()) {
      const tug = bots.find((b) => b.id === tugId && b.hp > 0);
      if (!tug) {
        towLinks.delete(tugId);
        continue;
      }
      const target =
        link.targetType === 'wreck'
          ? wrecks.find((w) => w.id === link.targetId && !w.sunk)
          : bots.find((b) => b.id === link.targetId && b.hp > 0);
      if (!target) {
        detachTowCable(tug);
        continue;
      }
      const dx = target.x - tug.x;
      const dz = target.z - tug.z;
      const d = Math.hypot(dx, dz);
      if (d > link.length) {
        const pull = (d - link.length) * Math.min(1, dt * 8);
        target.x -= (dx / d) * pull;
        target.z -= (dz / d) * pull;
      }
    }
  }

  function exportState() {
    return {
      wrecks: wrecks.map((w) => ({ ...w })),
      towLinks: Array.from(towLinks.entries()),
    };
  }

  function importState(s) {
    if (!s || typeof s !== 'object') return;
    wrecks = Array.isArray(s.wrecks) ? s.wrecks.map((w) => ({ ...w })) : [];
    towLinks = new Map(Array.isArray(s.towLinks) ? s.towLinks : []);
  }

  function clearWrecks() {
    const count = wrecks.length;
    wrecks = [];
    towLinks.clear();
    return count;
  }

  function dispose() {
    wrecks = [];
    towLinks.clear();
  }

  return {
    init,
    update,
    exportState,
    importState,
    dispose,
    createWreckFromBot,
    armBoobyTrap,
    salvageWreck,
    recoverCore,
    deliverCore,
    attachTowCable,
    detachTowCable,
    pushWreckBulldozer,
    clearWrecks,
    getWrecks: () => wrecks.slice(),
    getTowLinks: () => Array.from(towLinks.entries()),
  };
}

export const wreckSystem = createWreckSystem();
