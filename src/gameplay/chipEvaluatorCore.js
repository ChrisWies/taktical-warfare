/**
 * TACTICAL WARFARE (v1.7-P1) — Pure Shared Chip Evaluator Core
 * Source: docs/specs/04_SPEC_CHIPS_AI_WORKER.md §1–§4
 * Lean imports only (chipsConfig, unitsConfig, weaponsRegistry) — zero UI/Audio/Three.js.
 * Guarantees 100% behavioral parity between botManager sync evaluation and aiWorker.js.
 */

import {
  CHIP_CATALOG,
  ENV_REFLEX_MODES,
  OVERCLOCK_SYNERGIES,
} from '../config/chipsConfig.js';
import {
  AIM_DELAY_BY_WEAPON,
  CHASSIS_STATS,
  ENGAGEMENT_RANGE_CONFIG,
  MORTAR_BALLISTICS_CONFIG,
  PERF_CONFIG,
} from '../config/unitsConfig.js';
import { getWeapon } from '../config/weaponsRegistry.js';

export const VEHICLE_CHASSIS_IDS = new Set([
  'light_apc',
  'siege_tank',
  'awacs_rover',
  'heavy_mortar_walker',
]);

const VEHICLE_CLASSES = new Set(['Vehicle', 'Fahrzeug', 'Panzer', 'Läufer']);

export function isVehicleChassis(chassisId) {
  if (VEHICLE_CHASSIS_IDS.has(chassisId)) return true;
  const cls = CHASSIS_STATS[chassisId]?.unitClass;
  return Boolean(cls && VEHICLE_CLASSES.has(cls));
}

// Class restrictions from 04_SPEC §2
export const CHIP_CLASS_RESTRICTIONS = Object.freeze({
  A_SHIELD: new Set(['aegis']),
  A_RESUPPLY_ALLY: new Set(['mule']),
  A_PLACE_MINE: new Set(['mine_dog']),
  A_OVERLOAD: new Set(['juggernaut']),
  A_BURROW: new Set(['mole_sapper']),
  A_PLANT_C4: new Set(['mole_sapper']),
  A_BURROW_MINE: new Set(['mole_sapper']),
  A_SAPPER_DETONATE: new Set(['mole_sapper']),
  A_GROUND_SLAM: new Set(['juggernaut', 'siege_tank']),
  A_RECOVER_CORE: new Set(['engi', 'mule']),
  A_TOW_ALLY: new Set(['light_apc', 'siege_tank', 'mule']),
});

export const CHIP_FORBIDDEN_CLASSES = Object.freeze({
  A_MINE: new Set(['mine_dog']),
});

export function isChipAllowedForChassis(chipId, chassisId) {
  if (CHIP_CLASS_RESTRICTIONS[chipId]) {
    return CHIP_CLASS_RESTRICTIONS[chipId].has(chassisId);
  }
  if (CHIP_FORBIDDEN_CLASSES[chipId]?.has(chassisId)) {
    return false;
  }
  return true;
}

export function collectBotChipIds(chips = []) {
  const chipIds = [];
  if (!Array.isArray(chips)) return chipIds;
  for (const c of chips) {
    if (c?.chipId) chipIds.push(c.chipId);
    if (Array.isArray(c?.conditions)) {
      for (const cid of c.conditions) {
        if (cid) chipIds.push(cid);
      }
    }
  }
  return chipIds;
}

export function checkOverclockSynergy(chipIds = []) {
  const set = new Set(chipIds);
  const synergies = OVERCLOCK_SYNERGIES.synergies ?? {};
  for (const [synId, syn] of Object.entries(synergies)) {
    if (syn.chips?.every((req) => set.has(req))) {
      return { active: true, synergyId: synId, bonus: OVERCLOCK_SYNERGIES.specializationBonus ?? 0.1 };
    }
  }
  return { active: false, synergyId: null, bonus: 0 };
}

export function getWeaponAimDelay(weaponId) {
  if (!weaponId) return AIM_DELAY_BY_WEAPON.default;
  const key = String(weaponId).toLowerCase();
  if (key in AIM_DELAY_BY_WEAPON) return AIM_DELAY_BY_WEAPON[key];
  if (key.includes('sniper')) return AIM_DELAY_BY_WEAPON.sniper;
  if (key.includes('railgun')) return AIM_DELAY_BY_WEAPON.railgun;
  if (key.includes('mg') && !key.includes('smg')) return AIM_DELAY_BY_WEAPON.mg;
  if (key.includes('smg')) return AIM_DELAY_BY_WEAPON.smg;
  return AIM_DELAY_BY_WEAPON.default;
}

export function formatActiveChipLabel(intent) {
  const condPrefix = intent.conditions?.length ? `${intent.conditions[0]} → ` : '';
  return `P${intent.prio}: ${condPrefix}${intent.chipFiredId}`;
}

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function clampGoal(x, z, arenaMeta = null) {
  const w = arenaMeta?.width ?? 40;
  const h = arenaMeta?.height ?? 40;
  return {
    x: Math.max(1.5, Math.min(w - 1.5, x)),
    z: Math.max(1.5, Math.min(h - 1.5, z)),
  };
}

// =============================================================================
// 62-CHIP EVALUATOR (Prio 5 -> 1, Prio 4.5 Override, 0.6s Hysteresis)
// =============================================================================

export function evaluateCondition(condId, unit, sensorCtx, condParams = null) {
  switch (condId) {
    case 'C_HP_BELOW': {
      const pct = Number(condParams?.thresholdPct);
      const threshold = Number.isFinite(pct) && pct > 0 ? pct / 100 : 0.35;
      return unit.hpRatio < threshold;
    }
    case 'C_HP_ABOVE': {
      const pct = Number(condParams?.thresholdPct);
      const threshold = Number.isFinite(pct) && pct > 0 ? pct / 100 : 0.7;
      return unit.hpRatio >= threshold;
    }
    case 'C_NO_LOS':
      return !sensorCtx.hasLos;
    case 'C_HAS_LOS':
      return sensorCtx.hasLos;
    case 'C_ENEMY_NEAR': {
      const rangeM = Number(condParams?.rangeM);
      const maxRange = Number.isFinite(rangeM) && rangeM > 0 ? rangeM : 15.0;
      return sensorCtx.nearestEnemyDist <= maxRange;
    }
    case 'C_NO_ENEMY': {
      const rangeM = Number(condParams?.rangeM);
      const minRange = Number.isFinite(rangeM) && rangeM > 0 ? rangeM : 25.0;
      return sensorCtx.nearestEnemyDist > minRange;
    }
    case 'C_AMMO_LOW': {
      const pct = Number(condParams?.thresholdPct);
      const threshold = Number.isFinite(pct) && pct > 0 ? pct / 100 : 0.25;
      return unit.ammoRatio > 0 && unit.ammoRatio <= threshold;
    }
    case 'C_AMMO_EMPTY':
      return unit.ammoRatio <= 0;
    case 'C_TARGET_MARKED':
      return Boolean(sensorCtx.hasMarkedTarget);
    case 'C_ALLY_DOWN':
      return Boolean(sensorCtx.allyDownNear);
    case 'C_IN_COVER':
      return Boolean(sensorCtx.inCover);
    case 'C_UNDER_FIRE': {
      const win = Number(condParams?.windowSec);
      const maxWin = Number.isFinite(win) && win > 0 ? win : 2.0;
      return (sensorCtx.timeSinceHit ?? 99) <= maxWin;
    }
    case 'C_SHIELD_ACTIVE':
      return Boolean(unit.shieldActive || sensorCtx.nearDomeShield);
    case 'C_LOW_VISIBILITY': {
      const maxSight = Number(condParams?.maxSightM);
      const limit = Number.isFinite(maxSight) && maxSight > 0 ? maxSight : 25.0;
      return (unit.sightRange ?? 20) < limit;
    }
    case 'C_UNDERGROUND_NEAR': {
      if (!sensorCtx.undergroundNear) return false;
      if (sensorCtx.nearestUndergroundDist === undefined) return true;
      const rangeM = Number(condParams?.rangeM);
      const maxRange = Number.isFinite(rangeM) && rangeM > 0 ? rangeM : 15.0;
      return sensorCtx.nearestUndergroundDist <= maxRange;
    }
    default:
      return true;
  }
}

export function evaluateUnitChips(unit, sensorCtx, nowSec = 0) {
  const chips = Array.isArray(unit.chips) ? unit.chips : [];
  const activeChips = [];
  const sensorsByPrio = new Map();

  // Collect regular chips + optional Prio 4.5 Live-Chip-Override
  for (let i = 0; i < chips.length; i += 1) {
    const c = chips[i];
    if (!c || c.disabled) continue;
    // [ACE-RESERVE-SLOT] disabled for rank < 3 or mirrored league
    if (c.isAceReserve && ((unit.rank ?? 0) < 3 || unit.leagueMirrored)) continue;
    const def = CHIP_CATALOG[c.chipId];
    if (!def) continue;
    const prio = Number(c.prio ?? def.defaultPrio ?? 1);
    if (def.category === 'SENSOR') {
      if (!sensorsByPrio.has(prio)) sensorsByPrio.set(prio, []);
      sensorsByPrio.get(prio).push({ chipId: c.chipId, params: c.params ?? {} });
    } else if (def.category === 'AKTION' || def.category === 'FUNK') {
      activeChips.push({
        idx: i,
        chipId: c.chipId,
        prio,
        conditions: Array.isArray(c.conditions) ? c.conditions : [],
        params: c.params ?? {},
        condParams: c.condParams ?? {},
      });
    }
  }

  if (unit.overrideChipSlot && (unit.overrideExpiresAt ?? 0) > nowSec) {
    activeChips.push({
      idx: -1,
      chipId: unit.overrideChipSlot.chipId,
      prio: 4.5,
      conditions: unit.overrideChipSlot.conditions ?? [],
      params: unit.overrideChipSlot.params ?? {},
      condParams: unit.overrideChipSlot.condParams ?? {},
      isOverride: true,
    });
  }

  // Sort strictly Prio 5 -> 1 (4.5 sits between 5 and 4)
  activeChips.sort((a, b) => b.prio - a.prio);

  // Hysteresis check (0.6s) unless Prio 5 emergency or broken A_SHIELD
  const lastIsBrokenShield = unit.lastFiredChipId === 'A_SHIELD'
    && (unit.aegisShieldBroken || (Number.isFinite(unit.aegisShieldHp) && unit.aegisShieldHp <= 0));
  const inHysteresis =
    unit.lastFiredChipId &&
    !lastIsBrokenShield &&
    nowSec - (unit.lastChipSwitchAt ?? -10) < PERF_CONFIG.hysteresisSec;

  let chosen = null;
  let errCode = 'OK';

  for (const slot of activeChips) {
    if (!isChipAllowedForChassis(slot.chipId, unit.chassisId)) {
      continue;
    }
    if (
      slot.chipId === 'A_SHIELD'
      && (unit.aegisShieldBroken || (Number.isFinite(unit.aegisShieldHp) && unit.aegisShieldHp <= 0))
    ) {
      continue;
    }
    const condsOk = slot.conditions.every((condId) =>
      evaluateCondition(condId, unit, sensorCtx, slot.condParams?.[condId] ?? null),
    );
    if (!condsOk) continue;

    if (inHysteresis && slot.prio < 5 && slot.chipId !== unit.lastFiredChipId) {
      // Keep previous state during 0.6s hysteresis window
      const prevSlot = activeChips.find((s) => s.chipId === unit.lastFiredChipId);
      chosen = {
        chipId: unit.lastFiredChipId,
        idx: unit.lastFiredChipIdx ?? 0,
        prio: slot.prio,
        params: prevSlot?.params ?? {},
        conditions: prevSlot?.conditions ?? [],
        hysteresisHold: true,
      };
      break;
    }

    chosen = slot;
    break;
  }

  if (!chosen) {
    // Default fallback intent based on ROE / visibility
    if (sensorCtx.hasLos && sensorCtx.nearestEnemyId) {
      chosen = { chipId: 'A_FIRE', idx: -2, prio: 1, params: {}, conditions: [] };
    } else {
      chosen = { chipId: 'A_MOVE', idx: -2, prio: 1, params: {}, conditions: [] };
    }
    errCode = activeChips.length > 0 ? '?' : 'OK';
  }

  return {
    unitId: unit.id,
    chipFiredId: chosen.chipId,
    chipFiredIdx: chosen.idx,
    prio: chosen.prio,
    chipErrCode: errCode,
    targetId: sensorCtx.nearestEnemyId ?? null,
    fireMode: unit.roe === 'SPERRFEUER' ? 'SUPPRESS' : 'BURST',
    actionCmd: chosen.chipId,
    radioEvent: chosen.chipId.startsWith('F_') ? chosen.chipId : null,
    params: chosen.params ?? {},
    conditions: chosen.conditions ?? [],
    rowSensors: sensorsByPrio.get(chosen.prio) ?? [],
    rangeOverride: Boolean(chosen.params?.rangeOverride || chosen.rangeOverride),
    isFallback: chosen.idx === -2,
  };
}

export function resolveWeaponEffectiveRanges(unit, wDef) {
  const baseOpt = wDef?.optimalRange ?? 16;
  const baseMax = wDef?.maxRange ?? baseOpt;
  const isDeployed = Boolean(unit?.deployed || unit?.stance === 'HALTEN');
  if (isDeployed && (wDef?.maxRangeDeploy || wDef?.deploy?.rangeMultiplier)) {
    const maxRange = wDef.maxRangeDeploy ?? baseMax * (wDef.deploy.rangeMultiplier ?? 1);
    const optimalRange = wDef.deployOptimalRange ?? baseOpt * (wDef.deploy?.rangeMultiplier ?? 1);
    return { isDeployed: true, optimalRange, maxRange };
  }
  return { isDeployed: false, optimalRange: baseOpt, maxRange: baseMax };
}

function clampNumber(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function resolveEngagementRange(unit, wDef = null, rowSensors = []) {
  const def = wDef ?? (unit?.activeWeaponId ? getWeapon(unit.activeWeaponId) : null);
  const { optimalRange, maxRange } = resolveWeaponEffectiveRanges(unit, def);
  const hyst = ENGAGEMENT_RANGE_CONFIG.hysteresisM ?? 2.5;
  const deadbandHalfM = ENGAGEMENT_RANGE_CONFIG.deadbandHalfM ?? 1.5;
  const profiles = ENGAGEMENT_RANGE_CONFIG.profiles;
  const cid = unit?.chassisId ?? 'hunter';

  if (def?.id === 'CLUB' || def?.slot === 'Melee') {
    return {
      profile: 'melee',
      minDist: 0,
      stopDist: 2.0,
      resumeDist: 2.5,
      deadbandHalfM: 0,
      ringMin: 0,
      ringMax: 2.5,
    };
  }

  const profileKey = (cid === 'juggernaut' && def?.id === 'FLAMETHROWER')
    ? 'heavy_assault_flamer'
    : (ENGAGEMENT_RANGE_CONFIG.chassisProfileMap[cid] ?? 'standard');
  const p = profiles[profileKey] ?? profiles.standard;

  let minDist = 0;
  let stopDist = 8.0;
  let resumeDist = stopDist + hyst;

  if (profileKey === 'mortar' || def?.indirectArc) {
    const minR = def?.minRange ?? 6.0;
    minDist = minR + (p.minOffsetM ?? 2.0);
    stopDist = Math.max(minDist + 4.0, maxRange - (p.maxOffsetM ?? 3.0));
    resumeDist = Math.max(stopDist + hyst, maxRange - 0.5);
  } else if (profileKey === 'sniper') {
    stopDist = clampNumber(maxRange * p.stopFrac, p.minStopM, p.maxStopM);
    resumeDist = Math.max(stopDist + hyst, maxRange * p.resumeFrac);
  } else if (profileKey === 'shield_front') {
    stopDist = Math.min(maxRange, clampNumber(maxRange * p.stopFrac, p.minStopM, p.maxStopM));
    resumeDist = Math.max(stopDist + hyst, p.resumeM);
  } else if (profileKey === 'heavy_assault') {
    stopDist = Math.min(maxRange, clampNumber(maxRange * p.stopFrac, p.minStopM, p.maxStopM));
    resumeDist = Math.max(stopDist + hyst, p.resumeM);
  } else if (profileKey === 'heavy_assault_flamer') {
    stopDist = Math.min(maxRange, clampNumber(maxRange * 0.78, p.minStopM, p.maxStopM));
    resumeDist = Math.max(stopDist + 1.5, p.resumeM);
  } else if (profileKey === 'tank') {
    stopDist = Math.min(maxRange, clampNumber(maxRange * p.stopFrac, p.minStopM, p.maxStopM));
    resumeDist = Math.max(stopDist + hyst, maxRange * p.resumeFrac);
  } else if (profileKey === 'drone') {
    const minFloor = Math.min(p.minStopM, maxRange * p.stopFrac);
    stopDist = Math.min(maxRange, clampNumber(maxRange * p.stopFrac, minFloor, p.maxStopM));
    resumeDist = Math.min(maxRange, Math.max(stopDist + hyst, maxRange * p.resumeFrac));
  } else if (profileKey === 'melee_specialist') {
    const rawClose = (unit?.radius ?? 0.5) + 0.5 + 1.0 + 2.5;
    stopDist = clampNumber(rawClose, p.minStopM, p.maxStopM);
    resumeDist = Math.max(stopDist + 1.5, p.resumeM);
  } else {
    stopDist = Math.min(maxRange, Math.max(p.minStopM, maxRange * p.stopFrac));
    resumeDist = Math.max(stopDist + hyst, maxRange * p.resumeFrac);
  }

  const hasOptSensor = Array.isArray(rowSensors) && rowSensors.some((s) => (s?.chipId ?? s) === 'S_OPTIMAL_RANGE');
  if (hasOptSensor) {
    if (profileKey === 'mortar' || def?.indirectArc) {
      stopDist = Math.max(minDist + 2.0, Math.min(optimalRange * 0.95, maxRange - (p.maxOffsetM ?? 3.0)));
      resumeDist = Math.max(stopDist + hyst, optimalRange * 1.02);
    } else {
      stopDist = Math.min(maxRange, Math.max(minDist, optimalRange * 0.85));
      resumeDist = Math.min(maxRange, Math.max(stopDist + 1.5, optimalRange * 0.98));
    }
  }

  const isFlamer = def?.id === 'FLAMETHROWER';
  const rawMin = def?.minRange ?? 0;
  const ringMin = isFlamer ? 0 : Math.min(maxRange, rawMin + (ENGAGEMENT_RANGE_CONFIG.ringMinMarginM ?? 1.5));
  const ringMax = isFlamer ? maxRange : Math.max(ringMin, maxRange - (ENGAGEMENT_RANGE_CONFIG.ringMaxMarginM ?? 1.5));

  return {
    profile: profileKey,
    minDist,
    stopDist,
    resumeDist,
    deadbandHalfM: isFlamer ? 0 : deadbandHalfM,
    ringMin,
    ringMax,
  };
}

export function resolveActionGoal(unit, intent, sensorCtx, arenaMeta = null) {
  const cmd = intent.actionCmd;
  const params = intent.params ?? {};
  const hasEnemy = sensorCtx.nearestEnemyX !== undefined && sensorCtx.nearestEnemyZ !== undefined;
  const enemyPos = hasEnemy ? { x: sensorCtx.nearestEnemyX, z: sensorCtx.nearestEnemyZ } : null;
  const rangeOverride = Boolean(intent.rangeOverride || params.rangeOverride);

  // K4 Search & Secure (C_NO_ENEMY): route to wreck / loot / objective when no enemy is present
  if (!enemyPos && Array.isArray(intent.conditions) && intent.conditions.includes('C_NO_ENEMY')) {
    const securePos = sensorCtx.nearestWreckPos ?? sensorCtx.nearestLootPos ?? sensorCtx.objectivePos ?? null;
    if (securePos && dist2D(unit.x, unit.z, securePos.x, securePos.z) > 1.8) {
      return { hold: false, speedMult: 1.0, goal: clampGoal(securePos.x, securePos.z, arenaMeta) };
    }
  }

  if (cmd === 'A_WAIT') {
    return { hold: true, speedMult: 0, goal: null };
  }

  if (cmd === 'A_RETREAT') {
    if ((unit.team === 'TEAM_BLUE' || unit.ownerSlot === 0) && arenaMeta?.startZone) {
      return { hold: false, speedMult: 1.15, goal: clampGoal(arenaMeta.startZone.cx, arenaMeta.startZone.cz, arenaMeta) };
    }
    if (
      unit.team === 'TEAM_RED'
      && arenaMeta?.enemyHomeZone
      && arenaMeta.enemyHomeZone.active !== false
      && Number.isFinite(arenaMeta.enemyHomeZone.cx)
      && Number.isFinite(arenaMeta.enemyHomeZone.cz)
    ) {
      return { hold: false, speedMult: 1.15, goal: clampGoal(arenaMeta.enemyHomeZone.cx, arenaMeta.enemyHomeZone.cz, arenaMeta) };
    }
    if (enemyPos) {
      const distM = Number(params.distM) || 8;
      const dx = unit.x - enemyPos.x;
      const dz = unit.z - enemyPos.z;
      const d = Math.hypot(dx, dz) || 1;
      return { hold: false, speedMult: 1.15, goal: clampGoal(unit.x + (dx / d) * distM, unit.z + (dz / d) * distM, arenaMeta) };
    }
    return { hold: true, speedMult: 1.0, goal: null };
  }

  if (cmd === 'A_FLANK' && enemyPos) {
    const sign = params.side === 'rechts' ? 1 : -1;
    const distM = Number(params.distM) || 10;
    const dx = enemyPos.x - unit.x;
    const dz = enemyPos.z - unit.z;
    const d = Math.hypot(dx, dz) || 1;
    const px = -dz / d;
    const pz = dx / d;
    return {
      hold: false,
      speedMult: 1.12,
      goal: clampGoal(enemyPos.x + px * sign * distM, enemyPos.z + pz * sign * distM, arenaMeta),
    };
  }

  if (cmd === 'A_COVER' || cmd === 'A_PEEK') {
    if (sensorCtx.inCover) return { hold: true, speedMult: 1.0, goal: null };
    if (sensorCtx.nearestCoverPos) return { hold: false, speedMult: 1.05, goal: sensorCtx.nearestCoverPos };
    if ((unit.team === 'TEAM_BLUE' || unit.ownerSlot === 0) && arenaMeta?.startZone) {
      return { hold: false, speedMult: 1.05, goal: clampGoal(arenaMeta.startZone.cx, arenaMeta.startZone.cz, arenaMeta) };
    }
    if (unit.team === 'TEAM_RED' && arenaMeta?.enemyHomeZone && arenaMeta.enemyHomeZone.active !== false) {
      return { hold: false, speedMult: 1.05, goal: clampGoal(arenaMeta.enemyHomeZone.cx, arenaMeta.enemyHomeZone.cz, arenaMeta) };
    }
    return { hold: true, speedMult: 1.0, goal: null };
  }

  if (cmd === 'A_HEAL' || cmd === 'A_TOW_OR_ESCORT' || cmd === 'A_TOW_ALLY') {
    const ally = sensorCtx.nearestHurtAlly;
    if (ally) {
      const stopDist = (unit.radius ?? 0.6) + (ally.radius ?? 0.6) + 1.5;
      if (ally.dist > stopDist) {
        return { hold: false, speedMult: 1.05, goal: { x: ally.x, z: ally.z } };
      }
      return { hold: true, speedMult: 1.0, goal: null };
    }
    // No hurt ally needs help: fall through to combat/advance logic instead of idling in Homezone
  }

  if (cmd === 'A_RESUPPLY_ALLY') {
    const ally = sensorCtx.nearestLowAmmoAlly;
    if (ally) {
      const stopDist = (unit.radius ?? 0.6) + (ally.radius ?? 0.6) + 1.5;
      if (ally.dist > stopDist) {
        return { hold: false, speedMult: 1.05, goal: { x: ally.x, z: ally.z } };
      }
      return { hold: true, speedMult: 1.0, goal: null };
    }
    // No low-ammo ally needs resupply: fall through to combat/advance logic
  }

  if (cmd === 'A_INTERACT' || cmd === 'A_RECOVER_CORE') {
    const targetPos = cmd === 'A_RECOVER_CORE' ? (sensorCtx.nearestWreckPos ?? sensorCtx.objectivePos) : sensorCtx.objectivePos;
    if (targetPos && dist2D(unit.x, unit.z, targetPos.x, targetPos.z) > 1.8) {
      return { hold: false, speedMult: 1.0, goal: targetPos };
    }
    return { hold: true, speedMult: 1.0, goal: null };
  }

  if (unit.goal) {
    return { hold: false, speedMult: 1.0, goal: unit.goal };
  }

  if (cmd === 'A_FIRE' && enemyPos) {
    const wDef = unit.activeWeaponId ? getWeapon(unit.activeWeaponId) : null;
    const { maxRange } = resolveWeaponEffectiveRanges(unit, wDef);
    const { stopDist, resumeDist, deadbandHalfM } = resolveEngagementRange(unit, wDef, intent.rowSensors);
    if (sensorCtx.nearestEnemyDist > maxRange) {
      return { hold: false, speedMult: 1.0, goal: enemyPos, outOfMaxRange: true, holdingEngagementRange: false };
    }
    if (rangeOverride) {
      return { hold: false, speedMult: 1.0, goal: enemyPos, holdingEngagementRange: false };
    }
    if (wDef?.indirectArc) {
      if (sensorCtx.mortarArcBlocked === true) {
        return { hold: false, speedMult: 1.0, goal: enemyPos, holdingEngagementRange: false };
      }
      const holdDist = unit.holdingEngagementRange ? Math.max(resumeDist, stopDist + deadbandHalfM) : stopDist;
      if (sensorCtx.nearestEnemyDist <= holdDist) {
        return { hold: true, speedMult: 1.0, goal: null, holdingEngagementRange: true };
      }
      return { hold: false, speedMult: 1.0, goal: enemyPos, holdingEngagementRange: false };
    }
    if (sensorCtx.hasLos && sensorCtx.hasClearFireLine !== false) {
      const holdDist = unit.holdingEngagementRange ? Math.max(resumeDist, stopDist + deadbandHalfM) : stopDist;
      if (sensorCtx.nearestEnemyDist <= holdDist) {
        return { hold: true, speedMult: 1.0, goal: null, holdingEngagementRange: true };
      }
    }
    return { hold: false, speedMult: 1.0, goal: enemyPos, holdingEngagementRange: false };
  }

  // A_MOVE / A_TAUNT / A_SHIELD / A_OVERLOAD / F_* / default (#29: role-based engagement range holding)
  const tempo = params.tempo;
  const speedMult = tempo === 'Vorsichtig' ? 0.72 : tempo === 'Sprint' ? 1.28 : 1.0;
  const hasObjectiveSensor = Boolean(intent.rowSensors?.some((s) => s.chipId === 'S_OBJECTIVE'));
  const distToObj = sensorCtx.objectivePos
    ? dist2D(unit.x, unit.z, sensorCtx.objectivePos.x, sensorCtx.objectivePos.z)
    : Infinity;

  if (hasObjectiveSensor && sensorCtx.objectivePos && distToObj > 6.0 && (!enemyPos || sensorCtx.nearestEnemyDist >= 32)) {
    return { hold: false, speedMult, goal: sensorCtx.objectivePos, holdingEngagementRange: false };
  }
  if (!rangeOverride && enemyPos && sensorCtx.hasLos && sensorCtx.hasClearFireLine !== false) {
    const wDef = unit.activeWeaponId ? getWeapon(unit.activeWeaponId) : null;
    const { stopDist, resumeDist, deadbandHalfM } = resolveEngagementRange(unit, wDef, intent.rowSensors);
    const engageDist = unit.holdingEngagementRange ? Math.max(resumeDist, stopDist + deadbandHalfM) : stopDist;
    if (sensorCtx.nearestEnemyDist <= engageDist) {
      return { hold: true, speedMult, goal: null, holdingEngagementRange: true };
    }
  }

  if (enemyPos) {
    return { hold: false, speedMult, goal: enemyPos, holdingEngagementRange: false };
  }
  if (sensorCtx.objectivePos && distToObj > 2.5) {
    return { hold: false, speedMult, goal: sensorCtx.objectivePos, holdingEngagementRange: false };
  }
  return { hold: true, speedMult, goal: null, holdingEngagementRange: false };
}

export function computeLeadTargetPos(unit, target, weaponDef) {
  if (!unit || !target) return null;
  const tx = target.x ?? target.pos?.x ?? 0;
  const ty = target.y ?? target.pos?.y ?? 0;
  const tz = target.z ?? target.pos?.z ?? 0;
  if (!weaponDef?.leadTarget) {
    return { x: tx, y: ty, z: tz };
  }
  const isDeployed = Boolean(unit.deployed || unit.stance === 'HALTEN');
  const baseSpeed = weaponDef.projectile?.speed || 18;
  const speedMult = (isDeployed && weaponDef.deploy?.speedMultiplier) ? weaponDef.deploy.speedMultiplier : 1.0;
  const effSpeed = Math.max(0.1, baseSpeed * speedMult);
  const dist = Math.hypot(tx - (unit.x ?? 0), tz - (unit.z ?? 0));
  const minFlight = weaponDef.minFlightSec ?? MORTAR_BALLISTICS_CONFIG.minFlightSecDefault;
  const flightTime = Math.max(minFlight, dist / effSpeed);
  const vx = target.vel?.x ?? target.vx ?? 0;
  const vy = target.vel?.y ?? target.vy ?? 0;
  const vz = target.vel?.z ?? target.vz ?? 0;
  return {
    x: tx + vx * flightTime,
    y: Math.max(0, ty + vy * flightTime),
    z: tz + vz * flightTime,
  };
}

export function computeEnvironmentalReflexState(unit, envMeta = null) {
  const mode = unit.envReflex ?? 'AUTO_TACTICAL';
  const envSpeedMult = Number.isFinite(envMeta?.envSpeedMult) ? envMeta.envSpeedMult : 1.0;
  const isSlippery = Boolean(envMeta?.isSlippery);

  if (!ENV_REFLEX_MODES[mode]) {
    return {
      headlightsOn: Boolean(unit.headlightsOn),
      advanceToSightEdge: Boolean(unit.advanceToSightEdge),
      flareSpec: null,
      envSpeedMult,
      isSlippery,
    };
  }

  const phase = envMeta?.phase ?? 'DAY';
  const weather = envMeta?.weather ?? 'CLEAR';
  const chassis = CHASSIS_STATS[unit.chassisId] ?? CHASSIS_STATS.hunter;

  let headlightsOn = false;
  let advanceToSightEdge = false;

  if (mode === 'AGGRESSIVE_LIGHTS') {
    headlightsOn = true;
  } else if (mode === 'STEALTH_DARK') {
    headlightsOn = phase !== 'NIGHT';
  } else {
    if (phase === 'NIGHT') {
      headlightsOn = isVehicleChassis(unit.chassisId);
    } else {
      headlightsOn = false;
    }
    advanceToSightEdge = Boolean((weather === 'SANDSTORM' || weather === 'DENSE_FOG') && chassis.sightRange >= 25);
  }

  let flareSpec = null;
  const canDeployFlare = envMeta?.canDeployFlare !== false;
  if (
    canDeployFlare
    && (unit.flareCooldown ?? 0) <= 0
    && !envMeta?.hasFlareNear
    && (phase === 'NIGHT' || weather === 'DENSE_FOG' || weather === 'SANDSTORM' || weather === 'BLIZZARD')
  ) {
    const isMortar = unit.chassisId === 'mortar' || unit.chassisId === 'heavy_mortar_walker';
    const hasLowVisChip = (unit.chips ?? []).some((c) => c?.conditions?.includes?.('C_LOW_VISIBILITY'));
    if (isMortar || hasLowVisChip) {
      const yaw = unit.yaw ?? 0;
      const fx = (unit.x ?? 0) - Math.sin(yaw) * (isMortar ? 10 : 6);
      const fz = (unit.z ?? 0) - Math.cos(yaw) * (isMortar ? 10 : 6);
      flareSpec = {
        x: fx,
        z: fz,
        radius: isMortar ? 24 : 18,
        durationSec: 15,
        clearsDarknessWeather: true,
      };
    }
  }

  return {
    headlightsOn,
    advanceToSightEdge,
    flareSpec,
    envSpeedMult,
    isSlippery,
  };
}

export function evaluateUnitFullIntent(
  unit,
  sensorCtx = {},
  { nowSec = 0, arenaMeta = null, envMeta = null } = {},
) {
  const intent = evaluateUnitChips(unit, sensorCtx, nowSec);
  intent.evaluatedAtSec = nowSec;

  const syn = checkOverclockSynergy(collectBotChipIds(unit.chips));
  if (syn.active) {
    intent.overclockBonus = syn.bonus;
  }

  const reflex = computeEnvironmentalReflexState(unit, envMeta);
  intent.headlightsOn = reflex.headlightsOn;
  intent.advanceToSightEdge = reflex.advanceToSightEdge;
  intent.flareSpec = reflex.flareSpec;
  intent.envSpeedMult = reflex.envSpeedMult;
  intent.isSlippery = reflex.isSlippery;

  const resolved = resolveActionGoal(unit, intent, sensorCtx, arenaMeta);
  intent.holdPosition = Boolean(resolved.hold);
  intent.holdingEngagementRange = Boolean(resolved.holdingEngagementRange);
  intent.speedMult = (resolved.speedMult ?? 1.0) * reflex.envSpeedMult;
  intent.resolvedGoal = resolved.goal ?? null;
  intent.outOfMaxRange = Boolean(resolved.outOfMaxRange);
  intent.hasLos = Boolean(sensorCtx.hasLos);

  const activeWDef = unit.activeWeaponId ? getWeapon(unit.activeWeaponId) : null;
  const weaponMaxRange = activeWDef ? resolveWeaponEffectiveRanges(unit, activeWDef).maxRange : Infinity;
  if (intent.actionCmd === 'A_FIRE' && sensorCtx.nearestEnemyDist > weaponMaxRange) {
    intent.holdFire = true;
    intent.canFire = false;
  } else {
    intent.holdFire = false;
  }

  if (activeWDef?.leadTarget && sensorCtx.nearestEnemyX !== undefined && sensorCtx.nearestEnemyZ !== undefined) {
    intent.leadTargetPos = computeLeadTargetPos(
      unit,
      {
        x: sensorCtx.nearestEnemyX,
        y: sensorCtx.nearestEnemyY ?? 0,
        z: sensorCtx.nearestEnemyZ,
        vx: sensorCtx.nearestEnemyVx ?? 0,
        vy: sensorCtx.nearestEnemyVy ?? 0,
        vz: sensorCtx.nearestEnemyVz ?? 0,
      },
      activeWDef,
    );
  } else {
    intent.leadTargetPos = null;
  }

  intent.aimDelay = getWeaponAimDelay(unit.activeWeaponId);
  intent.activeChipLabel = formatActiveChipLabel(intent);
  return intent;
}
