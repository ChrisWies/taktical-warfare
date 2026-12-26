/**
 * TACTICAL WARFARE (v1.8-stage3) — Bot Manager (Single AI & Locomotion Owner), Staggered AI, Multi-Cluster & Doctrines
 * Source: docs/specs/04_SPEC_CHIPS_AI_WORKER.md §1–§8 & 01_SPEC_BALANCE_DATA.md §5, §10
 */

import { TRAINING_POWER_MATCH_BAND } from '../config/metaProgressionConfig.js';
import { VOICE_PACKS_PRESETS } from '../config/uiAudioConfig.js';
import {
  AEGIS_SHIELD_CONFIG,
  AI_AUTOFIRE_CONFIG,
  AI_PICKUP_CONFIG,
  ANTI_AUTOBATTLER_CONFIG,
  ARENA_SCALING,
  CHASSIS_STATS,
  CROWD_SEPARATION_CONFIG,
  DOME_SHIELD_CONFIG,
  HOME_ZONE_CONFIG,
  MED_PAD_CONFIG,
  PERF_CONFIG,
} from '../config/unitsConfig.js';
import { getWeapon } from '../config/weaponsRegistry.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { simRng } from '../core/rng.js';
import { TILE, TILE_PROPERTIES } from '../world/arenaRegistry.js';
import { computeBotMuzzleOrigin } from '../world/models/unitBuilders.js';
import {
  buildSectorGraph,
  findPath2DBFS,
  TEAM_CODE_MAP,
  UNIT_SNAPSHOT_STRIDE,
} from './aiWorker.js';
import { createBotChipExecutors } from './botChipExecutors.js';
import {
  computeLeadTargetPos,
  evaluateCondition,
  evaluateUnitFullIntent,
  isVehicleChassis,
  resolveWeaponEffectiveRanges,
} from './chipEvaluatorCore.js';
import { hasPrio5Emergency } from './possession.js';

export const VEHICLE_TURN_BEFORE_MOVE = new Set(['siege_tank', 'light_apc', 'awacs_rover', 'heavy_mortar_walker']);
export const TURN_FULL_SPEED_RAD = (22 * Math.PI) / 180;
export const TURN_CREEP_MAX_RAD = (45 * Math.PI) / 180;
export const TURN_CREEP_SPEED_SCALE = 0.35;

export const CHASSIS_TURN_RATES = Object.freeze({
  siege_tank: 1.35,
  light_apc: 1.85,
  heavy_mortar_walker: 1.4,
  mortar: 2.2,
  awacs_rover: 2.0,
});
const TURRET_CHASSIS_SET = new Set(['siege_tank', 'light_apc', 'heavy_mortar_walker', 'awacs_rover']);
const AIM_LOCK_CHASSIS_SET = new Set(['siege_tank', 'light_apc', 'mortar', 'heavy_mortar_walker']);
const FLYING_DRONE_CHASSIS = new Set(['spotter_drone', 'interceptor_drone', 'cargo_drone', 'CARGO_DRONE']);

function isFlyingDroneBot(bot) {
  const cid = bot?.chassisId;
  return FLYING_DRONE_CHASSIS.has(cid)
    || Number(CHASSIS_STATS[cid]?.flightElevation ?? CHASSIS_STATS[cid]?.flightAltitude) > 0;
}

function normalizeAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function rotateTowardsAngle(current, target, maxStep) {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxStep) return target;
  return normalizeAngle(current + Math.sign(diff) * maxStep);
}

export const AI_DOCTRINES = Object.freeze({
  EISENFAUST: Object.freeze({
    id: 'EISENFAUST',
    name: 'Eisenfaust',
    roe: 'SPERRFEUER',
    units: ['siege_tank', 'juggernaut', 'heavy_mortar_walker', 'aegis'],
  }),
  PHANTOM_ZELLE: Object.freeze({
    id: 'PHANTOM_ZELLE',
    name: 'Phantom-Zelle',
    roe: 'FEUER_ERWIDERN',
    units: ['ghost', 'mole_sapper', 'leech', 'hunter'],
  }),
  BLITZ_SCHWARM: Object.freeze({
    id: 'BLITZ_SCHWARM',
    name: 'Blitz-Schwarm',
    roe: 'FEUER_FREI',
    units: ['scout', 'mine_dog', 'spotter_drone', 'light_apc'],
  }),
});

export const CLUSTER_TEMPLATES = Object.freeze({
  Speerspitze: Object.freeze({ formationRotation: 0, initialHeading: 0, roe: 'FEUER_FREI', role: 'front' }),
  'Geist-Flanke': Object.freeze({ formationRotation: 90, initialHeading: 45, roe: 'FEUER_ERWIDERN', role: 'flank' }),
  Feuerschutz: Object.freeze({ formationRotation: 0, initialHeading: 0, roe: 'SPERRFEUER', role: 'back' }),
  'Pendel-Logistik': Object.freeze({ formationRotation: 180, initialHeading: 0, roe: 'FEUER_ERWIDERN', pendulumMode: true, role: 'back' }),
});

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

export function createBotManager({ bus = defaultEventBus, workerFactory = null, rng = simRng } = {}) {
  let activeBus = bus;
  let activeRng = rng;
  let arena = null;
  let flatGrid = null;
  let indoorMask = null;
  let sectorGraph = null;
  let mapRevision = 1;
  let staleBatchesDiscarded = 0;
  let lastBotsById = new Map();
  let lastEnvSystem = null;
  let chipExecutors = createBotChipExecutors({ bus: activeBus, rng: activeRng });
  let defaultWeaponsSystem = null;
  let defaultWorldRenderer = null;
  let defaultPossession = null;
  let defaultOnBotDeath = null;
  let defaultOnBotDamaged = null;
  let defaultOnTileChanged = null;
  let aiEnabled = true;

  let worker = null;
  let workerReady = false;
  let workerFailed = false;
  let usingWorker = false;

  let simTime = 0;
  let tickAccum = 0;
  let currentGroupIndex = 0;
  let scanTickIdx = 0;
  let clusterEvalAccum = 0;
  let intentSeq = 0;

  let clusters = []; // { id, team, ownerSlot, botIds, roe, goCode, goCodeTimer, targetPriority, stance, pendulumMode, formationRotation, initialHeading, waypoint }
  let clusterLinks = []; // { fromId, toId, type: 'TETHER'|'TRIGGER'|'FALLBACK', maxDist, condition, triggered }
  let disconnectedSlots = new Set();
  let lastIntents = new Map(); // botId -> intent
  let chipDiagnostics = new Map(); // botId -> { firedCounts, lastErr }

  function flattenArenaGrid(targetArena) {
    if (!targetArena?.grid) return null;
    const { width, height, grid } = targetArena;
    const out = new Uint8Array(width * height);
    for (let z = 0; z < height; z += 1) {
      out.set(grid[z], z * width);
    }
    return out;
  }

  function postInitMapToWorker() {
    if (!worker || !flatGrid || !arena) return;
    workerReady = false;
    worker.postMessage({
      type: 'INIT_MAP',
      mapRevision,
      gridUint8: flatGrid,
      width: arena.width,
      height: arena.height,
      startZone: arena.startZone ?? null,
      enemyHomeZone: arena.enemyHomeZone ?? null,
      sectorGraph,
      indoorMask,
    });
  }

  function initWorkerIfNeeded(activeCount) {
    if (activeCount < PERF_CONFIG.workerThreshold) return;
    if (worker || workerFailed) return;
    if (!workerFactory && typeof Worker === 'undefined') {
      workerFailed = true;
      return;
    }
    try {
      worker = workerFactory
        ? workerFactory()
        : new Worker(new URL('./aiWorker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (evt) => {
        const msg = evt?.data;
        if (!msg) return;
        if (msg.type === 'MAP_READY') {
          if (msg.mapRevision === undefined || msg.mapRevision === mapRevision) {
            workerReady = true;
          }
        } else if (msg.type === 'BATCH_INTENTS') {
          if (msg.mapRevision !== undefined && msg.mapRevision !== mapRevision) {
            staleBatchesDiscarded += 1;
            return;
          }
          for (const intent of msg.intents ?? []) {
            const bot = lastBotsById.get(intent.unitId) ?? null;
            applyEvaluatedIntent(bot, intent, lastEnvSystem);
          }
        }
      };
      worker.onerror = () => {
        workerFailed = true;
        workerReady = false;
        usingWorker = false;
        worker?.terminate?.();
        worker = null;
      };
      postInitMapToWorker();
      usingWorker = true;
    } catch {
      workerFailed = true;
      workerReady = false;
      usingWorker = false;
    }
  }

  function isTileCover(t) {
    return t === TILE.LOW_WALL || t === TILE.CRATE;
  }

  function isWalkableCell(gx, gz) {
    if (!arena?.grid || gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) return false;
    return Boolean(TILE_PROPERTIES[arena.grid[gz][gx]]?.walkable);
  }

  function isCellInCover(gx, gz) {
    if (!arena?.grid) return false;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dz] of dirs) {
      const nx = gx + dx;
      const nz = gz + dz;
      if (nz >= 0 && nz < arena.height && nx >= 0 && nx < arena.width && isTileCover(arena.grid[nz][nx])) {
        return true;
      }
    }
    return false;
  }

  function findNearestCoverPos(botX, botZ) {
    if (!arena?.grid) return null;
    const bx = Math.floor(botX);
    const bz = Math.floor(botZ);
    let best = null;
    let bestDist = Infinity;
    for (let dz = -8; dz <= 8; dz += 1) {
      for (let dx = -8; dx <= 8; dx += 1) {
        const cx = bx + dx;
        const cz = bz + dz;
        if (!isWalkableCell(cx, cz) || !isCellInCover(cx, cz)) continue;
        const d = Math.hypot(dx, dz);
        if (d < bestDist) {
          bestDist = d;
          best = { x: cx + 0.5, z: cz + 0.5 };
        }
      }
    }
    return best;
  }

  function findObjectivePos(bot = null) {
    const team = bot?.team ?? 'TEAM_BLUE';
    if (team === 'TEAM_RED' || team === 'NEUTRAL_HOSTILE') {
      if (arena?.startZone && Number.isFinite(arena.startZone.cx) && Number.isFinite(arena.startZone.cz)) {
        return { x: arena.startZone.cx, z: arena.startZone.cz };
      }
      return { x: (arena?.width ?? 40) * 0.5, z: (arena?.height ?? 40) * 0.5 };
    }
    if (arena?.extractionPoint && Number.isFinite(arena.extractionPoint.x) && Number.isFinite(arena.extractionPoint.z)) {
      return { x: arena.extractionPoint.x, z: arena.extractionPoint.z };
    }
    if (arena?.grid) {
      for (let z = 0; z < arena.height; z += 1) {
        for (let x = 0; x < arena.width; x += 1) {
          const t = arena.grid[z][x];
          if (t === TILE.PEDESTAL || t === TILE.RESUPPLY || t === TILE.SWITCH) {
            return { x: x + 0.5, z: z + 0.5 };
          }
        }
      }
    }
    return { x: (arena?.width ?? 40) * 0.5, z: (arena?.height ?? 40) * 0.5 };
  }

  function buildSensorContext(bot, allBots, ctx = {}) {
    const env = ctx.environmentSystem ?? null;
    const items = ctx.itemsSystem ?? null;
    const sight = env
      ? env.computeEffectiveSightRange(bot, {
          inSmoke: (items?.getSmokeClouds?.() ?? []).some((s) => dist2D(bot.x, bot.z, s.x, s.z) <= s.radius),
        })
      : bot.sightRange ?? CHASSIS_STATS[bot.chassisId]?.sightRange ?? 20;

    let nearestEnemy = null;
    let nearestEnemyDist = Infinity;
    let nearestAlly = null;
    let nearestAllyDist = Infinity;
    let nearestHurtAlly = null;
    let nearestHurtAllyDist = Infinity;
    let nearestLowAmmoAlly = null;
    let nearestLowAmmoAllyDist = Infinity;
    let hasMarkedTarget = false;
    let allyDownNear = false;
    let nearDomeShield = false;
    let undergroundNear = false;
    let nearestUndergroundDist = Infinity;

    for (const other of allBots) {
      if (other.id === bot.id) continue;
      const d = dist2D(bot.x, bot.z, other.x, other.z);
      const isEnemy =
        bot.team === 'NEUTRAL_HOSTILE'
          ? other.team !== 'NEUTRAL_HOSTILE'
          : other.team !== bot.team;

      if (other.hp <= 0) {
        if (!isEnemy && d <= 20) allyDownNear = true;
        continue;
      }

      if (isEnemy) {
        if (other.isBurrowed && d <= 15) {
          undergroundNear = true;
          if (d < nearestUndergroundDist) nearestUndergroundDist = d;
        }
        if (other.markedTimer > 0) hasMarkedTarget = true;
        if (d < nearestEnemyDist) {
          nearestEnemyDist = d;
          nearestEnemy = other;
        }
      } else {
        if (d < nearestAllyDist) {
          nearestAllyDist = d;
          nearestAlly = other;
        }
        if (other.maxHp > 0 && other.hp / other.maxHp < 0.85 && d < nearestHurtAllyDist) {
          nearestHurtAllyDist = d;
          nearestHurtAlly = other;
        }
        if ((other.ammoRatio ?? 1) < 0.75 && d < nearestLowAmmoAllyDist) {
          nearestLowAmmoAllyDist = d;
          nearestLowAmmoAlly = other;
        }
      }
    }

    for (const dome of items?.getActiveDomes?.() ?? []) {
      if (dome.team === bot.team && dist2D(bot.x, bot.z, dome.x, dome.z) <= dome.radius) {
        nearDomeShield = true;
        break;
      }
    }

    const activeSmokeClouds = items?.getSmokeClouds?.() ?? [];
    const fromEye = { x: bot.x, y: (bot.y ?? 0) + 1.4, z: bot.z };
    const toEye = nearestEnemy ? { x: nearestEnemy.x, y: (nearestEnemy.y ?? 0) + 1.4, z: nearestEnemy.z } : null;
    const hasLos = Boolean(
      nearestEnemy &&
        toEye &&
        nearestEnemyDist <= sight &&
        (ctx.weaponsSystem?.checkLineOfSight?.(fromEye, toEye, {
          maxDist: sight,
          grid: arena?.grid,
          smokeClouds: activeSmokeClouds,
          allowBreakableSightline: true,
        }) ?? true),
    );

    let nearestWreckPos = null;
    let nearestWreckDist = Infinity;
    for (const w of ctx.wreckSystem?.getWrecks?.() ?? []) {
      if (!w || w.sunk || (w.coreRecovered && w.salvaged)) continue;
      const wd = dist2D(bot.x, bot.z, w.x, w.z);
      if (wd < nearestWreckDist) {
        nearestWreckDist = wd;
        nearestWreckPos = { x: w.x, z: w.z };
      }
    }

    let nearestLootPos = null;
    let nearestLootDist = Infinity;
    for (const drop of items?.getDrops?.() ?? []) {
      if (!drop || drop.collected) continue;
      const dd = dist2D(bot.x, bot.z, drop.x, drop.z);
      if (dd < nearestLootDist) {
        nearestLootDist = dd;
        nearestLootPos = { x: drop.x, z: drop.z };
      }
    }

    const bx = Math.floor(bot.x);
    const bz = Math.floor(bot.z);
    const inCover = isCellInCover(bx, bz);
    const objectivePos = findObjectivePos(bot);

    // Check whether an ally unit blocks a direct firing line to the nearest enemy
    const activeWpnDef = ctx.weaponsSystem?.resolveActiveWeaponDef?.(bot)?.def ?? null;
    let hasClearFireLine = hasLos;
    if (hasLos && nearestEnemy && !activeWpnDef?.indirectArc) {
      const segX = nearestEnemy.x - bot.x;
      const segZ = nearestEnemy.z - bot.z;
      const segLenSq = segX * segX + segZ * segZ;
      const segLen = Math.sqrt(segLenSq) || 1;
      for (const other of allBots) {
        if (!other || other.id === bot.id || other.hp <= 0 || other.team !== bot.team) continue;
        if (Math.abs((other.y ?? 0) - (bot.y ?? 0)) > 1.8) continue;
        const proj = ((other.x - bot.x) * segX + (other.z - bot.z) * segZ) / segLen;
        if (proj <= 0.4 || proj >= segLen - 0.5) continue;
        const cx = bot.x + (segX / segLen) * proj;
        const cz = bot.z + (segZ / segLen) * proj;
        const allyR = getEffectiveRadius(other);
        if (dist2D(other.x, other.z, cx, cz) < allyR + 0.35) {
          hasClearFireLine = false;
          break;
        }
      }
    }

    let mortarArcBlocked = false;
    if (activeWpnDef?.indirectArc && nearestEnemy && ctx.weaponsSystem?.computeMortarArc) {
      const fromMuzzle = { x: bot.x, y: (bot.y ?? 0) + 1.35, z: bot.z };
      const aimX = nearestEnemy.x - fromMuzzle.x;
      const aimZ = nearestEnemy.z - fromMuzzle.z;
      const aimL = Math.hypot(aimX, aimZ) || 1;
      const arc = ctx.weaponsSystem.computeMortarArc(
        fromMuzzle,
        { x: aimX / aimL, y: 0.45, z: aimZ / aimL },
        activeWpnDef,
        { shooter: bot, targetPos: { x: nearestEnemy.x, y: nearestEnemy.y ?? 0, z: nearestEnemy.z }, grid: arena?.grid },
      );
      if (arc?.blockedByObstacle) mortarArcBlocked = true;
    }

    return {
      sightRange: sight,
      nearestEnemyId: nearestEnemy?.id ?? null,
      nearestEnemyDist,
      nearestEnemyX: nearestEnemy?.x,
      nearestEnemyY: nearestEnemy?.y ?? 0,
      nearestEnemyZ: nearestEnemy?.z,
      nearestEnemyVx: nearestEnemy?.vel?.x ?? nearestEnemy?.vx ?? 0,
      nearestEnemyVy: nearestEnemy?.vel?.y ?? nearestEnemy?.vy ?? 0,
      nearestEnemyVz: nearestEnemy?.vel?.z ?? nearestEnemy?.vz ?? 0,
      nearestAlly: nearestAlly ? { id: nearestAlly.id, x: nearestAlly.x, z: nearestAlly.z, dist: nearestAllyDist, radius: getEffectiveRadius(nearestAlly) } : null,
      nearestHurtAlly: nearestHurtAlly ? { id: nearestHurtAlly.id, x: nearestHurtAlly.x, z: nearestHurtAlly.z, dist: nearestHurtAllyDist, radius: getEffectiveRadius(nearestHurtAlly) } : null,
      nearestLowAmmoAlly: nearestLowAmmoAlly ? { id: nearestLowAmmoAlly.id, x: nearestLowAmmoAlly.x, z: nearestLowAmmoAlly.z, dist: nearestLowAmmoAllyDist, radius: getEffectiveRadius(nearestLowAmmoAlly) } : null,
      hasLos,
      hasClearFireLine,
      mortarArcBlocked,
      hasMarkedTarget,
      allyDownNear,
      inCover,
      nearestCoverPos: inCover ? { x: bx + 0.5, z: bz + 0.5 } : findNearestCoverPos(bot.x, bot.z),
      nearestWreckPos,
      nearestLootPos,
      objectivePos,
      timeSinceHit: simTime - (bot.lastHitAt ?? -10),
      nearDomeShield,
      undergroundNear,
      nearestUndergroundDist: undergroundNear ? nearestUndergroundDist : undefined,
    };
  }

  function buildEnvMeta(bot, envSystem) {
    const isDrone = isFlyingDroneBot(bot);
    const phase = envSystem?.getTimePhase?.() ?? 'DAY';
    const weather = envSystem?.getWeather?.() ?? 'CLEAR';
    const envSpeedMult = isDrone
      ? (envSystem?.getDroneWindMultiplier?.(bot.yaw ?? 0) ?? 1.0)
      : (envSystem?.getSpeedMultiplierAt?.(bot.x, bot.z) ?? 1.0);
    const isSlippery = Boolean(!isDrone && (envSystem?.isOnIce?.(bot.x, bot.z) || weather === 'RAIN_HEAVY' || weather === 'BLIZZARD'));
    const hasFlareNear = Boolean(
      envSystem && (envSystem.getActiveLightZones?.() ?? []).some((lz) => dist2D(bot.x, bot.z, lz.x, lz.z) <= lz.radius),
    );
    return {
      phase,
      weather,
      hasFlareNear,
      envSpeedMult,
      isSlippery,
      canDeployFlare: Boolean(envSystem),
    };
  }

  function buildUnitEvalPayload(bot, sensorCtx, envMeta) {
    const botChips = Array.isArray(bot.chips) && bot.chips.length > 0 ? bot.chips : (bot.chipStack ?? []);
    const cid = bot.chassisId;
    const avoidIndoor = cid === 'siege_tank' || cid === 'light_apc' || cid === 'heavy_mortar_walker' || cid === 'mortar';
    return {
      id: bot.id,
      chassisId: cid,
      team: bot.team,
      ownerSlot: bot.ownerSlot ?? 0,
      x: bot.x,
      z: bot.z,
      yaw: bot.yaw ?? 0,
      radius: getEffectiveRadius(bot),
      avoidIndoor,
      homePos: bot.homePos ? { x: bot.homePos.x, z: bot.homePos.z } : null,
      goal: bot.goal ? { x: bot.goal.x, z: bot.goal.z } : null,
      stance: bot.stance ?? 'VORSTOSS',
      deployed: Boolean(bot.deployed),
      activeWeaponId: bot.activeWeaponId ?? null,
      envReflex: bot.envReflex ?? 'AUTO_TACTICAL',
      flareCooldown: bot.flareCooldown ?? 0,
      hpRatio: bot.maxHp > 0 ? bot.hp / bot.maxHp : 1,
      ammoRatio: bot.ammoRatio ?? 1,
      sightRange: sensorCtx.sightRange,
      shieldActive: Boolean(
        (bot.aegisShieldActive && !bot.aegisShieldBroken && (!Number.isFinite(bot.aegisShieldHp) || bot.aegisShieldHp > 0))
        || (bot.shieldHits ?? 0) > 0,
      ),
      aegisShieldBroken: Boolean(bot.aegisShieldBroken),
      aegisShieldHp: Number.isFinite(bot.aegisShieldHp) ? bot.aegisShieldHp : null,
      holdingEngagementRange: Boolean(bot._holdingEngagementRange),
      roe: bot.roe ?? 'FEUER_FREI',
      rank: bot.fragCount ?? 0,
      chips: botChips,
      overrideChipSlot: bot.overrideChipSlot ?? null,
      overrideExpiresAt: bot.overrideExpiresAt ?? 0,
      lastFiredChipId: bot.lastFiredChipId ?? null,
      lastFiredChipIdx: bot.lastFiredChipIdx ?? null,
      lastChipSwitchAt: bot.lastChipSwitchAt ?? -10,
      isVehicle: isVehicleChassis(cid),
      sensorCtx,
      envMeta,
    };
  }

  function applyEvaluatedIntent(bot, intent, envSystem) {
    if (!intent) return;
    intent.seq = ++intentSeq;
    intent.mapRevision = mapRevision;

    if (bot) {
      if (intent.chipFiredId !== bot.lastFiredChipId) {
        bot.lastFiredChipId = intent.chipFiredId;
        bot.lastFiredChipIdx = intent.chipFiredIdx;
        bot.lastChipSwitchAt = intent.evaluatedAtSec ?? simTime;
      }
      bot.headlightsOn = Boolean(intent.headlightsOn);
      bot.advanceToSightEdge = Boolean(intent.advanceToSightEdge);
      bot._holdingEngagementRange = Boolean(intent.holdingEngagementRange);
      bot.envSpeedMult = intent.envSpeedMult ?? 1.0;
      bot.isSlippery = Boolean(intent.isSlippery);
      if (intent.flareSpec && envSystem && (bot.flareCooldown ?? 0) <= 0) {
        envSystem.addLightZone?.(intent.flareSpec);
        bot.flareCooldown = 25.0;
      }
      bot.leadTargetPos = intent.leadTargetPos ?? null;
      bot.aimDelay = intent.aimDelay;
      bot.activeChipLabel = intent.activeChipLabel ?? '';
    }

    lastIntents.set(intent.unitId, intent);
    const diag = chipDiagnostics.get(intent.unitId) ?? { firedCounts: {}, lastErr: 'OK' };
    diag.firedCounts[intent.chipFiredId] = (diag.firedCounts[intent.chipFiredId] ?? 0) + 1;
    diag.lastErr = intent.chipErrCode;
    chipDiagnostics.set(intent.unitId, diag);
  }

  function hasCycleInLinks(newFromId, newToId) {
    const adj = new Map();
    for (const l of clusterLinks) {
      if (!adj.has(l.fromId)) adj.set(l.fromId, []);
      adj.get(l.fromId).push(l.toId);
    }
    if (!adj.has(newFromId)) adj.set(newFromId, []);
    adj.get(newFromId).push(newToId);

    const visited = new Set();
    const stack = [newToId];
    while (stack.length > 0) {
      const cur = stack.pop();
      if (cur === newFromId) return true;
      if (visited.has(cur)) continue;
      visited.add(cur);
      for (const nxt of adj.get(cur) ?? []) stack.push(nxt);
    }
    return false;
  }

  function addCluster(clusterDef, mode = 'solo_std') {
    const limit = ARENA_SCALING[mode]?.clusters ?? 3;
    if (clusters.length >= limit) {
      return { ok: false, reason: 'cluster_limit_reached', limit };
    }
    const c = {
      id: clusterDef.id ?? `cluster_${clusters.length + 1}`,
      team: clusterDef.team ?? 'TEAM_BLUE',
      ownerSlot: clusterDef.ownerSlot ?? 0,
      botIds: Array.isArray(clusterDef.botIds) ? clusterDef.botIds.slice() : [],
      roe: clusterDef.roe ?? 'FEUER_FREI',
      goCode: clusterDef.goCode ?? 'NONE',
      goCodeTimer: 0,
      targetPriority: clusterDef.targetPriority ?? 'NAECHSTER',
      stance: clusterDef.stance ?? 'VORSTOSS',
      pendulumMode: Boolean(clusterDef.pendulumMode),
      formationRotation: clusterDef.formationRotation ?? 0,
      initialHeading: clusterDef.initialHeading ?? 0,
      waypoint: clusterDef.waypoint ?? null,
      tetherPaused: false,
      anchorDead: false,
    };
    clusters.push(c);
    return { ok: true, cluster: c };
  }

  function addClusterLink({ fromId, toId, type = 'TETHER', maxDist = 15, condition = 'C_ENEMY_NEAR' }) {
    if (fromId === toId || hasCycleInLinks(fromId, toId)) {
      return { ok: false, reason: 'cycle_blocked' };
    }
    const link = { fromId, toId, type, maxDist, condition, triggered: false };
    clusterLinks.push(link);
    return { ok: true, link };
  }

  function getClusterCentroid(cluster, botMap) {
    let sx = 0;
    let sz = 0;
    let count = 0;
    for (const id of cluster.botIds) {
      const b = botMap.get(id);
      if (b && b.hp > 0) {
        sx += b.x;
        sz += b.z;
        count += 1;
      }
    }
    return count > 0 ? { x: sx / count, z: sz / count, alive: count } : { x: 0, z: 0, alive: 0 };
  }

  function evaluateClusters(allBots, dt) {
    const botMap = new Map(allBots.map((b) => [b.id, b]));
    const clusterMap = new Map(clusters.map((c) => [c.id, c]));

    for (const c of clusters) {
      c.tetherPaused = false;
      if (c.goCode !== 'NONE') {
        c.goCodeTimer += dt;
        if (c.goCodeTimer >= 8.0) {
          c.goCode = 'NONE';
          c.goCodeTimer = 0;
          c.goTimedOut = true;
        }
      }
    }

    for (const link of clusterLinks) {
      const fromC = clusterMap.get(link.fromId);
      const toC = clusterMap.get(link.toId);
      if (!fromC || !toC) continue;

      const fromCent = getClusterCentroid(fromC, botMap);
      const toCent = getClusterCentroid(toC, botMap);

      if (link.type === 'TETHER') {
        if (toCent.alive === 0) {
          fromC.anchorDead = true; // "Freie Operation"
        } else if (fromCent.alive > 0 && dist2D(fromCent.x, fromCent.z, toCent.x, toCent.z) > link.maxDist) {
          fromC.tetherPaused = true;
        }
      } else if (link.type === 'TRIGGER' && !link.triggered) {
        for (const id of toC.botIds) {
          const b = botMap.get(id);
          if (b && b.hp > 0 && evaluateCondition(link.condition, { hpRatio: b.hp / b.maxHp, ammoRatio: 1 }, { nearestEnemyDist: 10 })) {
            link.triggered = true;
            fromC.stance = 'VORSTOSS';
            break;
          }
        }
      } else if (link.type === 'FALLBACK') {
        for (const id of fromC.botIds) {
          const b = botMap.get(id);
          if (b && b.hp > 0 && b.hp / b.maxHp < 0.3 && toCent.alive > 0) {
            fromC.waypoint = { x: toCent.x, z: toCent.z };
            break;
          }
        }
      }
    }
  }

  function computePreBattleGhostPath(cluster, allBots, goalX, goalZ) {
    if (!flatGrid || !arena) return [];
    const botMap = new Map(allBots.map((b) => [b.id, b]));
    const cent = getClusterCentroid(cluster, botMap);
    if (cent.alive === 0) return [];
    return findPath2DBFS(flatGrid, arena.width, arena.height, cent.x, cent.z, goalX, goalZ, { sectorGraph }).slice(0, 12);
  }

  function synthesizeDoctrineSquad({ doctrineId = 'EISENFAUST', playerPowerScore = 600, difficultyFactor = 1.0 } = {}) {
    const doc = AI_DOCTRINES[doctrineId] ?? AI_DOCTRINES.EISENFAUST;
    const targetScore = playerPowerScore * difficultyFactor;
    const minScore = targetScore * TRAINING_POWER_MATCH_BAND[0];
    const maxScore = targetScore * TRAINING_POWER_MATCH_BAND[1];

    const squad = [];
    let currentScore = 0;
    let idx = 0;
    while (currentScore < minScore && squad.length < 8) {
      const chassisId = doc.units[idx % doc.units.length];
      const cost = CHASSIS_STATS[chassisId]?.baseCost ?? 85;
      if (currentScore + cost > maxScore && squad.length >= 2) break;
      squad.push({
        chassisId,
        roe: doc.roe,
        isLoanerBot: idx === 0 && currentScore === 0, // [LEIH-BOT] marker support
      });
      currentScore += cost;
      idx += 1;
    }
    return { doctrine: doc.id, squad, estimatedPowerScore: currentScore };
  }

  function setSlotDisconnected(slotId, disconnected, voicePack = 'MILITAERISCH_KUEHL') {
    if (disconnected) {
      disconnectedSlots.add(slotId);
      const pack = VOICE_PACKS_PRESETS[voicePack] ?? VOICE_PACKS_PRESETS.MILITAERISCH_KUEHL;
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'radio_chirp', slotId });
      activeBus?.emit('comms:voiceLine', { slotId, pack: pack.id, text: '[KI-UEBERNAHME // OFFLINE]' });
    } else {
      disconnectedSlots.delete(slotId);
    }
  }

  function notifyTileChanged(gx, gz, nextTile) {
    if (!arena?.grid || !flatGrid) return mapRevision;
    if (gx < 0 || gz < 0 || gx >= arena.width || gz >= arena.height) return mapRevision;
    arena.grid[gz][gx] = nextTile;
    flatGrid[gz * arena.width + gx] = nextTile;
    mapRevision += 1;
    sectorGraph = buildSectorGraph(flatGrid, arena.width, arena.height);
    lastIntents.clear();
    if (worker) {
      postInitMapToWorker();
    }
    return mapRevision;
  }

  function notifyLowWallFlattened(gx, gz) {
    return notifyTileChanged(gx, gz, TILE.FLOOR);
  }

  function evaluateGroupSync(groupBots, allBots, ctx) {
    const env = ctx.environmentSystem ?? null;
    const arenaMeta = arena
      ? {
          width: arena.width,
          height: arena.height,
          startZone: arena.startZone ?? null,
          enemyHomeZone: arena.enemyHomeZone ?? null,
        }
      : null;

    for (const bot of groupBots) {
      if (bot.hp <= 0 || bot.isPlayerControlled) continue;
      const sensorCtx = buildSensorContext(bot, allBots, ctx);
      const envMeta = buildEnvMeta(bot, env);
      const unitPayload = buildUnitEvalPayload(bot, sensorCtx, envMeta);

      const intent = evaluateUnitFullIntent(unitPayload, sensorCtx, {
        nowSec: simTime,
        arenaMeta,
        envMeta,
      });

      const resolvedGoal = intent.resolvedGoal;
      delete intent.resolvedGoal;

      if (!intent.holdPosition && resolvedGoal && flatGrid && arena) {
        const cid = bot.chassisId;
        const avoidIndoor = cid === 'siege_tank' || cid === 'light_apc' || cid === 'heavy_mortar_walker' || cid === 'mortar';
        const path = findPath2DBFS(flatGrid, arena.width, arena.height, bot.x, bot.z, resolvedGoal.x, resolvedGoal.z, {
          sectorGraph,
          vehicle: unitPayload.isVehicle,
          unitRadius: unitPayload.radius,
          avoidIndoor,
          indoorMask: avoidIndoor ? indoorMask : null,
        });
        if (path.length > 0) {
          intent.path = path.slice(0, 12);
          intent.moveX = path[0].x;
          intent.moveZ = path[0].z;
        }
        intent.goalX = resolvedGoal.x;
        intent.goalZ = resolvedGoal.z;
      }

      applyEvaluatedIntent(bot, intent, env);
    }
  }

  function evaluateGroupWorker(groupBots, allBots, groupIndex, ctx) {
    const env = ctx.environmentSystem ?? null;
    const eligible = groupBots.filter((b) => b && b.hp > 0 && !b.isPlayerControlled);
    if (eligible.length === 0) return;

    const snap = new Float32Array(eligible.length * UNIT_SNAPSHOT_STRIDE);
    const unitsPayload = [];
    for (let i = 0; i < eligible.length; i += 1) {
      const b = eligible[i];
      const off = i * UNIT_SNAPSHOT_STRIDE;
      const sensorCtx = buildSensorContext(b, allBots, ctx);
      const envMeta = buildEnvMeta(b, env);
      const unitPayload = buildUnitEvalPayload(b, sensorCtx, envMeta);
      snap[off + 0] = i;
      snap[off + 1] = TEAM_CODE_MAP[b.team] ?? 0;
      snap[off + 2] = b.x;
      snap[off + 3] = b.z;
      snap[off + 4] = b.yaw ?? 0;
      snap[off + 5] = unitPayload.hpRatio;
      snap[off + 6] = unitPayload.ammoRatio;
      snap[off + 7] = b.isBurrowed ? 1 : 0;
      snap[off + 8] = sensorCtx.sightRange;
      unitsPayload.push(unitPayload);
    }
    worker.postMessage(
      {
        type: 'TICK_BATCH',
        groupIndex,
        mapRevision,
        units: unitsPayload,
        snapshotFloat32: snap,
        nowSec: simTime,
      },
      [snap.buffer],
    );
  }

  function init(ctx = {}) {
    activeBus = ctx.bus ?? ctx.eventBus ?? activeBus;
    if (ctx.rng) activeRng = ctx.rng;
    arena = ctx.arena ?? null;
    defaultWeaponsSystem = ctx.weaponsSystem ?? null;
    defaultWorldRenderer = ctx.worldRenderer ?? null;
    defaultPossession = ctx.possessionController ?? null;
    defaultOnBotDeath = typeof ctx.onBotDeath === 'function' ? ctx.onBotDeath : null;
    defaultOnBotDamaged = typeof ctx.onBotDamaged === 'function' ? ctx.onBotDamaged : null;
    defaultOnTileChanged = typeof ctx.onTileChanged === 'function' ? ctx.onTileChanged : null;
    aiEnabled = typeof ctx.aiEnabled === 'boolean' ? ctx.aiEnabled : true;
    flatGrid = flattenArenaGrid(arena);
    indoorMask = null;
    if (arena?.ceilingMask && arena.width > 0 && arena.height > 0) {
      indoorMask = new Uint8Array(arena.width * arena.height);
      for (let gz = 0; gz < arena.height; gz += 1) {
        const row = arena.ceilingMask[gz];
        if (!row) continue;
        for (let gx = 0; gx < arena.width; gx += 1) {
          if (row[gx] === 1) indoorMask[gz * arena.width + gx] = 1;
        }
      }
    }
    sectorGraph = flatGrid && arena ? buildSectorGraph(flatGrid, arena.width, arena.height) : null;
    mapRevision += 1;
    staleBatchesDiscarded = 0;
    lastBotsById.clear();
    lastEnvSystem = null;
    chipExecutors.init({ eventBus: activeBus, rng: activeRng });
    if (worker) postInitMapToWorker();
    simTime = 0;
    tickAccum = 0;
    currentGroupIndex = 0;
    scanTickIdx = 0;
    clusterEvalAccum = 0;
    intentSeq = 0;
    clusters = [];
    clusterLinks = [];
    disconnectedSlots.clear();
    lastIntents.clear();
    chipDiagnostics.clear();
  }

  const BARREL_EXTEND_CHASSIS = new Set(['siege_tank', 'light_apc']);
  const MIN_SURFACE_GAP = CROWD_SEPARATION_CONFIG.minSurfaceGapM;
  const TANK_BARREL_EXTEND = CROWD_SEPARATION_CONFIG.tankBarrelExtendM;

  function getEffectiveRadius(bot) {
    const cid = bot?.chassisId;
    if (cid === 'heavy_mortar_walker') return 1.20;
    if (cid === 'mortar') return 0.58;
    const raw = CHASSIS_STATS[cid]?.radius ?? bot?.radius ?? 0.5;
    return Math.max(0.28, Math.min(1.6, Number(raw) || 0.5));
  }

  function isBotPosWalkable(x, z, r) {
    if (!arena?.grid) return true;
    const effR = Math.max(0.28, Number(r) || 0.5);
    const minGx = Math.floor(x - effR);
    const maxGx = Math.floor(x + effR);
    const minGz = Math.floor(z - effR);
    const maxGz = Math.floor(z + effR);
    for (let gz = minGz; gz <= maxGz; gz += 1) {
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        if (isWalkableCell(gx, gz)) continue;
        const cx = Math.max(gx, Math.min(gx + 1, x));
        const cz = Math.max(gz, Math.min(gz + 1, z));
        const dx = x - cx;
        const dz = z - cz;
        if (dx * dx + dz * dz < effR * effR) return false;
      }
    }
    return true;
  }

  function resolveCircleWallCollision(x, z, r) {
    if (!arena?.grid) return { x, z };
    const effR = Math.max(0.28, Number(r) || 0.5);
    let px = x;
    let pz = z;
    for (let iter = 0; iter < 2; iter += 1) {
      const minGx = Math.floor(px - effR);
      const maxGx = Math.floor(px + effR);
      const minGz = Math.floor(pz - effR);
      const maxGz = Math.floor(pz + effR);
      for (let gz = minGz; gz <= maxGz; gz += 1) {
        for (let gx = minGx; gx <= maxGx; gx += 1) {
          if (isWalkableCell(gx, gz)) continue;
          const cx = Math.max(gx, Math.min(gx + 1, px));
          const cz = Math.max(gz, Math.min(gz + 1, pz));
          const dx = px - cx;
          const dz = pz - cz;
          const distSq = dx * dx + dz * dz;
          if (distSq >= effR * effR) continue;
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = effR - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            const leftPen = px - gx;
            const rightPen = (gx + 1) - px;
            const topPen = pz - gz;
            const botPen = (gz + 1) - pz;
            const m = Math.min(leftPen, rightPen, topPen, botPen);
            if (m === leftPen) px = gx - effR;
            else if (m === rightPen) px = gx + 1 + effR;
            else if (m === topPen) pz = gz - effR;
            else pz = gz + 1 + effR;
          }
        }
      }
    }
    const w = arena.width ?? arena.grid[0]?.length ?? 40;
    const h = arena.height ?? arena.grid.length ?? 40;
    return {
      x: Math.max(1 + effR, Math.min(w - 1 - effR, px)),
      z: Math.max(1 + effR, Math.min(h - 1 - effR, pz)),
    };
  }

  function getBotMass(bot) {
    let m = CROWD_SEPARATION_CONFIG.massByChassis[bot?.chassisId] ?? 1.5;
    if (
      bot?.chassisId === 'aegis'
      && bot.aegisShieldActive !== false
      && !bot.aegisShieldBroken
      && (!Number.isFinite(bot.aegisShieldHp) || bot.aegisShieldHp > 0)
    ) {
      m += 1.5;
    }
    const intent = bot?.id ? lastIntents.get(bot.id) : null;
    if (bot?.directCommand?.type === 'WAIT' || intent?.actionCmd === 'A_WAIT') {
      m += 2.5;
    }
    return m;
  }

  function isDoorwayCell(x, z) {
    if (!arena?.grid?.length) return false;
    const gx = Math.floor(x);
    const gz = Math.floor(z);
    if (gz <= 0 || gx <= 0 || gz >= arena.height - 1 || gx >= arena.width - 1) return false;
    const cur = arena.grid[gz]?.[gx];
    if (!TILE_PROPERTIES[cur]?.walkable) return false;
    const isSolid = (tx, tz) => {
      const t = arena.grid[tz]?.[tx];
      return t === TILE.WALL || t === TILE.HIGH_WALL || t === TILE.CORE_WALL || t === TILE.BREACH_WALL;
    };
    const wallsEW = isSolid(gx - 1, gz) && isSolid(gx + 1, gz) && TILE_PROPERTIES[arena.grid[gz - 1]?.[gx]]?.walkable && TILE_PROPERTIES[arena.grid[gz + 1]?.[gx]]?.walkable;
    const wallsNS = isSolid(gx, gz - 1) && isSolid(gx, gz + 1) && TILE_PROPERTIES[arena.grid[gz]?.[gx - 1]]?.walkable && TILE_PROPERTIES[arena.grid[gz]?.[gx + 1]]?.walkable;
    if (wallsEW || wallsNS) return true;
    // Also detect 2-tile doorway apertures adjacent to a wall jamb
    const nearWallEW = (isSolid(gx - 1, gz) && TILE_PROPERTIES[arena.grid[gz]?.[gx + 1]]?.walkable && isSolid(gx + 2, gz))
      || (isSolid(gx + 1, gz) && TILE_PROPERTIES[arena.grid[gz]?.[gx - 1]]?.walkable && isSolid(gx - 2, gz));
    const nearWallNS = (isSolid(gx, gz - 1) && TILE_PROPERTIES[arena.grid[gz + 1]?.[gx]]?.walkable && isSolid(gx, gz + 2))
      || (isSolid(gx, gz + 1) && TILE_PROPERTIES[arena.grid[gz - 1]?.[gx]]?.walkable && isSolid(gx, gz - 2));
    return Boolean(nearWallEW || nearWallNS);
  }

  function isCorridorTight(x, z, r) {
    if (!arena?.grid) return false;
    if (isDoorwayCell(x, z)) return true;
    const probe = r + 1.25;
    const blockedLR = !isBotPosWalkable(x - probe, z, 0.28) && !isBotPosWalkable(x + probe, z, 0.28);
    const blockedTB = !isBotPosWalkable(x, z - probe, 0.28) && !isBotPosWalkable(x, z + probe, 0.28);
    return blockedLR || blockedTB;
  }

  function getUnitYieldPriority(bot) {
    const cid = bot?.chassisId;
    if (cid === 'siege_tank') return 10;
    if (cid === 'light_apc') return 9;
    if (cid === 'heavy_mortar_walker') return 8;
    if (cid === 'juggernaut') return 7;
    if (cid === 'awacs_rover') return 6;
    if (cid === 'aegis') {
      const shieldUp = bot.aegisShieldActive !== false
        && !bot.aegisShieldBroken
        && (!Number.isFinite(bot.aegisShieldHp) || bot.aegisShieldHp > 0);
      return shieldUp ? 7 : 5;
    }
    if (cid === 'scout' || cid === 'ghost' || cid === 'leech' || cid === 'mine_dog' || cid === 'mole_sapper') {
      return 2;
    }
    return 3;
  }

  function enforceUnitSpacing(allBots, dt = 0.05) {
    if (!Array.isArray(allBots) || allBots.length === 0) return;
    const effDt = Math.max(dt, 1 / 120);
    const maxPush = CROWD_SEPARATION_CONFIG.maxPushSpeedMps * effDt;
    const tangWeight = CROWD_SEPARATION_CONFIG.tangentialRightFlowWeight;

    // 1. Tank barrel-tip wall clearance (+1.1m in barrel direction for siege_tank & light_apc)
    if (arena?.grid) {
      const backoff = Math.min(0.18, 2.2 * effDt);
      for (let i = 0; i < allBots.length; i += 1) {
        const bot = allBots[i];
        if (!bot || bot.hp <= 0 || bot.isPlayerControlled) continue;
        if (!BARREL_EXTEND_CHASSIS.has(bot.chassisId)) continue;
        const yaw = bot.yaw ?? 0;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const r = getEffectiveRadius(bot);
        const tipX = bot.x + fwdX * (r + TANK_BARREL_EXTEND);
        const tipZ = bot.z + fwdZ * (r + TANK_BARREL_EXTEND);
        if (!isWalkableCell(Math.floor(tipX), Math.floor(tipZ))) {
          const backed = resolveCircleWallCollision(bot.x - fwdX * backoff, bot.z - fwdZ * backoff, r);
          if (isBotPosWalkable(backed.x, backed.z, r)) {
            bot.x = backed.x;
            bot.z = backed.z;
          }
        }
      }
    }

    // 2. Pairwise mass-weighted, dt-scaled surface gap + right-hand tangential slide (2 relaxation passes)
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < allBots.length; i += 1) {
        const a = allBots[i];
        if (!a || a.hp <= 0) continue;
        const rA = getEffectiveRadius(a);
        const aHasBarrel = BARREL_EXTEND_CHASSIS.has(a.chassisId);
        const aFwdX = aHasBarrel ? -Math.sin(a.yaw ?? 0) : 0;
        const aFwdZ = aHasBarrel ? -Math.cos(a.yaw ?? 0) : 0;

        for (let j = i + 1; j < allBots.length; j += 1) {
          const b = allBots[j];
          if (!b || b.hp <= 0) continue;
          if (Math.abs((a.y ?? 0) - (b.y ?? 0)) > 2.0) continue;
          const rB = getEffectiveRadius(b);
          const bHasBarrel = BARREL_EXTEND_CHASSIS.has(b.chassisId);

          const allowCorridorGap = (!isVehicleChassis(a.chassisId) || !isVehicleChassis(b.chassisId))
            && (isCorridorTight(a.x, a.z, rA) || isCorridorTight(b.x, b.z, rB));
          const surfaceGap = allowCorridorGap ? CROWD_SEPARATION_CONFIG.corridorMinGapM : MIN_SURFACE_GAP;
          let minDist = rA + rB + surfaceGap;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const dist = Math.hypot(dx, dz);

          if (aHasBarrel && dist > 0.001) {
            const dotA = (dx * aFwdX + dz * aFwdZ) / dist;
            if (dotA > 0.35) minDist += TANK_BARREL_EXTEND * dotA;
          }
          if (bHasBarrel && dist > 0.001) {
            const bFwdX = -Math.sin(b.yaw ?? 0);
            const bFwdZ = -Math.cos(b.yaw ?? 0);
            const dotB = (-dx * bFwdX - dz * bFwdZ) / dist;
            if (dotB > 0.35) minDist += TANK_BARREL_EXTEND * dotB;
          }

          if (dist < minDist) {
            const overlap = minDist - dist;
            const tieSign = String(a.id || '') < String(b.id || '') ? 1 : -1;
            const nx = dist > 0.001 ? dx / dist : tieSign;
            const nz = dist > 0.001 ? dz / dist : 0;
            const tx = -nz;
            const tz = nx;
            const hardOverlap = dist < (rA + rB);
            const pushLimit = hardOverlap ? 0.45 : maxPush;
            const mA = getBotMass(a);
            const mB = getBotMass(b);
            const wA = mB / (mA + mB);
            const wB = mA / (mA + mB);
            const pushTotal = Math.min(pushLimit, overlap);
            const pushA = pushTotal * wA;
            const pushB = pushTotal * wB;
            if (!a.isPlayerControlled) {
              const projA = resolveCircleWallCollision(
                a.x - nx * pushA + tx * pushA * tangWeight,
                a.z - nz * pushA + tz * pushA * tangWeight,
                rA,
              );
              a.x = projA.x;
              a.z = projA.z;
            }
            if (!b.isPlayerControlled) {
              const projB = resolveCircleWallCollision(
                b.x + nx * pushB - tx * pushB * tangWeight,
                b.z + nz * pushB - tz * pushB * tangWeight,
                rB,
              );
              b.x = projB.x;
              b.z = projB.z;
            }
          }
        }
      }
    }
  }

  function findWalkableAround(cx, cz, baseAngle, dist, rBot, offsets = [0, 0.55, -0.55, 1.1, -1.1, 1.7, -1.7, Math.PI]) {
    for (const off of offsets) {
      const a = baseAngle + off;
      const tx = cx + Math.sin(a) * dist;
      const tz = cz + Math.cos(a) * dist;
      if (isBotPosWalkable(tx, tz, rBot)) return { x: tx, z: tz };
    }
    return null;
  }

  function isUnitSpotFree(x, z, rBot, selfId, allBots, pad = 0.6) {
    for (let i = 0; i < allBots.length; i += 1) {
      const o = allBots[i];
      if (!o || o.id === selfId || o.hp <= 0) continue;
      const rO = getEffectiveRadius(o);
      const minD = rBot + rO + pad;
      const dx = x - o.x;
      const dz = z - o.z;
      if (dx * dx + dz * dz < minD * minD) return false;
    }
    return true;
  }

  function findCorridorYieldSpot(bot, other, allBots) {
    const r = getEffectiveRadius(bot);
    const toOx = other.x - bot.x;
    const toOz = other.z - bot.z;
    const baseAngle = Math.atan2(toOx, toOz);
    const offsets = [
      Math.PI / 2,
      Math.PI * 0.65,
      -Math.PI / 2,
      -Math.PI * 0.65,
      Math.PI * 0.85,
      -Math.PI * 0.85,
      Math.PI,
    ];
    const dists = [1.6, 2.4, 3.4];
    for (const d of dists) {
      for (const off of offsets) {
        const a = baseAngle + off;
        const tx = bot.x + Math.sin(a) * d;
        const tz = bot.z + Math.cos(a) * d;
        if (!isBotPosWalkable(tx, tz, r)) continue;
        if (!isUnitSpotFree(tx, tz, r, bot.id, allBots, 0.35)) continue;
        const midX = (bot.x + tx) * 0.5;
        const midZ = (bot.z + tz) * 0.5;
        if (!isBotPosWalkable(midX, midZ, r)) continue;
        const movedAside = !isCorridorTight(tx, tz, r) || Math.abs(Math.sin(off)) > 0.6;
        if (movedAside) return { x: tx, z: tz };
      }
    }
    return findWalkableAround(bot.x, bot.z, baseAngle + Math.PI, 2.4, r, [0, 0.45, -0.45, 0.9, -0.9]);
  }

  function hasDirectWalkableLine(ax, az, bx, bz, r) {
    if (!arena?.grid) return true;
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.45) return isBotPosWalkable(bx, bz, r);
    const steps = Math.ceil(dist / 0.45);
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      if (!isBotPosWalkable(ax + dx * t, az + dz * t, r)) return false;
    }
    return true;
  }

  function collectNearbyBlockedCells(bot, allBots, radiusM = 6.0) {
    const blocked = new Set();
    if (!arena?.grid || !Array.isArray(allBots) || allBots.length === 0) return blocked;
    const rSq = radiusM * radiusM;
    const w = arena.width;
    const h = arena.height;
    for (let i = 0; i < allBots.length; i += 1) {
      const o = allBots[i];
      if (!o || o.id === bot.id || o.hp <= 0) continue;
      if (Math.abs((bot.y ?? 0) - (o.y ?? 0)) > 2.0) continue;
      const dx = o.x - bot.x;
      const dz = o.z - bot.z;
      if (dx * dx + dz * dz > rSq) continue;
      const gx = Math.floor(o.x);
      const gz = Math.floor(o.z);
      if (gx >= 0 && gz >= 0 && gx < w && gz < h) {
        blocked.add(gz * w + gx);
      }
    }
    return blocked;
  }

  function navigateToGoal(bot, goalX, goalZ, dt, speedMult, allBots, opts = {}) {
    const r = getEffectiveRadius(bot);
    if (
      !arena?.grid
      || (hasDirectWalkableLine(bot.x, bot.z, goalX, goalZ, r) && !bot._forceReplan && !(bot._detour?.ttl > 0))
    ) {
      bot._navPath = [];
      bot._navPathIdx = 0;
      return stepAutonomousMove(bot, goalX, goalZ, dt, speedMult, allBots);
    }

    const goalChanged = !bot._navGoal || Math.hypot(bot._navGoal.x - goalX, bot._navGoal.z - goalZ) > 2.0;
    const revChanged = bot._navMapRev !== mapRevision;
    const needReplan = !Array.isArray(bot._navPath)
      || bot._navPath.length === 0
      || (bot._navPathIdx ?? 0) >= bot._navPath.length
      || goalChanged
      || revChanged
      || Boolean(bot._forceReplan);

    if (needReplan && flatGrid) {
      const blockedCells = collectNearbyBlockedCells(bot, allBots, 6.0);
      const isVeh = isVehicleChassis(bot.chassisId);
      const useRelaxed = Boolean(opts.allowRelaxedVehicle || bot._relaxedVehicleNav);
      bot._navPath = findPath2DBFS(flatGrid, arena.width, arena.height, bot.x, bot.z, goalX, goalZ, {
        vehicle: useRelaxed ? false : isVeh,
        unitRadius: r,
        sectorGraph,
        avoidIndoor: isVeh,
        indoorMask,
        blockedCells,
      });
      bot._navPathIdx = 0;
      bot._navGoal = { x: goalX, z: goalZ };
      bot._navMapRev = mapRevision;
      bot._forceReplan = false;
    }

    const arrivalR = Math.max(0.55, r * 0.85);
    let wp = null;
    if (Array.isArray(bot._navPath) && bot._navPath.length > 0) {
      while (bot._navPathIdx < bot._navPath.length) {
        const cand = bot._navPath[bot._navPathIdx];
        if (Math.hypot(cand.x - bot.x, cand.z - bot.z) < arrivalR) {
          bot._navPathIdx += 1;
        } else {
          wp = cand;
          break;
        }
      }
    }
    if (wp) {
      return stepAutonomousMove(bot, wp.x, wp.z, dt, speedMult, allBots);
    }
    return stepAutonomousMove(bot, goalX, goalZ, dt, speedMult, allBots);
  }

  function stepAutonomousMove(bot, goalX, goalZ, dt, speedMult = 1.0, allBots = []) {
    const effDt = Math.max(dt, 1 / 120);
    bot._lastSpeedMult = Math.max(0.2, speedMult);
    if (bot._detour && bot._detour.ttl > 0) {
      bot._detour.ttl -= dt;
      const dDetour = Math.hypot(bot._detour.x - bot.x, bot._detour.z - bot.z);
      if (dDetour < 0.55 || bot._detour.ttl <= 0) {
        bot._detour = null;
      }
    }
    const targetX = bot._detour ? bot._detour.x : goalX;
    const targetZ = bot._detour ? bot._detour.z : goalZ;

    const dx = targetX - bot.x;
    const dz = targetZ - bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.35) {
      bot.isMoving = false;
      bot.actualSpeed = 0;
      bot.turnRateVel = 0;
      bot._stuckTimer = 0;
      bot._stuckAccum = 0;
      return false;
    }

    const r = getEffectiveRadius(bot);
    // Smooth corner un-wedging if current radius overlaps a wall tile (#11)
    if (!isBotPosWalkable(bot.x, bot.z, r)) {
      const projected = resolveCircleWallCollision(bot.x, bot.z, r);
      bot.x = projected.x;
      bot.z = projected.z;
    }

    // Predictive tangential steering & narrow-corridor head-on yield (#5)
    let steerX = dx / dist;
    let steerZ = dz / dist;
    if (Array.isArray(allBots) && allBots.length > 0) {
      const inTightCorridor = isCorridorTight(bot.x, bot.z, r);
      const myYieldPrio = getUnitYieldPriority(bot);
      let avoidX = 0;
      let avoidZ = 0;
      for (let i = 0; i < allBots.length; i += 1) {
        const other = allBots[i];
        if (!other || other.id === bot.id || other.hp <= 0) continue;
        if (Math.abs((bot.y ?? 0) - (other.y ?? 0)) > 2.0) continue;
        const rB = getEffectiveRadius(other);
        const toOx = other.x - bot.x;
        const toOz = other.z - bot.z;
        const od = Math.hypot(toOx, toOz);
        const lookDist = r + rB + 2.4;
        if (od < 0.001 || od >= lookDist) continue;
        const forwardDot = (toOx * steerX + toOz * steerZ) / od;
        if (inTightCorridor && !bot._detour && forwardDot > 0.45) {
          const otherPrio = getUnitYieldPriority(other);
          const mustYield = otherPrio > myYieldPrio
            || (otherPrio === myYieldPrio && String(bot.id || '') > String(other.id || ''));
          if (mustYield) {
            const yieldSpot = findCorridorYieldSpot(bot, other, allBots);
            if (yieldSpot) {
              bot._detour = { x: yieldSpot.x, z: yieldSpot.z, ttl: ANTI_AUTOBATTLER_CONFIG.aiDoorwayYieldSec };
            }
          }
        }
        if (od >= r + rB + 1.6 || forwardDot <= 0.1) continue;
        const cross = steerX * toOz - steerZ * toOx;
        const sideSign = Math.abs(cross) > 0.08
          ? (cross > 0 ? 1 : -1)
          : (String(bot.id || '') < String(other.id || '') ? 1 : -1);
        const tangX = -steerZ * sideSign;
        const tangZ = steerX * sideSign;
        const weight = Math.max(0, 1 - od / (r + rB + 1.6)) * (0.65 + forwardDot * 0.9);
        avoidX += tangX * weight;
        avoidZ += tangZ * weight;
      }
      if (Math.abs(avoidX) > 1e-4 || Math.abs(avoidZ) > 1e-4) {
        const bx = steerX + avoidX * 1.15;
        const bz = steerZ + avoidZ * 1.15;
        const bl = Math.hypot(bx, bz) || 1;
        steerX = bx / bl;
        steerZ = bz / bl;
      }
    }

    const prevYaw = bot.yaw ?? 0;
    const moveYaw = Math.atan2(-steerX, -steerZ);
    const moveTurnRate = CHASSIS_TURN_RATES[bot.chassisId] ?? 6.5;
    const isVehicle = VEHICLE_TURN_BEFORE_MOVE.has(bot.chassisId);
    if (isVehicle || AIM_LOCK_CHASSIS_SET.has(bot.chassisId)) {
      bot.yaw = rotateTowardsAngle(prevYaw, moveYaw, moveTurnRate * 1.45 * dt);
    } else {
      bot.yaw = moveYaw;
    }
    const yawDiff = Math.abs(normalizeAngle(moveYaw - bot.yaw));
    const speedScale = !isVehicle
      ? 1.0
      : (yawDiff <= TURN_FULL_SPEED_RAD ? 1.0 : (yawDiff <= TURN_CREEP_MAX_RAD ? TURN_CREEP_SPEED_SCALE : 0.0));
    const canAdvance = speedScale > 0;

    const startX = bot.x;
    const startZ = bot.z;
    const baseSpeed = CROWD_SEPARATION_CONFIG.baseMoveSpeedMps
      * (CHASSIS_STATS[bot.chassisId]?.speed ?? 1.0)
      * Math.max(0.2, speedMult);
    const step = canAdvance ? Math.min(dist, baseSpeed * speedScale * dt) : 0;
    if (step > 0) {
      let mx = steerX * step;
      let mz = steerZ * step;

      // Hard non-penetration move guard: project out inward component toward close allies
      if (Array.isArray(allBots) && allBots.length > 0) {
        for (let i = 0; i < allBots.length; i += 1) {
          const other = allBots[i];
          if (!other || other.id === bot.id || other.hp <= 0) continue;
          if (Math.abs((bot.y ?? 0) - (other.y ?? 0)) > 2.0) continue;
          const rB = getEffectiveRadius(other);
          const allowCorridorGap = (!isVehicleChassis(bot.chassisId) || !isVehicleChassis(other.chassisId))
            && (isCorridorTight(bot.x, bot.z, r) || isCorridorTight(other.x, other.z, rB));
          const minSep = r + rB + (allowCorridorGap ? CROWD_SEPARATION_CONFIG.corridorMinGapM : 0.95);
          const curDx = bot.x - other.x;
          const curDz = bot.z - other.z;
          const nextDx = (bot.x + mx) - other.x;
          const nextDz = (bot.z + mz) - other.z;
          const curDist = Math.hypot(curDx, curDz);
          const nextDist = Math.hypot(nextDx, nextDz);
          if (nextDist < minSep && nextDist < curDist) {
            const nx = curDist > 0.001 ? curDx / curDist : 1;
            const nz = curDist > 0.001 ? curDz / curDist : 0;
            const inward = mx * nx + mz * nz;
            if (inward < 0) {
              mx -= nx * inward;
              mz -= nz * inward;
            }
          }
        }
      }

      const resolved = resolveCircleWallCollision(bot.x + mx, bot.z + mz, r);
      bot.x = resolved.x;
      bot.z = resolved.z;
    }

    // Mass-weighted, dt-scaled surface-gap separation + right-hand tangential slide (#28)
    if (Array.isArray(allBots) && allBots.length > 0) {
      const maxPush = CROWD_SEPARATION_CONFIG.maxPushSpeedMps * effDt;
      const tangWeight = CROWD_SEPARATION_CONFIG.tangentialRightFlowWeight;
      const mSelf = getBotMass(bot);
      for (const other of allBots) {
        if (!other || other.id === bot.id || other.hp <= 0) continue;
        if (Math.abs((bot.y ?? 0) - (other.y ?? 0)) > 2.0) continue;
        const rB = getEffectiveRadius(other);
        const ox = bot.x - other.x;
        const oz = bot.z - other.z;
        const od = Math.hypot(ox, oz);
        const allowCorridorGap = (!isVehicleChassis(bot.chassisId) || !isVehicleChassis(other.chassisId))
          && (isCorridorTight(bot.x, bot.z, r) || isCorridorTight(other.x, other.z, rB));
        const minDist = r + rB + (allowCorridorGap ? CROWD_SEPARATION_CONFIG.corridorMinGapM : MIN_SURFACE_GAP);
        if (od > 0.001 && od < minDist) {
          const mOther = getBotMass(other);
          const wSelf = mOther / (mSelf + mOther);
          const nx = ox / od;
          const nz = oz / od;
          const tx = -nz;
          const tz = nx;
          const push = Math.min(maxPush, minDist - od) * wSelf;
          const resolved = resolveCircleWallCollision(
            bot.x + nx * push + tx * push * tangWeight,
            bot.z + nz * push + tz * push * tangWeight,
            r,
          );
          bot.x = resolved.x;
          bot.z = resolved.z;
        }
      }
    }

    // #5 Global windowed stuck detector (0.55s window) with 3 recovery tiers
    if (canAdvance && dist > 0.5) {
      if (!Number.isFinite(bot._stuckAnchorX) || !Number.isFinite(bot._stuckAnchorZ)) {
        bot._stuckAnchorX = bot.x;
        bot._stuckAnchorZ = bot.z;
        bot._stuckAccum = 0;
      }
      bot._stuckAccum = (bot._stuckAccum ?? 0) + dt;
      if (bot._stuckAccum >= 0.55) {
        const winMoved = Math.hypot(bot.x - bot._stuckAnchorX, bot.z - bot._stuckAnchorZ);
        if (winMoved < 0.22) {
          const tier = Math.min(3, (bot._stuckTier ?? 0) + 1);
          bot._stuckTier = tier;
          const goalAngle = Math.atan2(dx, dz);
          const sign = bot._detourSign ?? (((bot.id?.length ?? 0) % 2 === 0) ? 1 : -1);
          bot._detourSign = -sign;

          // Tier 1+: invalidate cached paths & force BFS replan with blockedCells
          bot._forceReplan = true;
          bot._navPath = [];
          bot._navPathIdx = 0;
          bot.aiPath = [];
          bot.aiPathIdx = 0;
          bot._lastIntentSeq = -1;

          if (tier === 1 && isVehicle) {
            const away = findWalkableAround(bot.x, bot.z, goalAngle + Math.PI, Math.max(0.6, r * 0.6), r, [0, 0.7, -0.7, 1.4, -1.4]);
            if (away) {
              const adj = resolveCircleWallCollision(
                bot.x + (away.x - bot.x) * 0.35,
                bot.z + (away.z - bot.z) * 0.35,
                r,
              );
              bot.x = adj.x;
              bot.z = adj.z;
            }
          }

          if (tier >= 2) {
            const angles = [
              sign * (Math.PI / 3),
              -sign * (Math.PI / 3),
              sign * (Math.PI / 2),
              -sign * (Math.PI / 2),
              sign * ((2 * Math.PI) / 3),
              -sign * ((2 * Math.PI) / 3),
              Math.PI,
            ];
            const detourDist = tier >= 3
              ? Math.max(4.0, Math.min(7.5, r * 5.0))
              : Math.max(2.5, Math.min(5.5, r * 3.5));
            let picked = null;
            for (const aOff of angles) {
              const a = goalAngle + aOff;
              const midX = bot.x + Math.sin(a) * (detourDist * 0.5);
              const midZ = bot.z + Math.cos(a) * (detourDist * 0.5);
              const farX = bot.x + Math.sin(a) * detourDist;
              const farZ = bot.z + Math.cos(a) * detourDist;
              if (isBotPosWalkable(midX, midZ, r) && isBotPosWalkable(farX, farZ, r) && isUnitSpotFree(farX, farZ, r, bot.id, allBots, 0.45)) {
                picked = { x: farX, z: farZ, ttl: tier >= 3 ? 1.8 : 1.5 };
                break;
              }
            }
            if (!picked) {
              for (const aOff of angles) {
                const a = goalAngle + aOff;
                const farX = bot.x + Math.sin(a) * detourDist;
                const farZ = bot.z + Math.cos(a) * detourDist;
                if (isBotPosWalkable(farX, farZ, r)) {
                  picked = { x: farX, z: farZ, ttl: tier >= 3 ? 1.5 : 1.2 };
                  break;
                }
              }
            }
            if (picked) {
              bot._detour = picked;
            } else {
              const px = -dz / dist;
              const pz = dx / dist;
              const resolved = resolveCircleWallCollision(
                bot.x + px * sign * Math.max(0.18, step),
                bot.z + pz * sign * Math.max(0.18, step),
                r,
              );
              bot.x = resolved.x;
              bot.z = resolved.z;
            }
            if (tier >= 3) {
              bot._relaxedVehicleNav = true;
            }
          }
        } else if (winMoved >= 0.45) {
          bot._stuckTier = 0;
          bot._relaxedVehicleNav = false;
        }
        bot._stuckAnchorX = bot.x;
        bot._stuckAnchorZ = bot.z;
        bot._stuckAccum = 0;
      }
    } else {
      bot._stuckAnchorX = bot.x;
      bot._stuckAnchorZ = bot.z;
      bot._stuckAccum = 0;
    }

    // #10 Animations only run on real delta movement or real turning
    const netProgress = Math.hypot(bot.x - startX, bot.z - startZ);
    const actualSpeed = netProgress / Math.max(dt, 1e-4);
    const turnRateVel = normalizeAngle(bot.yaw - prevYaw) / Math.max(dt, 1e-4);
    bot.actualSpeed = actualSpeed;
    bot.turnRateVel = turnRateVel;
    bot.isMoving = actualSpeed > 0.08;
    if (bot.isMoving) {
      bot.walkPhase = (bot.walkPhase ?? 0) + dt * 9.0 * Math.max(0.4, Math.min(1.6, actualSpeed / 4.2));
    }
    return true;
  }

  // #9/#15: Only real Team Home Zones heal — NEVER individual b.homePos spawn points
  function getTeamHomeZone(b) {
    if ((b.team === 'TEAM_BLUE' || b.ownerSlot === 0 || b.ownerSlot === 1) && arena?.startZone) {
      return {
        cx: arena.startZone.cx,
        cz: arena.startZone.cz,
        x0: arena.startZone.x0,
        z0: arena.startZone.z0,
        x1: arena.startZone.x1,
        z1: arena.startZone.z1,
        radius: 4.5,
      };
    }
    if (
      b.team === 'TEAM_RED'
      && arena?.enemyHomeZone
      && arena.enemyHomeZone.active !== false
      && Number.isFinite(arena.enemyHomeZone.cx)
      && Number.isFinite(arena.enemyHomeZone.cz)
    ) {
      return {
        cx: arena.enemyHomeZone.cx,
        cz: arena.enemyHomeZone.cz,
        x0: arena.enemyHomeZone.x0,
        z0: arena.enemyHomeZone.z0,
        x1: arena.enemyHomeZone.x1,
        z1: arena.enemyHomeZone.z1,
        radius: 4.5,
      };
    }
    return null;
  }

  function isBotInHomeZone(b, home) {
    if (!home) return false;
    if (Number.isFinite(home.x0) && Number.isFinite(home.x1) && Number.isFinite(home.z0) && Number.isFinite(home.z1)) {
      return b.x >= home.x0 - 0.5 && b.x <= home.x1 + 0.5 && b.z >= home.z0 - 0.5 && b.z <= home.z1 + 0.5;
    }
    return Math.hypot(b.x - home.cx, b.z - home.cz) <= (home.radius ?? 4.5);
  }

  function pickDeepHomeSlot(bot, homeZone, allBots) {
    if (!homeZone) return null;
    if (!Number.isFinite(homeZone.x0) || !Number.isFinite(homeZone.x1) || !Number.isFinite(homeZone.z0) || !Number.isFinite(homeZone.z1)) {
      return { x: homeZone.cx, z: homeZone.cz };
    }
    const r = getEffectiveRadius(bot);
    const pad = Math.max(0.8, r + 0.3);
    const minX = homeZone.x0 + pad;
    const maxX = Math.max(minX, homeZone.x1 + 1 - pad);
    const spanZ = Math.max(0.5, (homeZone.z1 + 1) - homeZone.z0 - pad * 2);
    const arenaMidZ = (arena?.height ?? 40) * 0.5;
    const towardSouth = homeZone.cz >= arenaMidZ;
    const deepZ = towardSouth
      ? homeZone.z0 + pad + spanZ * HOME_ZONE_CONFIG.deepSlotInsetRatio
      : homeZone.z1 + 1 - pad - spanZ * HOME_ZONE_CONFIG.deepSlotInsetRatio;
    const idStr = String(bot.id ?? '');
    let hash = 0;
    for (let i = 0; i < idStr.length; i += 1) {
      hash = (hash * 31 + idStr.charCodeAt(i)) >>> 0;
    }
    const fracX = (hash % 1000) / 1000;
    const baseX = minX + (maxX - minX) * fracX;
    const offsets = [
      [0, 0], [1.6, 0], [-1.6, 0], [0, towardSouth ? 1.2 : -1.2],
      [3.0, 0], [-3.0, 0], [1.6, towardSouth ? -1.2 : 1.2], [-1.6, towardSouth ? -1.2 : 1.2],
    ];
    for (const [ox, oz] of offsets) {
      const tx = Math.max(minX, Math.min(maxX, baseX + ox));
      const tz = Math.max(homeZone.z0 + pad, Math.min(homeZone.z1 + 1 - pad, deepZ + oz));
      if (isBotPosWalkable(tx, tz, r) && isUnitSpotFree(tx, tz, r, bot.id, allBots, 0.45)) {
        return { x: tx, z: tz };
      }
    }
    return { x: homeZone.cx, z: homeZone.cz };
  }

  function computeHomeSafety(bot, allBots, weapons, isDrone) {
    const lastHit = Number.isFinite(bot.lastHitAt) ? bot.lastHitAt : bot.lastHitTime;
    const hitRecently = Number.isFinite(lastHit) && lastHit >= 0 && (simTime - lastHit) <= HOME_ZONE_CONFIG.hitPauseSec;
    const fromY = isDrone ? (bot.y ?? 4.0) : (bot.y ?? 0) + 1.2;
    let enemyThreatClose = false;
    for (const other of allBots) {
      if (!other || other.hp <= 0 || other.team === bot.team) continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (d <= HOME_ZONE_CONFIG.threatAbortDistM) {
        if (!weapons?.checkLineOfSight || weapons.checkLineOfSight(
          { x: bot.x, y: fromY, z: bot.z },
          { x: other.x, y: (other.y ?? 0) + 1.2, z: other.z },
          { grid: arena?.grid },
        )) {
          enemyThreatClose = true;
          break;
        }
      }
    }
    return { hitRecently, enemyThreatClose, abortHomeRecharge: hitRecently || enemyThreatClose };
  }

  function updateAegisShieldRecharge(bot, dt, { atHome, abortHomeRecharge }) {
    if (!bot || bot.chassisId !== 'aegis') return;
    if (!Number.isFinite(bot.aegisShieldMaxHp) || bot.aegisShieldMaxHp <= 0) {
      bot.aegisShieldMaxHp = AEGIS_SHIELD_CONFIG.maxHp;
    }
    if (!Number.isFinite(bot.aegisShieldHp)) {
      bot.aegisShieldHp = bot.aegisShieldMaxHp;
    }
    const safeHome = Boolean(atHome && !abortHomeRecharge);
    const delay = safeHome ? AEGIS_SHIELD_CONFIG.homeZoneDelaySec : AEGIS_SHIELD_CONFIG.rechargeDelaySec;
    const lastHit = Number.isFinite(bot.aegisShieldLastHitAt) ? bot.aegisShieldLastHitAt : -99;
    if (simTime - lastHit >= delay && bot.aegisShieldHp < bot.aegisShieldMaxHp) {
      const rate = AEGIS_SHIELD_CONFIG.rechargeRatePerSec * (safeHome ? AEGIS_SHIELD_CONFIG.homeZoneRegenMult : 1.0);
      bot.aegisShieldHp = Math.min(bot.aegisShieldMaxHp, bot.aegisShieldHp + rate * dt);
      if (bot.aegisShieldBroken && bot.aegisShieldHp > 0) {
        bot.aegisShieldBroken = false;
        bot.aegisShieldActive = true;
      }
    }
  }

  function rechargeBotAtHome(b, stepDt) {
    if (b.maxHp > 0 && b.hp < b.maxHp) {
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * HOME_ZONE_CONFIG.hpRegenRatePerSec * stepDt);
    }
    if (b.weaponStates && typeof b.weaponStates === 'object') {
      let totalCur = 0;
      let totalCap = 0;
      for (const [wId, st] of Object.entries(b.weaponStates)) {
        const def = getWeapon(st.id ?? wId);
        if (!def || def.infiniteAmmo || !Number.isFinite(def.magSize)) continue;
        const maxRes = Number.isFinite(def.maxReserve) ? def.maxReserve : 0;
        const cap = Math.max(1, def.magSize + maxRes);
        const cur = Math.max(0, Number(st.mag ?? 0) + (Number.isFinite(st.reserve) ? Number(st.reserve) : 0));
        const add = cap * HOME_ZONE_CONFIG.ammoRegenRatePerSec * stepDt;
        const nextTotal = Math.min(cap, cur + add);
        const nextMag = Math.min(def.magSize, nextTotal);
        const nextRes = Math.max(0, Math.min(maxRes, nextTotal - nextMag));
        st.mag = nextMag;
        if (Number.isFinite(st.reserve)) st.reserve = nextRes;
        if (wId === (b.activeWeaponId ?? wId) || totalCap === 0) {
          totalCur = nextTotal;
          totalCap = cap;
        }
      }
      if (totalCap > 0) {
        b.ammoRatio = Math.max(0, Math.min(1, totalCur / totalCap));
      }
    }
  }

  function resetHomeRechargeState(b) {
    b.isRechargingAtHome = false;
    b._homeParkingSlot = null;
    b._navPath = [];
    b._navPathIdx = 0;
    if (b.directCommand?.type === 'RETREAT') {
      b.directCommand = null;
    }
    if (lastIntents.get(b.id)?.actionCmd === 'A_RETREAT') {
      lastIntents.delete(b.id);
      b.lastFiredChipId = null;
      b.lastChipSwitchAt = -10;
      b._lastIntentSeq = -1;
      b.aiPath = [];
      b.aiPathIdx = 0;
    }
  }

  function executeJuggernautOverload(bot, allBots, { weapons, worldRenderer, envSystem, onDeath, onBotDamagedCb, onTileChanged, possession }) {
    bot.overloadActive = false;
    bot._overloadDetonated = true;
    const blastRadius = 6.0;
    const blastDmg = 120;
    const impact = { x: bot.x, y: (bot.y ?? 0) + 0.8, z: bot.z };

    for (const other of allBots) {
      if (!other || other.id === bot.id || other.hp <= 0) continue;
      if (Math.hypot(other.x - bot.x, other.z - bot.z) <= blastRadius) {
        if (weapons?.applyDamageToBot) {
          const res = weapons.applyDamageToBot(other, blastDmg, bot, impact, 'A_OVERLOAD', false, onDeath);
          if (res.damage > 0) onBotDamagedCb?.(other, res.damage, impact, bot);
        } else if (!other.godMode) {
          other.hp = Math.max(0, other.hp - blastDmg);
          other.lastHitAt = simTime;
          onBotDamagedCb?.(other, blastDmg, impact, bot);
          if (other.hp === 0) {
            onDeath?.(other, bot);
          }
        }
      }
    }

    if (arena?.grid) {
      const minGx = Math.max(1, Math.floor(bot.x - blastRadius));
      const maxGx = Math.min(arena.width - 2, Math.ceil(bot.x + blastRadius));
      const minGz = Math.max(1, Math.floor(bot.z - blastRadius));
      const maxGz = Math.min(arena.height - 2, Math.ceil(bot.z + blastRadius));
      for (let gz = minGz; gz <= maxGz; gz += 1) {
        for (let gx = minGx; gx <= maxGx; gx += 1) {
          if (Math.hypot((gx + 0.5) - bot.x, (gz + 0.5) - bot.z) > blastRadius) continue;
          const tile = arena.grid[gz]?.[gx];
          if (tile === TILE.BREACH_WALL || tile === TILE.LOW_WALL || tile === TILE.GATE) {
            worldRenderer?.updateTile?.(gx, gz, TILE.FLOOR);
            notifyTileChanged(gx, gz, TILE.FLOOR);
            onTileChanged?.(gx, gz, TILE.FLOOR);
          }
        }
      }
    }

    worldRenderer?.spawnBotExplosion?.({
      x: bot.x,
      y: bot.y ?? 0,
      z: bot.z,
      radius: 2.2,
      chassisId: bot.chassisId,
    });
    envSystem?.stampExplosionScorch?.(bot.x, bot.z, 3.5);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'breach_blast', x: bot.x, z: bot.z });

    bot.sentToRepairBay = true;
    bot.hp = 0;
    bot.isMoving = false;
    bot.actualSpeed = 0;
    if (onDeath) onDeath(bot, bot);
    else possession?.onBotDeath?.(bot, bot);
  }

  function findProtectiveDomeTarget(bot, allBots, activeDomes = []) {
    if (!bot || bot.maxHp <= 0 || bot.hp / bot.maxHp >= DOME_SHIELD_CONFIG.aiRetreatHpRatio) return null;
    if (!Array.isArray(activeDomes) || activeDomes.length === 0) return null;
    let best = null;
    let bestDist = DOME_SHIELD_CONFIG.aiRetreatMaxDistM;
    for (const dome of activeDomes) {
      if (!dome || dome.active === false || dome.team !== bot.team) continue;
      if ((dome.remainingSec ?? 0) <= 0.5 || (dome.coreHp ?? 1) <= 0 || (Number.isFinite(dome.hp) && dome.hp <= 0)) continue;
      const d = dist2D(bot.x, bot.z, dome.x, dome.z);
      if (d > bestDist) continue;
      const domeR = dome.radius ?? DOME_SHIELD_CONFIG.radius;
      let occupants = 0;
      for (const ally of allBots) {
        if (!ally || ally.id === bot.id || ally.hp <= 0 || ally.team !== bot.team) continue;
        if (dist2D(ally.x, ally.z, dome.x, dome.z) <= domeR + 0.6 || ally._retreatDomeId === dome.id) {
          occupants += 1;
        }
      }
      if (occupants >= DOME_SHIELD_CONFIG.aiMaxBotsPerDome) continue;
      bestDist = d;
      best = { dome, dist: d, inside: d < domeR * 0.85 };
    }
    return best;
  }

  function findOpportunisticPickupTarget(bot, itemsSystem, weapons, smokeClouds = []) {
    if (!bot || bot.maxHp <= 0 || !weapons) return null;
    const hpRatio = bot.hp / bot.maxHp;
    const ammoRatio = bot.ammoRatio ?? 1;
    const isUrgentHp = hpRatio < AI_PICKUP_CONFIG.urgentHpRatio;
    const isUrgentAmmo = ammoRatio < AI_PICKUP_CONFIG.urgentAmmoRatio;
    const isFreeMove = !bot.isFiring;
    const needsHp = isUrgentHp || (isFreeMove && hpRatio < AI_PICKUP_CONFIG.freeMoveHpRatio);
    const needsAmmo = isUrgentAmmo || (isFreeMove && ammoRatio < AI_PICKUP_CONFIG.freeMoveAmmoRatio);
    if (!needsHp && !needsAmmo) return null;

    const maxDist = AI_PICKUP_CONFIG.maxDistM;
    const fromEye = { x: bot.x, y: (bot.y ?? 0) + 1.2, z: bot.z };
    let best = null;
    let bestScore = Infinity;

    for (const drop of itemsSystem?.getDrops?.() ?? []) {
      if (!drop || drop.collected) continue;
      const isMed = drop.itemId === 'MEDKIT';
      const isAmmo = drop.itemId === 'AMMO_BOX' || drop.itemId === 'AMMO_CRATE';
      if ((!isMed || !needsHp) && (!isAmmo || !needsAmmo)) continue;
      const d = dist2D(bot.x, bot.z, drop.x, drop.z);
      if (d > maxDist) continue;
      const losOk = weapons.checkLineOfSight
        ? weapons.checkLineOfSight(fromEye, { x: drop.x, y: 0.6, z: drop.z }, {
          grid: arena?.grid,
          smokeClouds,
          allowBreakableSightline: false,
        })
        : true;
      if (!losOk) continue;
      const urgencyBoost = (isMed && isUrgentHp) || (isAmmo && isUrgentAmmo) ? 0.65 : 1.0;
      const score = d * urgencyBoost;
      if (score < bestScore) {
        bestScore = score;
        best = { x: drop.x, z: drop.z, kind: drop.itemId, dist: d };
      }
    }

    // Check nearby TILE.MED_PAD when HP is needed and bot hasn't been hit in >3.0s
    const lastHit = Number.isFinite(bot.lastHitAt) ? bot.lastHitAt : -99;
    if (needsHp && arena?.grid?.length && (simTime - lastHit) > MED_PAD_CONFIG.hitPauseSec) {
      const tx = Math.floor(bot.x);
      const tz = Math.floor(bot.z);
      const rad = Math.ceil(maxDist);
      for (let gz = Math.max(1, tz - rad); gz <= Math.min(arena.height - 2, tz + rad); gz += 1) {
        for (let gx = Math.max(1, tx - rad); gx <= Math.min(arena.width - 2, tx + rad); gx += 1) {
          if (arena.grid[gz][gx] !== TILE.MED_PAD) continue;
          const px = gx + 0.5;
          const pz = gz + 0.5;
          const d = dist2D(bot.x, bot.z, px, pz);
          if (d > maxDist) continue;
          const losOk = weapons.checkLineOfSight
            ? weapons.checkLineOfSight(fromEye, { x: px, y: 0.6, z: pz }, {
              grid: arena?.grid,
              smokeClouds,
              allowBreakableSightline: false,
            })
            : true;
          if (!losOk) continue;
          const score = d * (isUrgentHp ? 0.72 : 1.05);
          if (score < bestScore) {
            bestScore = score;
            best = { x: px, z: pz, kind: 'MED_PAD', dist: d };
          }
        }
      }
    }
    return best;
  }

  function stepAutonomousBots(dt, allBots, ctx = {}, shouldScan = false, scanGroup = 0) {
    const enabled = typeof ctx.aiEnabled === 'boolean' ? ctx.aiEnabled : aiEnabled;
    if (!enabled || !Array.isArray(allBots) || allBots.length === 0) return;

    const weapons = ctx.weaponsSystem ?? defaultWeaponsSystem;
    const worldRenderer = ctx.worldRenderer ?? defaultWorldRenderer;
    const possession = ctx.possessionController ?? defaultPossession;
    const envSystem = ctx.environmentSystem ?? lastEnvSystem;
    const itemsSystem = ctx.itemsSystem ?? null;
    const sapperSystem = ctx.sapperSystem ?? null;
    const wreckSystem = ctx.wreckSystem ?? null;
    const activeDomes = ctx.domes ?? itemsSystem?.getActiveDomes?.() ?? [];
    const activeSmokeClouds = itemsSystem?.getSmokeClouds?.() ?? [];
    const onDeath = typeof ctx.onBotDeath === 'function' ? ctx.onBotDeath : defaultOnBotDeath;
    const onBotDamagedCb = typeof ctx.onBotDamaged === 'function' ? ctx.onBotDamaged : defaultOnBotDamaged;
    const onTileChanged = typeof ctx.onTileChanged === 'function' ? ctx.onTileChanged : defaultOnTileChanged;
    const activeIds = possession?.getActiveBotIds?.() ?? new Set();

    for (let i = 0; i < allBots.length; i += 1) {
      const bot = allBots[i];
      if (!bot || bot.hp <= 0) continue;
      bot.simTime = simTime;
      const isDrone = isFlyingDroneBot(bot);

      // Player-controlled / active-slot bots still receive safe Home-Zone regen, ammo refill & Aegis shield recharge
      if (bot.isPlayerControlled || activeIds.has(bot.id)) {
        const pHome = getTeamHomeZone(bot);
        const pAtHome = isBotInHomeZone(bot, pHome);
        const pSafety = computeHomeSafety(bot, allBots, weapons, isDrone);
        if (pHome && pAtHome && !pSafety.abortHomeRecharge) {
          rechargeBotAtHome(bot, dt);
        }
        updateAegisShieldRecharge(bot, dt, { atHome: pAtHome, abortHomeRecharge: pSafety.abortHomeRecharge });
        continue;
      }

      bot.turnRateVel = 0;
      bot._retreatDomeId = null;
      if (TURRET_CHASSIS_SET.has(bot.chassisId) && typeof bot.turretYaw !== 'number') {
        bot.turretYaw = bot.yaw ?? 0;
      }

      if (isDrone && (bot.y ?? 0) < 3.0) {
        bot.y = Math.max(3.0, CHASSIS_STATS[bot.chassisId]?.flightElevation ?? CHASSIS_STATS[bot.chassisId]?.flightAltitude ?? 4.0);
      }

      if (bot.markedTimer > 0) bot.markedTimer = Math.max(0, bot.markedTimer - dt);
      if ((bot.tauntTimer ?? 0) > 0) {
        bot.tauntTimer = Math.max(0, bot.tauntTimer - dt);
        if (bot.tauntTimer === 0) bot.tauntedById = null;
      }

      // Clear expired WAIT command
      if (bot.directCommand && simTime >= bot.directCommand.expiresAt) {
        bot.directCommand = null;
      }

      // Active A_OVERLOAD countdown (juggernaut reactor detonation)
      if (bot.overloadActive) {
        bot.overloadTimer = Math.max(0, (bot.overloadTimer ?? 1.5) - dt);
        bot.isMoving = false;
        bot.actualSpeed = 0;
        if (bot.overloadTimer <= 0) {
          executeJuggernautOverload(bot, allBots, { weapons, worldRenderer, envSystem, onDeath, onBotDamagedCb, onTileChanged, possession });
        }
        continue;
      }

      const activeWpnDef = weapons?.resolveActiveWeaponDef?.(bot)?.def
        ?? (bot.activeWeaponId ? getWeapon(bot.activeWeaponId) : null);
      const activeDeployInfo = activeWpnDef
        ? (weapons?.resolveMortarDeploy?.(bot, activeWpnDef) ?? resolveWeaponEffectiveRanges(bot, activeWpnDef))
        : { isDeployed: false, maxRange: 40 };
      const isIndirectMortar = Boolean(activeWpnDef?.indirectArc)
        || bot.chassisId === 'mortar'
        || bot.chassisId === 'heavy_mortar_walker';

      // Staggered target scan (0.2s) with smoke LOS block & allowBreakableSightline
      if (shouldScan && (i % PERF_CONFIG.staggerGroups === scanGroup || !bot.aiState)) {
        const sight = Math.max(
          CHASSIS_STATS[bot.chassisId]?.sightRange ?? 20,
          isIndirectMortar ? (activeDeployInfo.isDeployed ? activeDeployInfo.maxRange : (activeWpnDef?.optimalRange ?? 35)) : 0,
        );
        let nearestEnemy = null;
        let nearestDist = sight;
        const fromY = isDrone ? (bot.y ?? 4.0) : (bot.y ?? 0) + 1.4;
        const taunter = bot.tauntedById ? lastBotsById.get(bot.tauntedById) : null;
        if (taunter && taunter.hp > 0 && taunter.team !== bot.team) {
          nearestEnemy = taunter;
        } else {
          for (const other of allBots) {
            if (!other || other.hp <= 0 || other.team === bot.team) continue;
            const d = Math.hypot(other.x - bot.x, other.z - bot.z);
            if (d < nearestDist) {
              const otherIsDrone = isFlyingDroneBot(other);
              const toY = otherIsDrone ? (other.y ?? 4.0) : (other.y ?? 0) + 1.4;
              if (isIndirectMortar || !weapons?.checkLineOfSight || weapons.checkLineOfSight(
                { x: bot.x, y: fromY, z: bot.z },
                { x: other.x, y: toY, z: other.z },
                { grid: arena?.grid, smokeClouds: activeSmokeClouds, allowBreakableSightline: true },
              )) {
                nearestDist = d;
                nearestEnemy = other;
              }
            }
          }
        }
        bot.aiTargetId = nearestEnemy?.id ?? null;
        bot.aiState = nearestEnemy ? 'ENGAGE' : 'IDLE';
      }

      // Trigger alarm offer if friendly bot is low HP
      if (bot.ownerSlot === 0 && bot.maxHp > 0 && bot.hp / bot.maxHp < 0.35) {
        possession?.triggerAlarmOffer?.(0, bot, 'C_HP_BELOW');
      }

      let intent = lastIntents.get(bot.id) ?? null;

      // Trigger A_OVERLOAD start for juggernaut before Prio-5 retreat overrides it
      if (intent?.actionCmd === 'A_OVERLOAD' && bot.chassisId === 'juggernaut' && !bot.overloadActive && !bot._overloadDetonated) {
        bot.overloadActive = true;
        bot.overloadTimer = 1.5;
        bot.isMoving = false;
        bot.actualSpeed = 0;
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'overload_alarm', x: bot.x, z: bot.z });
        continue;
      }

      // #9/#15: Compute Home safety BEFORE rechargeBotAtHome (0 HP/s under fire!)
      const homeZone = getTeamHomeZone(bot);
      const atHome = isBotInHomeZone(bot, homeZone);
      const { abortHomeRecharge } = computeHomeSafety(bot, allBots, weapons, isDrone);
      if (homeZone && atHome && !abortHomeRecharge) {
        rechargeBotAtHome(bot, dt);
      }
      updateAegisShieldRecharge(bot, dt, { atHome, abortHomeRecharge });

      // #8: Ready threshold raised to >=95% HP & >=80% ammo; clean reset of RETREAT & stale A_RETREAT
      const hpRatioNow = bot.maxHp > 0 ? bot.hp / bot.maxHp : 1;
      const ammoRatioNow = bot.ammoRatio ?? 1;
      const readyToReturn = hpRatioNow >= HOME_ZONE_CONFIG.readyHpRatio && ammoRatioNow >= HOME_ZONE_CONFIG.readyAmmoRatio;

      if (bot.isRechargingAtHome && (readyToReturn || abortHomeRecharge)) {
        if (readyToReturn) {
          resetHomeRechargeState(bot);
          intent = lastIntents.get(bot.id) ?? null;
        } else {
          bot.isRechargingAtHome = false;
          bot._homeParkingSlot = null;
        }
      } else if (homeZone && atHome && readyToReturn && (bot.directCommand?.type === 'RETREAT' || intent?.actionCmd === 'A_RETREAT')) {
        resetHomeRechargeState(bot);
        intent = lastIntents.get(bot.id) ?? null;
      }

      const leader = possession?.getActive?.(bot.ownerSlot ?? 0)
        ?? allBots.find((b) => b && b.hp > 0 && b.isPlayerControlled && (b.ownerSlot ?? 0) === (bot.ownerSlot ?? 0))
        ?? null;
      const cmd = bot.directCommand;
      const target = bot.aiTargetId ? lastBotsById.get(bot.aiTargetId) : null;
      const manualRetreat = cmd?.type === 'RETREAT';
      const prio5Retreat = Boolean(hasPrio5Emergency(bot));
      const chipHpOrAmmoRetreat = Boolean(
        homeZone
        && intent?.actionCmd === 'A_RETREAT'
        && Array.isArray(intent.conditions)
        && intent.conditions.some((c) => c === 'C_HP_BELOW' || c === 'C_AMMO_EMPTY' || c === 'C_AMMO_LOW'),
      );
      const activeRetreat = manualRetreat || prio5Retreat || chipHpOrAmmoRetreat;
      const continueHomeRecharge = Boolean(bot.isRechargingAtHome && !abortHomeRecharge && !readyToReturn);
      let mortarBlockedOrFar = false;

      if (homeZone && activeRetreat && !atHome) {
        if (!bot._homeParkingSlot) {
          bot._homeParkingSlot = pickDeepHomeSlot(bot, homeZone, allBots);
        }
        const slot = bot._homeParkingSlot ?? homeZone;
        navigateToGoal(bot, slot.x ?? homeZone.cx, slot.z ?? homeZone.cz, dt, 1.15, allBots, {
          allowRelaxedVehicle: Boolean(bot._relaxedVehicleNav),
        });
      } else if (homeZone && atHome && (activeRetreat || continueHomeRecharge) && !abortHomeRecharge && !readyToReturn) {
        bot.isRechargingAtHome = true;
        if (!bot._homeParkingSlot) {
          bot._homeParkingSlot = pickDeepHomeSlot(bot, homeZone, allBots);
        }
        const slot = bot._homeParkingSlot ?? { x: homeZone.cx, z: homeZone.cz };
        const dSlot = Math.hypot((slot.x ?? homeZone.cx) - bot.x, (slot.z ?? homeZone.cz) - bot.z);
        if (dSlot > Math.max(1.2, getEffectiveRadius(bot) * 1.1)) {
          navigateToGoal(bot, slot.x ?? homeZone.cx, slot.z ?? homeZone.cz, dt, 0.9, allBots);
        } else {
          bot.isMoving = false;
          bot.actualSpeed = 0;
        }
      } else if (cmd?.type === 'WAIT') {
        bot.isMoving = false;
        bot.actualSpeed = 0;
      } else if (cmd?.type === 'FOLLOW' && leader) {
        // 140° semicircle formation around leader; shield bots prioritized front/side
        const followers = allBots
          .filter((b) => b && b.hp > 0 && b.ownerSlot === bot.ownerSlot && b.id !== leader.id && b.directCommand?.type === 'FOLLOW')
          .sort((a, b) => {
            const aShield = (a.chassisId === 'aegis' || a.aegisShieldActive || (a.shieldHits ?? 0) > 0) ? 0 : 1;
            const bShield = (b.chassisId === 'aegis' || b.aegisShieldActive || (b.shieldHits ?? 0) > 0) ? 0 : 1;
            if (aShield !== bShield) return aShield - bShield;
            return String(a.id).localeCompare(String(b.id));
          });
        const idx = Math.max(0, followers.findIndex((b) => b.id === bot.id));
        const total = Math.max(1, followers.length);
        const arcRad = (140 * Math.PI) / 180;
        const frac = total === 1 ? 0 : (idx / (total - 1)) * 2 - 1;
        const offsetAngle = frac * (arcRad * 0.5);
        const formAngle = (leader.yaw ?? 0) + offsetAngle;
        const ring = Math.floor(idx / 5);
        const minSafeDist = (leader.radius ?? 0.5) + (bot.radius ?? 0.5) + 1.0;
        const formRadius = Math.max(minSafeDist + 0.5, 3.2 + ring * 2.2);
        const rBot = getEffectiveRadius(bot);
        const spot = findWalkableAround(leader.x, leader.z, formAngle + Math.PI, formRadius, rBot);
        if (spot) {
          const d = Math.hypot(spot.x - bot.x, spot.z - bot.z);
          if (d > 0.65) {
            navigateToGoal(bot, spot.x, spot.z, dt, 1.05, allBots, {
              allowRelaxedVehicle: Boolean(bot._relaxedVehicleNav),
            });
          } else {
            bot.isMoving = false;
            bot.actualSpeed = 0;
            bot.yaw = leader.yaw ?? bot.yaw;
          }
        } else {
          bot.isMoving = false;
          bot.actualSpeed = 0;
          bot.yaw = leader.yaw ?? bot.yaw;
        }
      } else if (
        cmd?.type === 'FLANK_LEFT'
        || cmd?.type === 'FLANK_RIGHT'
        || cmd?.type === 'FLANK_FRONT_LEFT'
        || cmd?.type === 'FLANK_FRONT_RIGHT'
        || cmd?.type === 'FLANK_BACK_LEFT'
        || cmd?.type === 'FLANK_BACK_RIGHT'
      ) {
        const ref = leader ?? target;
        if (ref) {
          const lYaw = leader?.yaw ?? 0;
          const fwdX = -Math.sin(lYaw);
          const fwdZ = -Math.cos(lYaw);
          const rightX = Math.cos(lYaw);
          const rightZ = -Math.sin(lYaw);
          const isBack = cmd.type === 'FLANK_BACK_LEFT' || cmd.type === 'FLANK_BACK_RIGHT';
          const isLeft = cmd.type === 'FLANK_LEFT' || cmd.type === 'FLANK_FRONT_LEFT' || cmd.type === 'FLANK_BACK_LEFT';
          const fwdSign = isBack ? -1 : 1;
          const sideSign = isLeft ? -1 : 1;
          const gx = ref.x + fwdX * fwdSign * 5.0 + rightX * sideSign * 4.5;
          const gz = ref.z + fwdZ * fwdSign * 5.0 + rightZ * sideSign * 4.5;
          navigateToGoal(bot, gx, gz, dt, 1.1, allBots, {
            allowRelaxedVehicle: Boolean(bot._relaxedVehicleNav),
          });
        }
      } else if (cmd?.type === 'COVER_ME' && leader) {
        const lYaw = leader.yaw ?? cmd.anchor?.yaw ?? 0;
        const frontDist = (leader.radius ?? 0.5) + (bot.radius ?? 0.5) + 1.0;
        const rBot = getEffectiveRadius(bot);
        const spot = findWalkableAround(leader.x, leader.z, lYaw + Math.PI, frontDist, rBot, [0, 0.55, -0.55, 1.1, -1.1, 1.7, -1.7]);
        if (spot) {
          const d = Math.hypot(spot.x - bot.x, spot.z - bot.z);
          if (d > 0.55) {
            navigateToGoal(bot, spot.x, spot.z, dt, 1.1, allBots, {
              allowRelaxedVehicle: Boolean(bot._relaxedVehicleNav),
            });
          } else {
            bot.isMoving = false;
            bot.actualSpeed = 0;
            bot.yaw = lYaw;
          }
        } else {
          bot.isMoving = false;
          bot.actualSpeed = 0;
          bot.yaw = lYaw;
        }
      } else if (intent) {
        if (intent.seq !== bot._lastIntentSeq) {
          bot._lastIntentSeq = intent.seq;
          bot.aiPath = Array.isArray(intent.path) ? intent.path.slice() : [];
          bot.aiPathIdx = 0;
        }

        // Non-movement chip actions + P5a botChipExecutors
        let execRes = null;
        if (intent.actionCmd === 'A_SHIELD') {
          if (!bot.aegisShieldBroken && (!Number.isFinite(bot.aegisShieldHp) || bot.aegisShieldHp > 0)) {
            bot.aegisShieldActive = true;
          }
        } else if (intent.actionCmd === 'A_HEAL') {
          let hurtAlly = null;
          let bestD = 4.0;
          for (const ally of allBots) {
            if (!ally || ally.id === bot.id || ally.team !== bot.team || ally.hp <= 0 || ally.hp >= ally.maxHp) continue;
            const ad = Math.hypot(ally.x - bot.x, ally.z - bot.z);
            if (ad <= bestD) {
              bestD = ad;
              hurtAlly = ally;
            }
          }
          if (hurtAlly) {
            hurtAlly.hp = Math.min(hurtAlly.maxHp, hurtAlly.hp + 12 * dt);
          }
        } else if (intent.actionCmd === 'A_RESUPPLY_ALLY') {
          bot._resupplyAccum = (bot._resupplyAccum ?? 0) + dt;
          if (bot._resupplyAccum >= 2.0) {
            for (const ally of allBots) {
              if (!ally || ally.id === bot.id || ally.team !== bot.team || ally.hp <= 0) continue;
              if (Math.hypot(ally.x - bot.x, ally.z - bot.z) <= 4.0) {
                const ws = ally.weaponStates?.[ally.activeWeaponId];
                if (ws && Number.isFinite(ws.reserve)) {
                  ws.reserve += 15;
                  bot._resupplyAccum = 0;
                  break;
                }
              }
            }
          }
        } else if (intent.actionCmd === 'F_MARK' && target && target.hp > 0) {
          target.markedTimer = Math.max(target.markedTimer ?? 0, 5.0);
        } else {
          execRes = chipExecutors.execute(bot, intent, dt, {
            bots: allBots,
            arena,
            target,
            itemsSystem,
            sapperSystem,
            wreckSystem,
            environmentSystem: envSystem,
            possessionController: possession,
            homeZone,
            onTileChanged,
          });
        }

        // P5a: Damaged allied bot (<50% HP) retreats into active own DOME_SHIELD (<=15m, max 4 bots)
        const domeRetreat = (!manualRetreat && !prio5Retreat && cmd?.type !== 'WAIT' && bot.stance !== 'HALTEN')
          ? findProtectiveDomeTarget(bot, allBots, activeDomes)
          : null;
        if (domeRetreat) {
          bot._retreatDomeId = domeRetreat.dome.id;
        } else {
          bot._retreatDomeId = null;
        }

        // P5a: Opportunistic item / TILE.MED_PAD pickup (<=14m direct LOS, blocked by Prio-5 retreat/WAIT/HALTEN)
        const pickupGoal = (!domeRetreat && !manualRetreat && !prio5Retreat && cmd?.type !== 'WAIT' && bot.stance !== 'HALTEN')
          ? findOpportunisticPickupTarget(bot, itemsSystem, weapons, activeSmokeClouds)
          : null;

        const isMortarUnit = bot.chassisId === 'mortar' || bot.chassisId === 'heavy_mortar_walker';
        const mortarWep = isMortarUnit ? activeWpnDef : null;
        let handledMortarBand = false;
        mortarBlockedOrFar = false;
        if (isMortarUnit && target && target.hp > 0 && mortarWep) {
          const deployState = weapons?.resolveMortarDeploy?.(bot, mortarWep) ?? resolveWeaponEffectiveRanges(bot, mortarWep);
          const effMaxRange = deployState.maxRange;
          const minR = mortarWep.minRange ?? 6.0;
          const minBand = minR + 2.0;
          const maxBand = Math.max(minBand + 4.0, effMaxRange - 3.0);
          const td = Math.hypot(target.x - bot.x, target.z - bot.z);
          if (td > effMaxRange) {
            mortarBlockedOrFar = true;
          } else if (td >= minR && weapons?.computeMortarArc) {
            const mOrigin = worldRenderer?.getBotMuzzleOrigin?.(bot) ?? computeBotMuzzleOrigin(bot);
            const aimDx = target.x - mOrigin.x;
            const aimDz = target.z - mOrigin.z;
            const aimL = Math.hypot(aimDx, aimDz) || 1;
            const arcCheck = weapons.computeMortarArc(
              mOrigin,
              { x: aimDx / aimL, y: 0.45, z: aimDz / aimL },
              mortarWep,
              { shooter: bot, targetPos: { x: target.x, y: target.y ?? 0, z: target.z }, grid: arena?.grid },
            );
            if (arcCheck?.blockedByObstacle) mortarBlockedOrFar = true;
          }
          if (td < minBand) {
            const awayAngle = Math.atan2(bot.x - target.x, bot.z - target.z);
            const retreatSpot = findWalkableAround(bot.x, bot.z, awayAngle, 3.2, getEffectiveRadius(bot), [0, 0.7, -0.7, 1.35, -1.35]);
            if (retreatSpot) {
              navigateToGoal(bot, retreatSpot.x, retreatSpot.z, dt, 1.0, allBots);
            } else {
              bot.isMoving = false;
              bot.actualSpeed = 0;
            }
            handledMortarBand = true;
          } else if (td <= maxBand && !mortarBlockedOrFar) {
            bot.isMoving = false;
            bot.actualSpeed = 0;
            handledMortarBand = true;
          }
        }

        if (domeRetreat && !domeRetreat.inside) {
          navigateToGoal(bot, domeRetreat.dome.x, domeRetreat.dome.z, dt, 1.15, allBots, {
            allowRelaxedVehicle: Boolean(bot._relaxedVehicleNav),
          });
        } else if (domeRetreat && domeRetreat.inside) {
          bot.isMoving = false;
          bot.actualSpeed = 0;
        } else if (pickupGoal) {
          navigateToGoal(bot, pickupGoal.x, pickupGoal.z, dt, 1.08, allBots, {
            allowRelaxedVehicle: Boolean(bot._relaxedVehicleNav),
          });
        } else if (execRes?.handledMove) {
          if (execRes.holdPosition || !execRes.moveGoal) {
            bot.isMoving = false;
            bot.actualSpeed = 0;
          } else {
            navigateToGoal(bot, execRes.moveGoal.x, execRes.moveGoal.z, dt, execRes.speedMult ?? 1.0, allBots, {
              allowRelaxedVehicle: Boolean(bot._relaxedVehicleNav),
            });
          }
        } else if (handledMortarBand) {
          // Stay inside mortar firing band or back out cleanly
        } else if (intent.holdPosition || intent.actionCmd === 'A_WAIT') {
          bot.isMoving = false;
          bot.actualSpeed = 0;
        } else {
          const speedMult = intent.speedMult ?? 1.0;
          const path = bot.aiPath;
          const rBot = getEffectiveRadius(bot);
          const arrivalR = Math.max(0.55, rBot * 0.85);
          let wp = null;
          if (Array.isArray(path) && path.length > 0) {
            while (bot.aiPathIdx < path.length) {
              const cand = path[bot.aiPathIdx];
              if (Math.hypot(cand.x - bot.x, cand.z - bot.z) < arrivalR) {
                bot.aiPathIdx += 1;
              } else {
                wp = cand;
                break;
              }
            }
          }
          if (wp && hasDirectWalkableLine(bot.x, bot.z, wp.x, wp.z, rBot) && !bot._forceReplan) {
            stepAutonomousMove(bot, wp.x, wp.z, dt, speedMult, allBots);
          } else if (Number.isFinite(intent.moveX) && Number.isFinite(intent.moveZ)) {
            navigateToGoal(bot, intent.moveX, intent.moveZ, dt, speedMult, allBots, {
              allowRelaxedVehicle: Boolean(bot._relaxedVehicleNav),
            });
          } else if (wp) {
            navigateToGoal(bot, wp.x, wp.z, dt, speedMult, allBots, {
              allowRelaxedVehicle: Boolean(bot._relaxedVehicleNav),
            });
          } else {
            bot.isMoving = false;
            bot.actualSpeed = 0;
          }
        }

        if (bot.goal && Math.hypot(bot.goal.x - bot.x, bot.goal.z - bot.z) < 1.2) {
          bot.goal = null;
        }
        bot._execHoldFire = Boolean(execRes?.holdFire);
      } else if (bot.team === 'TEAM_RED') {
        bot._execHoldFire = false;
        if (!bot.homePos) bot.homePos = { x: bot.x, z: bot.z };
        const patrolX = bot.homePos.x + Math.sin(simTime * 0.55 + i) * 2.5;
        if (!target || Math.hypot(target.x - bot.x, target.z - bot.z) > 10) {
          navigateToGoal(bot, patrolX, bot.homePos.z, dt, 1.0, allBots);
        } else {
          bot.isMoving = false;
        }
      } else {
        bot._execHoldFire = false;
        bot.isMoving = false;
      }

      // Engage visible (or unobstructed indirect-arc mortar) target within weapon maxRange (deploy-aware)
      const isMortarTargetCheck = bot.chassisId === 'mortar' || bot.chassisId === 'heavy_mortar_walker';
      const activeFireDef = activeWpnDef;
      const effWepMaxRange = activeFireDef
        ? (weapons?.resolveMortarDeploy?.(bot, activeFireDef)?.maxRange ?? resolveWeaponEffectiveRanges(bot, activeFireDef).maxRange)
        : 40;
      const tgtDistNow = target ? Math.hypot(target.x - bot.x, target.z - bot.z) : Infinity;
      const blockedByMortarCheck = isMortarTargetCheck && mortarBlockedOrFar;
      const hasDirectLos = !target || isIndirectMortar || !weapons?.checkLineOfSight || weapons.checkLineOfSight(
        { x: bot.x, y: isDrone ? (bot.y ?? 4.0) : (bot.y ?? 0) + 1.4, z: bot.z },
        { x: target.x, y: isFlyingDroneBot(target) ? (target.y ?? 4.0) : (target.y ?? 0) + 1.4, z: target.z },
        { grid: arena?.grid, smokeClouds: activeSmokeClouds, allowBreakableSightline: true },
      );
      const skipFire = intent?.actionCmd === 'A_RETREAT'
        || Boolean(intent?.holdFire)
        || Boolean(bot._execHoldFire)
        || bot.roe === 'NICHT_SCHIESSEN'
        || blockedByMortarCheck
        || !hasDirectLos
        || tgtDistNow > effWepMaxRange * 1.02;
      const turnRate = CHASSIS_TURN_RATES[bot.chassisId] ?? 6.5;
      if (!skipFire && target && target.hp > 0 && weapons?.fireWeapon) {
        const dx = target.x - bot.x;
        const dz = target.z - bot.z;
        const targetYaw = Math.atan2(-dx, -dz);
        let angleDiff = 0;
        if (TURRET_CHASSIS_SET.has(bot.chassisId)) {
          bot.turretYaw = rotateTowardsAngle(bot.turretYaw ?? bot.yaw ?? 0, targetYaw, turnRate * dt);
          angleDiff = Math.abs(normalizeAngle(targetYaw - bot.turretYaw));
        } else {
          const prevYaw = bot.yaw ?? 0;
          bot.yaw = rotateTowardsAngle(prevYaw, targetYaw, turnRate * dt);
          if (!bot.isMoving) {
            bot.turnRateVel = normalizeAngle(bot.yaw - prevYaw) / Math.max(dt, 1e-4);
          }
          angleDiff = Math.abs(normalizeAngle(targetYaw - bot.yaw));
        }
        const aimAligned = !AIM_LOCK_CHASSIS_SET.has(bot.chassisId) || angleDiff < 0.05;
        bot.aimAligned = aimAligned;
        const fireMode = intent?.params?.mode ?? (intent?.fireMode === 'SUPPRESS' ? 'Sperrfeuer' : 'Salve');
        const isFullAuto = Boolean(
          activeFireDef?.id
          && AI_AUTOFIRE_CONFIG.fullAutoWeaponIds.includes(activeFireDef.id)
          && fireMode !== 'Einzelschuss',
        );
        bot.aiFireCd = (bot.aiFireCd ?? (isFullAuto ? 0.15 : 0.9)) - dt;
        const isGhostSniper = bot.chassisId === 'ghost';
        if (isGhostSniper) {
          bot.sniperAiming = bot.aiFireCd <= 0.35;
        }
        let ghostReadyToFire = true;
        if (isGhostSniper && aimAligned && bot.aiFireCd <= 0) {
          bot.sniperAiming = true;
          bot.sniperAimPrep = (bot.sniperAimPrep ?? 0) + dt;
          if (bot.sniperAimPrep < 0.26) {
            ghostReadyToFire = false;
          }
        }
        const activeState = bot.weaponStates?.[bot.activeWeaponId];
        if (!bot.infAmmo && activeState && activeState.mag <= 0 && activeState.reserve > 0 && !(activeState.reloadTimer > 0)) {
          weapons.startReload?.(bot);
        }
        if ((activeState?.reloadTimer ?? 0) > 0) {
          bot.aiFireCd = Math.max(0, bot.aiFireCd ?? 0);
          bot.isFiring = false;
          bot.isSpinningUp = false;
        } else if (aimAligned && bot.aiFireCd <= 0 && ghostReadyToFire) {
          if (isGhostSniper) {
            bot.sniperAimPrep = 0;
            bot.sniperHoldTimer = 0.35;
          }
          // #7 Option A: continuous magazine dump for full-auto weapons with moderate AI spread
          let spread = fireMode === 'Sperrfeuer' ? 0.2 : fireMode === 'Einzelschuss' ? 0.08 : 0.14;
          if (isFullAuto) {
            bot.isSpinningUp = (activeFireDef.spinUpSec ?? 0) > 0;
            bot.isFiring = true;
            const cadenceMult = AI_AUTOFIRE_CONFIG.cadenceByWeapon[activeFireDef.id] ?? 0.85;
            const effRate = Math.max(1, (activeFireDef.fireRate ?? 8) * cadenceMult);
            bot.aiFireCd = 1 / effRate;
            spread = (AI_AUTOFIRE_CONFIG.spreadByWeapon[activeFireDef.id] ?? 0.22)
              + (bot.isMoving ? AI_AUTOFIRE_CONFIG.movingSpreadBonus : 0)
              + (fireMode === 'Sperrfeuer' ? AI_AUTOFIRE_CONFIG.suppressSpreadBonus : 0);
          } else {
            bot.isSpinningUp = false;
            bot.isFiring = false;
            const cdMin = AI_AUTOFIRE_CONFIG.nonAutoCdByMode[fireMode] ?? 0.95;
            bot.aiFireCd = cdMin + activeRng.next() * 0.45;
          }
          const muzzleOrigin = worldRenderer?.getBotMuzzleOrigin?.(bot) ?? computeBotMuzzleOrigin(bot);
          const targetIsDrone = isFlyingDroneBot(target);
          const targetY = targetIsDrone ? (target.y ?? 4.0) : (target.y ?? 0) + 0.9;
          const aimDx = target.x - muzzleOrigin.x;
          const aimDy = targetY - muzzleOrigin.y;
          const aimDz = target.z - muzzleOrigin.z;
          const useBotCenterDir = (aimDx * dx + aimDz * dz) <= 0;
          const dirX = useBotCenterDir ? dx : aimDx;
          const dirY = aimDy;
          const dirZ = useBotCenterDir ? dz : aimDz;
          const dist3D = Math.hypot(dirX, dirY, dirZ) || 1;
          weapons.fireWeapon(
            bot,
            muzzleOrigin,
            { x: dirX / dist3D, y: dirY / dist3D, z: dirZ / dist3D },
            {
              bots: allBots,
              domes: activeDomes,
              enforceAimLock: true,
              spreadOverride: spread,
              damageMult: bot.team === 'TEAM_RED'
                ? ANTI_AUTOBATTLER_CONFIG.enemyAiDamageMult
                : ANTI_AUTOBATTLER_CONFIG.allyAiDamageMult,
              targetPos: isIndirectMortar ? { x: target.x, y: target.y ?? 0, z: target.z } : null,
              onDeath: (dead, killer) => (onDeath ? onDeath(dead, killer) : possession?.onBotDeath?.(dead, killer)),
              onBotDamaged: (hitBot, dmg, attackerPos, shooter) => {
                const srcPos = attackerPos ?? { x: bot.x, y: (bot.y ?? 0) + 1.4, z: bot.z };
                if (onBotDamagedCb) {
                  onBotDamagedCb(hitBot, dmg, srcPos, shooter ?? bot);
                } else if (hitBot.ownerSlot !== undefined && hitBot.id === possession?.getActive?.(hitBot.ownerSlot)?.id) {
                  possession.onActiveBotDamaged(hitBot.ownerSlot, dmg);
                }
              },
            },
          );
        } else if (isFullAuto) {
          bot.isSpinningUp = (activeFireDef.spinUpSec ?? 0) > 0;
          bot.isFiring = true;
        }
      } else {
        bot.isFiring = false;
        bot.isSpinningUp = false;
        if (bot.chassisId === 'ghost') {
          bot.sniperAiming = false;
          bot.sniperAimPrep = 0;
        }
        if (TURRET_CHASSIS_SET.has(bot.chassisId)) {
          bot.turretYaw = rotateTowardsAngle(bot.turretYaw ?? bot.yaw ?? 0, bot.yaw ?? 0, turnRate * 0.7 * dt);
        }
      }
    }
  }

  function update(dt, ctx = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    simTime += dt;
    chipExecutors.update(dt);

    const allBots = ctx.bots ?? [];
    lastEnvSystem = ctx.environmentSystem ?? null;
    lastBotsById = new Map(allBots.map((b) => [b.id, b]));
    for (const b of allBots) {
      if (b && (b.flareCooldown ?? 0) > 0) b.flareCooldown = Math.max(0, b.flareCooldown - dt);
    }
    const activeCount = allBots.filter((b) => b.hp > 0).length;
    initWorkerIfNeeded(activeCount);

    // 0. Immediately evaluate newly spawned bots without an intent yet (parity across sync & ready worker)
    const uninitializedBots = allBots.filter((b) => b.hp > 0 && !b.isPlayerControlled && !lastIntents.has(b.id));
    if (uninitializedBots.length > 0) {
      if (usingWorker && worker && workerReady) {
        evaluateGroupWorker(uninitializedBots, allBots, -1, ctx);
      } else {
        evaluateGroupSync(uninitializedBots, allBots, ctx);
      }
    }

    // 1. Staggered AI (4 groups, 1 group per 0.2s tick)
    tickAccum += dt;
    let shouldScan = false;
    if (tickAccum >= PERF_CONFIG.aiTickSec) {
      tickAccum = 0;
      shouldScan = true;
      scanTickIdx = (scanTickIdx + 1) % PERF_CONFIG.staggerGroups;
      const groupBots = allBots.filter((_, idx) => idx % PERF_CONFIG.staggerGroups === currentGroupIndex);
      if (usingWorker && worker && workerReady) {
        evaluateGroupWorker(groupBots, allBots, currentGroupIndex, ctx);
      } else {
        evaluateGroupSync(groupBots, allBots, ctx);
      }
      currentGroupIndex = (currentGroupIndex + 1) % PERF_CONFIG.staggerGroups;
    }

    // 2. Multi-Cluster Choreography (1x/s eval)
    clusterEvalAccum += dt;
    if (clusterEvalAccum >= PERF_CONFIG.clusterEvalSec) {
      evaluateClusters(allBots, clusterEvalAccum);
      clusterEvalAccum = 0;
    }

    // Snapshot pre-step positions for #28 speed cap & signed forwardSpeed projection
    const preStepPos = new Map();
    for (let i = 0; i < allBots.length; i += 1) {
      const b = allBots[i];
      if (!b || b.hp <= 0 || b.isPlayerControlled) continue;
      preStepPos.set(b.id, { x: b.x, z: b.z });
      b._lastSpeedMult = 1.0;
    }

    // 3. Autonomous locomotion, direct commands, home-recharge, overload & AI combat (sole AI owner)
    stepAutonomousBots(dt, allBots, ctx, shouldScan, scanTickIdx);

    // 4. Enforce mass-weighted, dt-scaled spacing and +1.1m tank barrel clearance
    enforceUnitSpacing(allBots, dt);

    // 5. #28 Hard step-speed cap (<=1.15x chassis speed) & signed forwardSpeed projection
    const effDt = Math.max(dt, 1e-4);
    for (let i = 0; i < allBots.length; i += 1) {
      const b = allBots[i];
      const prev = b ? preStepPos.get(b.id) : null;
      if (!b || !prev || b.hp <= 0 || b.isPlayerControlled) continue;
      let dx = b.x - prev.x;
      let dz = b.z - prev.z;
      const stepDist = Math.hypot(dx, dz);
      const maxStep = CROWD_SEPARATION_CONFIG.baseMoveSpeedMps
        * (CHASSIS_STATS[b.chassisId]?.speed ?? 1.0)
        * Math.max(0.5, b._lastSpeedMult ?? 1.0)
        * CROWD_SEPARATION_CONFIG.maxStepSpeedMultiplier
        * dt;
      if (stepDist > maxStep && stepDist > 1e-6) {
        const scale = maxStep / stepDist;
        const clamped = resolveCircleWallCollision(prev.x + dx * scale, prev.z + dz * scale, getEffectiveRadius(b));
        b.x = clamped.x;
        b.z = clamped.z;
        dx = b.x - prev.x;
        dz = b.z - prev.z;
      }
      const yaw = b.yaw ?? 0;
      const rawFwd = (dx * (-Math.sin(yaw)) + dz * (-Math.cos(yaw))) / effDt;
      b.forwardSpeed = Math.abs(rawFwd) > 0.08 ? rawFwd : 0;
      b.actualSpeed = Math.hypot(dx, dz) / effDt;
      b.isMoving = b.actualSpeed > 0.08;
    }
  }

  function exportState() {
    return {
      simTime,
      usingWorker,
      mapRevision,
      clusters: clusters.map((c) => ({ ...c, botIds: c.botIds.slice() })),
      clusterLinks: clusterLinks.map((l) => ({ ...l })),
      disconnectedSlots: Array.from(disconnectedSlots),
      chipExecutors: chipExecutors.exportState(),
    };
  }

  function importState(s) {
    if (!s || typeof s !== 'object') return;
    if (Number.isFinite(s.simTime)) simTime = s.simTime;
    if (Number.isFinite(s.mapRevision)) mapRevision = s.mapRevision;
    clusters = Array.isArray(s.clusters) ? s.clusters.map((c) => ({ ...c })) : [];
    clusterLinks = Array.isArray(s.clusterLinks) ? s.clusterLinks.map((l) => ({ ...l })) : [];
    disconnectedSlots = new Set(Array.isArray(s.disconnectedSlots) ? s.disconnectedSlots : []);
    if (s.chipExecutors) chipExecutors.importState(s.chipExecutors);
  }

  function dispose() {
    worker?.terminate?.();
    worker = null;
    workerReady = false;
    workerFailed = false;
    usingWorker = false;
    lastBotsById.clear();
    lastEnvSystem = null;
    chipExecutors.dispose();
    defaultWeaponsSystem = null;
    defaultWorldRenderer = null;
    defaultPossession = null;
    defaultOnBotDeath = null;
    defaultOnBotDamaged = null;
    defaultOnTileChanged = null;
    clusters = [];
    clusterLinks = [];
    lastIntents.clear();
    chipDiagnostics.clear();
    arena = null;
    flatGrid = null;
    sectorGraph = null;
  }

  return {
    init,
    update,
    exportState,
    importState,
    dispose,
    addCluster,
    addClusterLink,
    computePreBattleGhostPath,
    synthesizeDoctrineSquad,
    setSlotDisconnected,
    isSlotDisconnected: (slotId) => disconnectedSlots.has(slotId),
    notifyTileChanged,
    notifyLowWallFlattened,
    enforceUnitSpacing,
    getEffectiveRadius,
    setAiEnabled: (flag) => { aiEnabled = Boolean(flag); },
    computeLeadTargetPos,
    getMapRevision: () => mapRevision,
    getStaleBatchesDiscarded: () => staleBatchesDiscarded,
    getClusters: () => clusters.slice(),
    getClusterLinks: () => clusterLinks.slice(),
    getIntent: (botId) => lastIntents.get(botId) ?? null,
    getDiagnostics: (botId) => chipDiagnostics.get(botId) ?? null,
    isUsingWorker: () => usingWorker,
  };
}

export const botManager = createBotManager();
