/**
 * TACTICAL WARFARE (v1.4-final) — Items, Loot Drops & Frag Grenade System (P1)
 * Source: docs/specs/01_SPEC_BALANCE_DATA.md §4 & 03_SPEC_GAMEPLAY_POSSESSION.md §1–§2
 * Covers 5 Basis-Items (MEDKIT, AMMO_BOX, SHIELD_WEAK, SHIELD_STRONG, FRAG_GRENADE),
 * UPLINK_BOOSTER buff, adaptive CRATE_LOOT_CONFIG drops, RESUPPLY pads, and Mule proximity refill.
 */

import { CORE_ITEMS, CRATE_LOOT_CONFIG } from '../config/balanceConfig.js';
import { getWeapon } from '../config/weaponsRegistry.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { TILE } from '../world/arenaRegistry.js';

export const P1_BASIS_ITEMS = Object.freeze([
  'MEDKIT',
  'AMMO_BOX',
  'SHIELD_WEAK',
  'SHIELD_STRONG',
  'FRAG_GRENADE',
]);

export function createItemsSystem({ bus = defaultEventBus } = {}) {
  let activeBus = bus;
  let drops = [];
  let activeGrenades = [];
  let dropSeq = 1;
  let resupplyCooldowns = new Map();
  let worldRenderer = null;
  let textureAtlas = null;
  let arena = null;
  let collectedCount = 0;

  function spawnDrop(itemId, x, z, amount = 1) {
    const drop = {
      id: `drop_${dropSeq++}`,
      itemId,
      x,
      z,
      amount,
      age: 0,
      collected: false,
    };
    drops.push(drop);
    return drop;
  }

  function getBotAmmoRatio(bot) {
    if (!bot?.weaponStates) return 1;
    let cur = 0;
    let max = 0;
    for (const [wId, st] of Object.entries(bot.weaponStates)) {
      const def = getWeapon(wId);
      if (!def || !Number.isFinite(def.maxReserve)) continue;
      cur += (st.mag ?? 0) + (st.reserve ?? 0);
      max += def.magSize + def.maxReserve;
    }
    return max > 0 ? cur / max : 1;
  }

  function spawnCrateLoot(x, z, openerBot = null, rng = Math.random) {
    const hpRatio = openerBot && openerBot.maxHp > 0 ? openerBot.hp / openerBot.maxHp : 1;
    const ammoRatio = getBotAmmoRatio(openerBot);
    const shieldHits = openerBot?.shieldHits ?? 0;

    let wAmmo = CRATE_LOOT_CONFIG.ammo.chance;
    if (ammoRatio < CRATE_LOOT_CONFIG.ammo.lowThreshold) {
      wAmmo *= CRATE_LOOT_CONFIG.ammo.lowMultiplier;
    }
    let wMed = CRATE_LOOT_CONFIG.medkit.chance;
    if (hpRatio < CRATE_LOOT_CONFIG.medkit.lowThreshold) {
      wMed *= CRATE_LOOT_CONFIG.medkit.lowMultiplier;
    }
    let wShield = CRATE_LOOT_CONFIG.shield.chance;
    if (shieldHits === 0) {
      wShield *= CRATE_LOOT_CONFIG.shield.zeroShieldMultiplier;
    }

    const total = wAmmo + wMed + wShield;
    const roll = rng() * total;
    let itemId = 'AMMO_BOX';
    if (roll < wAmmo) {
      itemId = 'AMMO_BOX';
    } else if (roll < wAmmo + wMed) {
      itemId = 'MEDKIT';
    } else {
      itemId = rng() < 0.35 ? 'SHIELD_STRONG' : 'SHIELD_WEAK';
    }

    return spawnDrop(itemId, x, z, 1);
  }

  function refillBotAmmo(bot, ratio = CORE_ITEMS.AMMO_BOX.reserveRatio) {
    if (!bot?.weaponStates) return false;
    let refilled = false;
    for (const [wId, st] of Object.entries(bot.weaponStates)) {
      const def = getWeapon(wId);
      if (!def || !Number.isFinite(def.maxReserve)) continue;
      const addReserve = Math.max(1, Math.ceil(def.maxReserve * ratio));
      const nextReserve = Math.min(def.maxReserve, (st.reserve ?? 0) + addReserve);
      if (nextReserve > (st.reserve ?? 0) || (st.mag ?? 0) < def.magSize) {
        st.reserve = nextReserve;
        if ((st.mag ?? 0) === 0 && st.reserve > 0) {
          const take = Math.min(def.magSize, st.reserve);
          st.mag = take;
          st.reserve -= take;
        }
        refilled = true;
      }
    }
    if (refilled && bot.usingEmergencyPistol && bot.activeWeaponId) {
      bot.usingEmergencyPistol = false;
    }
    return refilled;
  }

  function applyItemToBot(bot, itemId, amount = 1) {
    if (!bot || bot.hp <= 0) return { applied: false, reason: 'dead' };
    switch (itemId) {
      case 'MEDKIT': {
        if (bot.hp >= bot.maxHp) return { applied: false, reason: 'full_hp' };
        const heal = Math.round(bot.maxHp * CORE_ITEMS.MEDKIT.healRatio);
        bot.hp = Math.min(bot.maxHp, bot.hp + heal);
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'pickup_medkit' });
        return { applied: true, itemId, heal };
      }
      case 'AMMO_BOX': {
        const didRefill = refillBotAmmo(bot, CORE_ITEMS.AMMO_BOX.reserveRatio);
        if (!didRefill) return { applied: false, reason: 'full_ammo' };
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'pickup_ammo' });
        return { applied: true, itemId };
      }
      case 'SHIELD_WEAK': {
        const targetHits = CORE_ITEMS.SHIELD_WEAK.hits;
        if ((bot.shieldHits ?? 0) >= targetHits) {
          bot.shieldHits = Math.min(3, (bot.shieldHits ?? 0) + targetHits);
        } else {
          bot.shieldHits = targetHits;
        }
        bot.maxShieldHits = Math.max(bot.maxShieldHits ?? 1, bot.shieldHits);
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'pickup_shield' });
        return { applied: true, itemId, shieldHits: bot.shieldHits };
      }
      case 'SHIELD_STRONG': {
        bot.shieldHits = CORE_ITEMS.SHIELD_STRONG.hits;
        bot.maxShieldHits = CORE_ITEMS.SHIELD_STRONG.hits;
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'pickup_shield' });
        return { applied: true, itemId, shieldHits: bot.shieldHits };
      }
      case 'FRAG_GRENADE': {
        bot.fragCount = (bot.fragCount ?? 0) + amount;
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'pickup_item' });
        return { applied: true, itemId, fragCount: bot.fragCount };
      }
      case 'UPLINK_BOOSTER': {
        bot.uplinkBoosterTimer = Math.max(bot.uplinkBoosterTimer ?? 0, CORE_ITEMS.UPLINK_BOOSTER.durationSec);
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'pickup_item' });
        return { applied: true, itemId, durationSec: CORE_ITEMS.UPLINK_BOOSTER.durationSec };
      }
      default:
        return { applied: false, reason: 'unknown_item' };
    }
  }

  function throwFragGrenade(bot, dir = { x: 0, y: 0.25, z: -1 }, speed = 13.5) {
    if (!bot || (bot.fragCount ?? 0) <= 0) return null;
    bot.fragCount -= 1;
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const gren = {
      id: `frag_${dropSeq++}`,
      ownerId: bot.id,
      team: bot.team,
      x: bot.x + (dir.x / len) * 0.5,
      y: (bot.y ?? 0) + 1.35,
      z: bot.z + (dir.z / len) * 0.5,
      vx: (dir.x / len) * speed,
      vy: Math.max(3.6, (dir.y / len) * speed + 3.2),
      vz: (dir.z / len) * speed,
      fuse: 1.45,
      radius: CORE_ITEMS.FRAG_GRENADE.radius,
      damage: CORE_ITEMS.FRAG_GRENADE.damage,
    };
    activeGrenades.push(gren);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'weapon_switch' });
    return gren;
  }

  function detonateGrenade(gren, bots = [], onDamage = null, onTileChanged = null) {
    const { x, z, radius, damage, ownerId } = gren;
    // Destroy LOW_WALL and CRATE tiles inside blast radius
    if (arena?.grid) {
      const minX = Math.max(1, Math.floor(x - radius));
      const maxX = Math.min(arena.width - 2, Math.floor(x + radius));
      const minZ = Math.max(1, Math.floor(z - radius));
      const maxZ = Math.min(arena.height - 2, Math.floor(z + radius));
      for (let gz = minZ; gz <= maxZ; gz += 1) {
        for (let gx = minX; gx <= maxX; gx += 1) {
          const dist = Math.hypot(gx + 0.5 - x, gz + 0.5 - z);
          if (dist > radius) continue;
          const tile = arena.grid[gz][gx];
          if (tile === TILE.LOW_WALL || tile === TILE.CRATE) {
            arena.grid[gz][gx] = TILE.FLOOR;
            worldRenderer?.updateTile?.(gx, gz, TILE.FLOOR);
            onTileChanged?.(gx, gz, TILE.FLOOR, tile);
            if (tile === TILE.CRATE) {
              spawnCrateLoot(gx + 0.5, gz + 0.5);
            }
          }
        }
      }
    }

    // Scorch decal
    worldRenderer?.spawnDecal?.({ x, y: 0.02, z, nx: 0, ny: 1, nz: 0, color: '#140f0c', scale: 4.5 });
    worldRenderer?.spawnDebrisBurst?.({ x, y: 0.4, z, count: 16, color: '#ffab00', speed: 6.5, size: 1.2 });
    worldRenderer?.triggerScreenShake?.(0.26, 0.25);
    if (arena && textureAtlas) {
      textureAtlas.stampScorchDecal(x / arena.width, z / arena.height, radius / Math.max(arena.width, arena.height));
    }
    activeBus?.emit(CORE_EVENTS.COMBAT_SCORCH, { x, z, radius, source: 'FRAG_GRENADE' });
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'breach_blast' });

    const hits = [];
    for (const bot of bots) {
      if (!bot || bot.hp <= 0) continue;
      const d = Math.hypot(bot.x - x, bot.z - z);
      if (d > radius + (bot.radius ?? 0.5)) continue;
      const falloff = Math.max(0.35, 1 - d / (radius + 0.6));
      const dmg = Math.round(damage * falloff);
      hits.push({ botId: bot.id, damage: dmg, distance: d });
      onDamage?.(bot, dmg, ownerId, { x, y: 0.5, z }, 'FRAG_GRENADE');
    }
    return hits;
  }

  function init(ctx = {}) {
    if (ctx.eventBus) activeBus = ctx.eventBus;
    if (ctx.worldRenderer) worldRenderer = ctx.worldRenderer;
    if (ctx.textureAtlas) textureAtlas = ctx.textureAtlas;
    if (ctx.arena) arena = ctx.arena;
    drops = [];
    activeGrenades = [];
    resupplyCooldowns.clear();
    collectedCount = 0;

    // Seed sample Basis-Items in the arena if available
    if (arena?.startZone) {
      const { cx, cz } = arena.startZone;
      spawnDrop('AMMO_BOX', cx - 2.5, cz - 3.5);
      spawnDrop('MEDKIT', cx + 2.5, cz - 3.5);
      spawnDrop('SHIELD_WEAK', cx - 5.5, Math.max(4, cz - 8.5));
      spawnDrop('SHIELD_STRONG', cx + 5.5, Math.max(4, cz - 12.5));
      spawnDrop('FRAG_GRENADE', cx, Math.max(4, cz - 6.0), 2);
    }
    return api;
  }

  function update(dt = 0, ctx = {}) {
    if (ctx.arena) arena = ctx.arena;
    const bots = ctx.bots ?? [];
    const onDamage = ctx.onDamage ?? null;
    const onTileChanged = ctx.onTileChanged ?? null;

    // Update timers & resupply cooldowns
    for (const [k, v] of resupplyCooldowns.entries()) {
      const next = v - dt;
      if (next <= 0) resupplyCooldowns.delete(k);
      else resupplyCooldowns.set(k, next);
    }

    // Update flying frag grenades
    for (let i = activeGrenades.length - 1; i >= 0; i -= 1) {
      const g = activeGrenades[i];
      g.fuse -= dt;
      g.vy -= 14.0 * dt;
      const nx = g.x + g.vx * dt;
      const ny = g.y + g.vy * dt;
      const nz = g.z + g.vz * dt;
      const gx = Math.floor(nx);
      const gz = Math.floor(nz);
      if (arena?.grid && (gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width || arena.grid[gz][gx] === TILE.WALL)) {
        g.vx = -g.vx * 0.45;
        g.vz = -g.vz * 0.45;
      } else {
        g.x = nx;
        g.z = nz;
      }
      if (ny < 0.12) {
        g.y = 0.12;
        g.vy = -g.vy * 0.35;
        g.vx *= 0.65;
        g.vz *= 0.65;
      } else {
        g.y = ny;
      }
      if (g.fuse <= 0) {
        detonateGrenade(g, bots, onDamage, onTileChanged);
        activeGrenades.splice(i, 1);
      }
    }

    // Walk-over drop pickups & RESUPPLY pad check & Mule aura
    for (let i = 0; i < bots.length; i += 1) {
      const bot = bots[i];
      if (!bot || bot.hp <= 0) continue;
      if ((bot.uplinkBoosterTimer ?? 0) > 0) {
        bot.uplinkBoosterTimer = Math.max(0, bot.uplinkBoosterTimer - dt);
      }

      for (const drop of drops) {
        if (drop.collected) continue;
        drop.age += dt;
        const dist = Math.hypot(bot.x - drop.x, bot.z - drop.z);
        if (dist <= (bot.radius ?? 0.5) + 0.65) {
          const res = applyItemToBot(bot, drop.itemId, drop.amount);
          if (res.applied) {
            drop.collected = true;
            collectedCount += 1;
          }
        }
      }

      // TILE.RESUPPLY pad refill (every 4s per bot)
      if (arena?.grid) {
        const tx = Math.floor(bot.x);
        const tz = Math.floor(bot.z);
        if (tz >= 0 && tz < arena.height && tx >= 0 && tx < arena.width && arena.grid[tz][tx] === TILE.RESUPPLY) {
          const key = `pad_${bot.id}`;
          if (!resupplyCooldowns.has(key)) {
            if (refillBotAmmo(bot, 0.5)) {
              activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'resupply' });
              resupplyCooldowns.set(key, 4.0);
            }
          }
        }
      }

      // Mule-Bot proximity ally resupply aura (3.2m, every 5s)
      if (bot.chassisId === 'mule') {
        for (const ally of bots) {
          if (!ally || ally.hp <= 0 || ally.id === bot.id || ally.team !== bot.team) continue;
          if (Math.hypot(ally.x - bot.x, ally.z - bot.z) > 3.2) continue;
          const key = `mule_${ally.id}`;
          if (!resupplyCooldowns.has(key) && getBotAmmoRatio(ally) < 0.85) {
            if (refillBotAmmo(ally, 0.25)) {
              activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'resupply' });
              resupplyCooldowns.set(key, 5.0);
            }
          }
        }
      }
    }

    // Compact collected drops
    if (drops.length > 32) {
      drops = drops.filter((d) => !d.collected);
    }
  }

  function exportState() {
    return {
      drops: drops.filter((d) => !d.collected).map((d) => ({ ...d })),
      activeGrenades: activeGrenades.map((g) => ({ ...g })),
      collectedCount,
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    drops = Array.isArray(saved.drops) ? saved.drops.map((d) => ({ ...d })) : [];
    activeGrenades = Array.isArray(saved.activeGrenades) ? saved.activeGrenades.map((g) => ({ ...g })) : [];
    if (typeof saved.collectedCount === 'number') collectedCount = saved.collectedCount;
  }

  function dispose() {
    drops = [];
    activeGrenades = [];
    resupplyCooldowns.clear();
    worldRenderer = null;
    textureAtlas = null;
    arena = null;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    spawnDrop,
    spawnCrateLoot,
    applyItemToBot,
    refillBotAmmo,
    throwFragGrenade,
    detonateGrenade,
    getDrops: () => drops.filter((d) => !d.collected),
    getActiveGrenades: () => activeGrenades.slice(),
    P1_BASIS_ITEMS,
  };
  return api;
}

export const itemsSystem = createItemsSystem();

export const init = (ctx) => itemsSystem.init(ctx);
export const update = (dt, ctx) => itemsSystem.update(dt, ctx);
export const exportState = () => itemsSystem.exportState();
export const importState = (s) => itemsSystem.importState(s);
export const dispose = () => itemsSystem.dispose();

export default itemsSystem;
